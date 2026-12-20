"""Hourly weather at a city's point from Open-Meteo's historical archive (ERA5 reanalysis, CC BY 4.0).

The model is pinned to ERA5: Open-Meteo's default picks the best model per period and would switch to a
finer one in 2017, a step in the boundary layer height in the middle of the series. ERA5 is about 25 km
across, so every station of one city falls in the same cell; the weather is the city's, not the station's
(tasks/todo.md, Faza Z, Z1). ERA5 lags a few days: hours it has not reached are absent, never forecast.

A year whose ERA5 no longer changes is kept between runs (Z4b, owner 2026-12-20), so a daily run asks
Open-Meteo for this year alone instead of every year since 2013: the first release (ERA5T) is replaced by the
final one two to three months later (Copernicus), so last year is final from April on. A kept year that does
not read, or was asked for another point or model, is asked again; a run never fails on it.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import Any

import httpx

from energymap.air.eea import AirDataError

log = logging.getLogger(__name__)

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
MODEL = "era5"
#: Open-Meteo variable -> (field on WeatherHour, unit Open-Meteo must report)
VARIABLES: dict[str, tuple[str, str]] = {
    "temperature_2m": ("temperature_c", "°C"),
    "relative_humidity_2m": ("humidity_pct", "%"),
    "pressure_msl": ("pressure_hpa", "hPa"),
    "wind_speed_10m": ("wind_ms", "m/s"),
    "boundary_layer_height": ("boundary_layer_m", "m"),
}


@dataclass(frozen=True, slots=True)
class WeatherHour:
    """Instantaneous values at ``time`` (UTC); None where the model has none yet."""

    time: datetime
    temperature_c: float | None
    humidity_pct: float | None
    pressure_hpa: float | None
    wind_ms: float | None
    boundary_layer_m: float | None


def _number(raw: Any) -> float | None:
    if raw is None:
        return None
    if isinstance(raw, bool) or not isinstance(raw, int | float):
        raise AirDataError(f"Open-Meteo value {raw!r} is not a number")
    return float(raw)


def read_weather(doc: Mapping[str, Any]) -> list[WeatherHour]:
    """Read one archive answer (``timezone=UTC``); fails on a missing variable or an unexpected unit."""
    if doc.get("utc_offset_seconds") != 0:
        raise AirDataError("Open-Meteo answer is not in UTC")
    units, hourly = doc.get("hourly_units", {}), doc.get("hourly", {})
    times = hourly.get("time")
    if not isinstance(times, list):
        raise AirDataError("Open-Meteo answer has no hourly times")
    columns: dict[str, list[Any]] = {}
    for variable, (field, unit) in VARIABLES.items():
        if units.get(variable) != unit:
            raise AirDataError(f"Open-Meteo {variable}: unit {units.get(variable)!r}, expected {unit!r}")
        values = hourly.get(variable)
        if not isinstance(values, list) or len(values) != len(times):
            raise AirDataError(f"Open-Meteo {variable}: missing or of the wrong length")
        columns[field] = values
    return [
        WeatherHour(
            time=datetime.fromisoformat(str(stamp)).replace(tzinfo=UTC),
            **{field: _number(values[i]) for field, values in columns.items()},
        )
        for i, stamp in enumerate(times)
    ]


def _ask(client: httpx.Client, lon: float, lat: float, first: date, last: date) -> dict[str, Any]:
    """One archive answer, ``first`` to ``last`` (inclusive, UTC days)."""
    response = client.get(
        ARCHIVE_URL,
        params={
            "latitude": lat,
            "longitude": lon,
            "start_date": first.isoformat(),
            "end_date": last.isoformat(),
            "hourly": ",".join(VARIABLES),
            "models": MODEL,
            "timezone": "UTC",
            "wind_speed_unit": "ms",
        },
        timeout=120,
    )
    response.raise_for_status()
    answer: dict[str, Any] = response.json()
    return answer


def fetch_weather(client: httpx.Client, lon: float, lat: float, start: date, end: date) -> list[WeatherHour]:
    """Every hour from ``start`` to ``end`` (inclusive, UTC days), asked one year at a time."""
    hours: list[WeatherHour] = []
    for year in range(start.year, end.year + 1):
        first, last = max(start, date(year, 1, 1)), min(end, date(year, 12, 31))
        hours.extend(read_weather(_ask(client, lon, lat, first, last)))
    return hours


# ---------------------------------------------------------------- years kept between runs

KEPT_VERSION = 1


def final_year(year: int, today: date) -> bool:
    """Whether ERA5 for ``year`` is the final release: any year before last, and last year from April on."""
    return year < today.year - 1 or (year == today.year - 1 and today >= date(today.year, 4, 1))


def kept_document(answer: Mapping[str, Any], lon: float, lat: float, year: int) -> dict[str, Any]:
    """A final year's archive answer as kept, with what it was asked for."""
    return {
        "version": KEPT_VERSION,
        "point": [lon, lat],
        "model": MODEL,
        "variables": list(VARIABLES),
        "year": year,
        "answer": dict(answer),
    }


