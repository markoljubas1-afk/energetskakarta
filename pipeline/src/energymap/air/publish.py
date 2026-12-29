"""Collect the pilot cities' air quality and weather and publish them under ``air/`` (tasks/todo.md, Faza Z).

Nothing in ``current.json`` points here: the map does not read these files until the layer is released
(Z5). Every run rebuilds everything from the sources, except final ERA5 years: those are kept under
``air/weather/`` and read back from the public bucket (Z4b, energymap/air/weather.py).
"""

from __future__ import annotations

import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx

from energymap.air import eea, weather
from energymap.air.patterns import EPISODE_DAYS, EPISODE_PAD, patterns_document
from energymap.air.series import CITIES, VERSION, City, daily_document, group_series, hourly_documents
from energymap.files import read_json, write_json_atomic
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

PREFIX = "air"
#: "now" (energymap/air/now.py): the hourly run's own working file, never part of the full publish below
NOW_FILE = "now.json"
# refreshed by hand while the layer is being built; an hour at the edge is plenty
AIR_META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")
#: uploads in flight at once: under botocore's default pool of 10 connections, so none waits for a socket
PUBLISH_WORKERS = 8


@dataclass(frozen=True)
class CityTime:
    """How long one city took to collect (EEA files and Open-Meteo weather) and how many files it made."""

    city: str
    seconds: float
    files: int
    #: years asked from Open-Meteo: the rest were kept from earlier runs (Z4b)
    weather_years: int = 0


@dataclass(frozen=True)
class Collected:
    files: dict[str, dict[str, Any]]
    cities: list[CityTime]


@dataclass(frozen=True)
class Published:
    files: int
    bytes: int
    seconds: float


def collect_city(
    client: httpx.Client, city: City, now: datetime, kept_base: str | None = None
) -> tuple[dict[str, dict[str, Any]], int]:
    """Every file of one city, by its key under ``air/``, and how many years of weather were asked. Final ERA5
    years are taken from the bucket at ``kept_base`` where they are; those asked are kept for the next run."""
    measurements: list[eea.Measurement] = []
    not_valid = other_aggregation = 0
    for aggregation in eea.Aggregation:
        reads: dict[eea.Dataset, list[eea.Measurement]] = {}
        for dataset in eea.Dataset:
            reads[dataset] = []
            for url in eea.city_file_urls(client, city, aggregation=aggregation, dataset=dataset):
                response = client.get(url, timeout=300)
                response.raise_for_status()
                read = eea.read_file(response.content, aggregation, dataset)
                reads[dataset].extend(read.measurements)
                not_valid += read.not_valid
                other_aggregation += read.other_aggregation
        measurements.extend(eea.merge(reads[eea.Dataset.VERIFIED], reads[eea.Dataset.UP_TO_DATE]))
    series = group_series(measurements)
    if not series:
        raise eea.AirDataError(f"{city.name}: the EEA service returned no PM2.5, PM10 or NO2 series")
    # the first EEA day starts at 23:00 UTC the day before
    first = min(m.start for m in measurements).date() - timedelta(days=1)
    kept = weather.kept_from_url(client, kept_base, city.id) if kept_base is not None else lambda _year: None
    weather_read = weather.weather_with_kept(client, city.lon, city.lat, first, now.date(), kept, now.date())
    hours = weather_read.hours
    daily = daily_document(city, series, hours, now)
    files = {
        f"{PREFIX}/{city.id}/daily.json": daily,
        f"{PREFIX}/{city.id}/patterns.json": patterns_document(daily, now),
    }
    for year, doc in weather_read.keep.items():
        files[weather.kept_key(city.id, year)] = doc
    for year, doc in hourly_documents(city, series, hours, now).items():
        files[f"{PREFIX}/{city.id}/hourly-{year}.json"] = doc
    log.info(
        "collected air quality",
        extra={
            "city": city.id,
            "series": len(series),
            "values": len(measurements),
            "notValid": not_valid,
            "otherAggregation": other_aggregation,
            "verifiedAfterBoundary": sum(s.verified_after_boundary for s in series),
            "weatherYearsAsked": weather_read.asked,
            "weatherYearsKept": len(weather_read.keep),
        },
    )
    return files, weather_read.asked


def index_document(files: dict[str, dict[str, Any]], now: datetime) -> dict[str, Any]:
    cities = []
    for city in CITIES:
        daily = files[f"{PREFIX}/{city.id}/daily.json"]
        years = sorted(
            int(key.rsplit("-", 1)[1].removesuffix(".json"))
            for key in files
            if key.startswith(f"{PREFIX}/{city.id}/hourly-")
        )
        cities.append(
            {
                **daily["city"],
                "firstDay": daily["firstDay"],
                "days": daily["days"],
                "series": [{k: v for k, v in s.items() if k != "values"} for s in daily["series"]],
                "hourlyYears": years,
            }
        )
    return {"version": VERSION, "generatedAt": now.isoformat(), "cities": cities}


