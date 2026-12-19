"""Collect the pilot cities' air quality and weather and publish them under ``air/`` (tasks/todo.md, Faza Z).

Nothing in ``current.json`` points here: the map does not read these files until the layer is released
(Z5). Every run rebuilds everything from the sources; there is no state to keep in step.
"""

from __future__ import annotations

import json
import logging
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
#: "now" (energymap/air/now.py): rebuilt every hour on its own, never part of the full publish below
NOW_FILE = "now.json"
# refreshed by hand while the layer is being built; an hour at the edge is plenty
AIR_META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")


def collect_city(client: httpx.Client, city: City, now: datetime) -> dict[str, dict[str, Any]]:
    """Every file of one city, by its key under ``air/``."""
    measurements: list[eea.Measurement] = []
    not_valid = other_aggregation = 0
    for aggregation in eea.Aggregation:
        reads: dict[eea.Dataset, list[eea.Measurement]] = {}
        for dataset in eea.Dataset:
            reads[dataset] = []
            for url in eea.file_urls(
                client, country=city.country, city=city.eea_city, aggregation=aggregation, dataset=dataset
            ):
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
    hours = weather.fetch_weather(client, city.lon, city.lat, first, now.date())
    daily = daily_document(city, series, hours, now)
    files = {
        f"{PREFIX}/{city.id}/daily.json": daily,
        f"{PREFIX}/{city.id}/patterns.json": patterns_document(daily, now),
    }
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
        },
    )
    return files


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


def collect(client: httpx.Client, now: datetime | None = None) -> dict[str, dict[str, Any]]:
    now = now or datetime.now(UTC)
    files: dict[str, dict[str, Any]] = {}
    for city in CITIES:
        files.update(collect_city(client, city, now))
    files[f"{PREFIX}/index.json"] = index_document(files, now)
    validate(files)
    return files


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


def publish_air(store: ObjectStore, files: dict[str, dict[str, Any]]) -> None:
    """Validate, then upload; the index last, so a reader never sees an index naming a missing file."""
    validate(files)
    for key in sorted(k for k in files if not k.endswith("/index.json")):
        store.put_bytes(key, json.dumps(files[key], separators=(",", ":")).encode(), AIR_META)
    store.put_bytes(f"{PREFIX}/index.json", json.dumps(files[f"{PREFIX}/index.json"]).encode(), AIR_META)
    log.info("published air quality", extra={"files": len(files)})