def _whole_year(hours: list[WeatherHour], year: int) -> bool:
    """Every hour of the year, each with every variable."""
    expected = (datetime(year + 1, 1, 1, tzinfo=UTC) - datetime(year, 1, 1, tzinfo=UTC)).days * 24
    return len(hours) == expected and all(
        None not in (h.temperature_c, h.humidity_pct, h.pressure_hpa, h.wind_ms, h.boundary_layer_m)
        for h in hours
    )


def _read_kept(doc: Mapping[str, Any] | None, lon: float, lat: float, year: int) -> list[WeatherHour] | None:
    """The hours of a kept year, or None when it is missing, for something else, or does not read whole."""
    if doc is None:
        return None
    wanted = {"version": KEPT_VERSION, "point": [lon, lat], "model": MODEL, "variables": list(VARIABLES)}
    if any(doc.get(key) != value for key, value in wanted.items()) or doc.get("year") != year:
        log.info("kept weather is for something else; asked again", extra={"year": year})
        return None
    answer = doc.get("answer")
    try:
        hours = read_weather(answer) if isinstance(answer, Mapping) else None
    except AirDataError as error:
        log.warning("kept weather does not read; asked again", extra={"year": year, "error": str(error)})
        return None
    if hours is None or not _whole_year(hours, year):
        log.warning("kept weather is not a whole year; asked again", extra={"year": year})
        return None
    return hours


@dataclass(frozen=True)
class WeatherRead:
    hours: list[WeatherHour]
    #: final years asked this run, whole, to keep: year -> document
    keep: dict[int, dict[str, Any]]
    #: years asked from Open-Meteo this run
    asked: int


def weather_with_kept(
    client: httpx.Client,
    lon: float,
    lat: float,
    start: date,
    end: date,
    kept: Callable[[int], Mapping[str, Any] | None],
    today: date,
) -> WeatherRead:
    """The hours ``fetch_weather`` gives, taking final years from ``kept`` where they read. A final year is
    asked whole, so it can be kept, and cut to ``start``..``end`` like every other."""
    hours: list[WeatherHour] = []
    keep: dict[int, dict[str, Any]] = {}
    asked = 0
    for year in range(start.year, end.year + 1):
        final = final_year(year, today)
        year_hours = _read_kept(kept(year), lon, lat, year) if final else None
        if year_hours is None:
            first = date(year, 1, 1) if final else max(start, date(year, 1, 1))
            last = date(year, 12, 31) if final else min(end, date(year, 12, 31))
            answer = _ask(client, lon, lat, first, last)
            asked += 1
            year_hours = read_weather(answer)
            if final and _whole_year(year_hours, year):
                keep[year] = kept_document(answer, lon, lat, year)
        hours.extend(h for h in year_hours if start <= h.time.date() <= end)
    return WeatherRead(hours, keep, asked)


def kept_from_url(
    client: httpx.Client, base_url: str, city_id: str
) -> Callable[[int], Mapping[str, Any] | None]:
    """A city's kept years from the public bucket (``air/weather/<city>/<year>.json``). A missing year is
    None; so is one the bucket does not serve, logged: it costs a fresh download, never the run."""

    def get(year: int) -> Mapping[str, Any] | None:
        url = f"{base_url.rstrip('/')}/{kept_key(city_id, year)}"
        try:
            response = client.get(url, timeout=60)
        except httpx.HTTPError as error:
            log.warning("kept weather not reachable", extra={"url": url, "error": str(error)})
            return None
        if response.status_code == 404:
            return None
        if response.status_code != 200:
            log.warning(f"kept weather answered {response.status_code}", extra={"url": url})
            return None
        try:
            doc = response.json()
        except json.JSONDecodeError as error:
            log.warning("kept weather is not JSON", extra={"url": url, "error": str(error)})
            return None
        return doc if isinstance(doc, Mapping) else None

    return get


def kept_key(city_id: str, year: int) -> str:
    """Where a city's kept year is published."""
    return f"air/weather/{city_id}/{year}.json"
