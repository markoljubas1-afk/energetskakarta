"""Hourly weather at a city's point from Open-Meteo's historical archive (ERA5 reanalysis, CC BY 4.0).

The model is pinned to ERA5: Open-Meteo's default picks the best model per period and would switch to a
finer one in 2017, a step in the boundary layer height in the middle of the series. ERA5 is about 25 km
across, so every station of one city falls in the same cell; the weather is the city's, not the station's
(tasks/todo.md, Faza Z, Z1). ERA5 lags a few days: hours it has not reached are absent, never forecast.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import Any

import httpx

from energymap.air.eea import AirDataError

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


def fetch_weather(client: httpx.Client, lon: float, lat: float, start: date, end: date) -> list[WeatherHour]:
    """Every hour from ``start`` to ``end`` (inclusive, UTC days), asked one year at a time."""
    hours: list[WeatherHour] = []
    for year in range(start.year, end.year + 1):
        first, last = max(start, date(year, 1, 1)), min(end, date(year, 12, 31))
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
        hours.extend(read_weather(response.json()))
    return hours