def collect(client: httpx.Client, now: datetime | None = None, kept_base: str | None = None) -> Collected:
    now = now or datetime.now(UTC)
    files: dict[str, dict[str, Any]] = {}
    cities: list[CityTime] = []
    for city in CITIES:
        started = time.monotonic()
        city_files, asked = collect_city(client, city, now, kept_base)
        cities.append(CityTime(city.id, time.monotonic() - started, len(city_files), asked))
        files.update(city_files)
    files[f"{PREFIX}/index.json"] = index_document(files, now)
    validate(files)
    return Collected(files, cities)


def collect_summary(collected: Collected) -> str:
    """Markdown for the run's summary page: the time each city took, slowest first, and the total."""
    rows = sorted(collected.cities, key=lambda c: c.seconds, reverse=True)
    lines = [
        "### Air quality: collected",
        "",
        "| City | Seconds | Files | Weather years asked |",
        "|---|---:|---:|---:|",
    ]
    lines += [f"| {c.city} | {c.seconds:.0f} | {c.files} | {c.weather_years} |" for c in rows]
    total = sum(c.seconds for c in rows)
    asked = sum(c.weather_years for c in rows)
    lines += [f"| **all {len(rows)}** | **{total:.0f}** | **{len(collected.files)}** | **{asked}** |", ""]
    return "\n".join(lines)


def validate(files: dict[str, dict[str, Any]]) -> None:
    """Every city has a daily document with at least one series of the right length, and its patterns."""
    for city in CITIES:
        daily = files.get(f"{PREFIX}/{city.id}/daily.json")
        if daily is None or not daily.get("series"):
            raise eea.AirDataError(f"{city.name}: no daily document")
        length = daily["days"]
        lengths = {len(s["values"]) for s in daily["series"]} | {len(v) for v in daily["weather"].values()}
        if lengths != {length}:
            raise eea.AirDataError(f"{city.name}: daily columns of different lengths {sorted(lengths)}")
        _validate_patterns(city.name, files.get(f"{PREFIX}/{city.id}/patterns.json"))
    if f"{PREFIX}/index.json" not in files:
        raise eea.AirDataError("no air/index.json")


def _validate_patterns(name: str, patterns: dict[str, Any] | None) -> None:
    if patterns is None:
        raise eea.AirDataError(f"{name}: no patterns document")
    regimes = patterns["regimes"]
    if len(regimes) != 3 or any(len(row) != 3 for row in regimes):
        raise eea.AirDataError(f"{name}: the regimes are not 3 x 3")
    if len(patterns["months"]) != 12 or len(patterns["wind"]) != 3:
        raise eea.AirDataError(f"{name}: months or wind of the wrong length")
    episode = patterns["episode"]
    length = EPISODE_DAYS + 2 * EPISODE_PAD
    if episode is not None and {len(v) for k, v in episode.items() if isinstance(v, list)} != {length}:
        raise eea.AirDataError(f"{name}: episode columns are not {length} days")
    recent = patterns.get("recent")
    if recent is None or len({len(v) for v in recent.values() if isinstance(v, list)}) != 1:
        raise eea.AirDataError(
            f"{name}: the last twelve months are missing or their columns differ in length"
        )


def write_local(directory: Path, files: dict[str, dict[str, Any]]) -> None:
    for key, doc in files.items():
        write_json_atomic(directory / key, doc, compact=True)


def read_local(directory: Path) -> dict[str, dict[str, Any]]:
    root = directory / PREFIX
    if not (root / "index.json").exists():
        raise eea.AirDataError(f"{root / 'index.json'} not found; run `energymap air fetch` first")
    return {
        path.relative_to(directory).as_posix(): read_json(path)
        for path in sorted(root.rglob("*.json"))
        if path != root / NOW_FILE
    }


def publish_air(
    store: ObjectStore, files: dict[str, dict[str, Any]], workers: int = PUBLISH_WORKERS
) -> Published:
    """
    Validate, then upload the cities' files side by side; the index last and only once every other file is
    up, so a reader never sees an index naming a missing file. A failed upload stops the publish before the
    index, naming every key that failed; the previous index stays live.
    """
    validate(files)
    started = time.monotonic()
    index_key = f"{PREFIX}/index.json"
    keys = sorted(k for k in files if k != index_key)

    def upload(key: str) -> int:
        data = json.dumps(files[key], separators=(",", ":")).encode()
        store.put_bytes(key, data, AIR_META)
        return len(data)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {key: pool.submit(upload, key) for key in keys}
    failed = {key: error for key, f in futures.items() if (error := f.exception()) is not None}
    if failed:
        first = next(iter(failed.values()))
        names = ", ".join(sorted(failed))
        raise eea.AirDataError(
            f"{len(failed)} of {len(keys)} air uploads failed, index not published: {names}"
        ) from first
    sent = sum(f.result() for f in futures.values())
    index = json.dumps(files[index_key]).encode()
    store.put_bytes(index_key, index, AIR_META)
    published = Published(len(files), sent + len(index), time.monotonic() - started)
    log.info(
        "published air quality",
        extra={"files": published.files, "bytes": published.bytes, "seconds": round(published.seconds, 1)},
    )
    return published


def publish_summary(published: Published) -> str:
    """Markdown for the run's summary page."""
    return (
        f"### Air quality: published\n\n{published.files} files, {published.bytes / 1e6:.1f} MB "
        f"in {published.seconds:.0f} s\n"
    )
