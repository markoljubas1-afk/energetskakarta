"""The last seven days of the pilot cities' air quality, for "now" on the map: ``air/now.json``
(tasks/todo.md, Faza Z, Z2).

Small on purpose, so it can be rebuilt every hour: only the EEA up-to-date (E2a, unverified) hourly files, and
the weather for the same hours from Open-Meteo's forecast service. The archive the history uses (ERA5) runs
about six days behind, so it has nothing for "now". Of the forecast models only NOAA GFS gives the boundary
layer height (checked 2026-12-17 against ECMWF IFS, ICON, Météo-France), so GFS gives all five variables: one
model, never mixed with ERA5. Hours after the moment of the run are forecasts and are cut; ``now.json`` holds
only hours that have passed.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx

from energymap.air import eea
from energymap.air.eea import AirDataError, Measurement
from energymap.air.publish import NOW_FILE, PREFIX
from energymap.air.series import CITIES, VERSION, City, group_series
from energymap.air.weather import VARIABLES, WeatherHour, read_weather
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

NOW_KEY = f"{PREFIX}/{NOW_FILE}"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
FORECAST_MODEL = "gfs_seamless"
#: seven days of hours, the newest the last complete one
WINDOW_HOURS = 168
HOUR = timedelta(hours=1)
# rebuilt every hour; EEA itself publishes about every three hours
NOW_META = ObjectMeta("application/json; charset=utf-8", "public, max-age=300, must-revalidate")

SOURCES = (
    {
        "name": "European Environment Agency, Air Quality Download Service (E2a up-to-date, not verified)",
        "url": "https://eeadmz1-downloads-webapp.azurewebsites.net/",
    },
    {
        "name": "Weather data by Open-Meteo.com (NOAA GFS)",
        "url": "https://open-meteo.com/",
        "license": "CC-BY-4.0",
    },
)


@dataclass(frozen=True, slots=True)
class CityRead:
    """What one run found for a city."""

    city: City
    measurements: list[Measurement]
    weather: list[WeatherHour]
    #: ``Last-Modified`` of each EEA file, to learn how often the service publishes
    published: list[str]


def window(now: datetime) -> list[datetime]:
    """The starts of the last WINDOW_HOURS complete hours before ``now`` (UTC)."""
    end = now.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    return [end - HOUR * (WINDOW_HOURS - i) for i in range(WINDOW_HOURS)]


def fetch_recent_weather(client: httpx.Client, city: City, now: datetime) -> list[WeatherHour]:
    """The past seven days and today from the forecast service, without the hours still to come."""
    response = client.get(
        FORECAST_URL,
        params={
            "latitude": city.lat,
            "longitude": city.lon,
            "hourly": ",".join(VARIABLES),
            "models": FORECAST_MODEL,
            "past_days": 7,
            "forecast_days": 1,
            "timezone": "UTC",
            "wind_speed_unit": "ms",
        },
        timeout=120,
    )
    response.raise_for_status()
    return [hour for hour in read_weather(response.json()) if hour.time <= now]


def fetch_recent_measurements(client: httpx.Client, city: City) -> tuple[list[Measurement], list[str]]:
    measurements: list[Measurement] = []
    published: list[str] = []
    for url in eea.file_urls(
        client,
        country=city.country,
        city=city.eea_city,
        aggregation=eea.Aggregation.HOUR,
        dataset=eea.Dataset.UP_TO_DATE,
    ):
        response = client.get(url, timeout=300)
        response.raise_for_status()
        published.append(response.headers.get("last-modified", ""))
        measurements.extend(
            eea.read_file(response.content, eea.Aggregation.HOUR, eea.Dataset.UP_TO_DATE).measurements
        )
    return measurements, published


def _iso(moment: datetime) -> str:
    return moment.isoformat().replace("+00:00", "Z")


def _round(value: float | None, digits: int) -> float | None:
    return None if value is None else round(value, digits)


def city_document(read: CityRead, hours: Sequence[datetime]) -> dict[str, Any]:
    """One city over the window. A series without a value in the window is left out (a station that stopped);
    ``latestHour`` is the start of the newest hour with any value, or null when there is none."""
    series = []
    latest: datetime | None = None
    for s in group_series(m for m in read.measurements if m.aggregation is eea.Aggregation.HOUR):
        values = [_round(m.value, 1) if (m := s.values.get(t)) else None for t in hours]
        present = [t for t, v in zip(hours, values, strict=True) if v is not None]
        if not present:
            continue
        latest = max(present[-1], latest) if latest else present[-1]
        series.append({"samplingPoint": s.sampling_point, "pollutant": s.pollutant, "values": values})
    # an hourly value is the mean over [start, end): the weather at its end
    at = {w.time: w for w in read.weather}
    ends = [at.get(t + HOUR) for t in hours]
    return {
        "id": read.city.id,
        "name": read.city.name,
        "country": read.city.country,
        "point": [read.city.lon, read.city.lat],
        "latestHour": None if latest is None else _iso(latest),
        "series": series,
        "weather": {
            "temperature": [_round(None if w is None else w.temperature_c, 1) for w in ends],
            "humidity": [_round(None if w is None else w.humidity_pct, 0) for w in ends],
            "pressure": [_round(None if w is None else w.pressure_hpa, 1) for w in ends],
            "wind": [_round(None if w is None else w.wind_ms, 1) for w in ends],
            "boundaryLayer": [_round(None if w is None else w.boundary_layer_m, 0) for w in ends],
        },
    }


def now_document(reads: Sequence[CityRead], now: datetime) -> dict[str, Any]:
    hours = window(now)
    return {
        "version": VERSION,
        "generatedAt": now.isoformat(),
        "firstHour": _iso(hours[0]),
        "hours": len(hours),
        "unit": "µg/m³",
        "weatherModel": FORECAST_MODEL,
        "cities": [city_document(read, hours) for read in reads],
        "sources": list(SOURCES),
    }


def validate_now(doc: dict[str, Any]) -> None:
    """Every pilot city once, every column one value per hour of the window."""
    ids = [city.get("id") for city in doc.get("cities", [])]
    if ids != [city.id for city in CITIES]:
        raise AirDataError(f"air/now.json: cities {ids}, expected {[city.id for city in CITIES]}")
    hours = doc.get("hours")
    if hours != WINDOW_HOURS:
        raise AirDataError(f"air/now.json: {hours} hours, expected {WINDOW_HOURS}")
    for city in doc["cities"]:
        lengths = {len(s["values"]) for s in city["series"]} | {len(v) for v in city["weather"].values()}
        if lengths - {hours}:
            raise AirDataError(f"air/now.json: {city['id']} has columns of lengths {sorted(lengths)}")


Report = list[dict[str, Any]]


def collect_now(client: httpx.Client, now: datetime | None = None) -> tuple[dict[str, Any], Report]:
    """The document, and per city what to report: the newest hour and when EEA last published."""
    now = now or datetime.now(UTC)
    reads = []
    for city in CITIES:
        measurements, published = fetch_recent_measurements(client, city)
        reads.append(CityRead(city, measurements, fetch_recent_weather(client, city, now), published))
    doc = now_document(reads, now)
    validate_now(doc)
    report = [
        {
            "id": city["id"],
            "latestHour": city["latestHour"],
            "series": len(city["series"]),
            "published": r.published,
        }
        for city, r in zip(doc["cities"], reads, strict=True)
    ]
    log.info("collected air quality now", extra={"cities": report})
    return doc, report


def publish_now(store: ObjectStore, doc: dict[str, Any]) -> None:
    validate_now(doc)
    store.put_bytes(NOW_KEY, json.dumps(doc, separators=(",", ":")).encode(), NOW_META)
    log.info("published air quality now", extra={"key": NOW_KEY})
