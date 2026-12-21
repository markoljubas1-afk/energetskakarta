"""Sarajevo's hourly PM2.5 from the AirNow monitor there, read through OpenAQ (tasks/todo.md, „Zrak, korak B”,
step 2).

EEA's up-to-date flow carries nothing hourly for Sarajevo. Of the stations OpenAQ lists within 15 km, one
reference monitor reports every hour: location 9598, provider AirNow, licence "US Public Domain" (checked on
21 December 2026 with the owner's key). The owner decided the same day to show it, named as what it is; it is
not part of Bosnia and Herzegovina's own network. Low-cost sensors, which OpenAQ also lists, are not used.

Like the other second source (iszz.py) it fills a gap and replaces nothing, and nothing from it is verified.
"""

from __future__ import annotations

import logging
from collections.abc import Set as AbstractSet
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Final

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from energymap.air.eea import Aggregation, AirDataError, Measurement
from energymap.air.series import City

log = logging.getLogger(__name__)

API_URL: Final = "https://api.openaq.org/v3"
SOURCE: Final = {
    "name": "AirNow monitor in Sarajevo, through OpenAQ (US Public Domain); hourly data, not verified",
    "url": "https://explore.openaq.org/locations/9598",
}
UNIT: Final = "µg/m³"
WINDOW: Final = timedelta(days=7)
HOUR: Final = timedelta(hours=1)
#: a week of hours, with room to spare, in one page
PAGE: Final = 200
PREFIX: Final = "openaq:"


class NoKeyError(AirDataError):
    """OpenAQ answers only with a key (the repository secret OPENAQ_API_KEY): without one the city is skipped,
    said in the log and the run's report, and nothing else is affected."""


@dataclass(frozen=True, slots=True)
class OpenaqSensor:
    id: int
    #: OpenAQ's location, for the link a reader can follow
    location: int
    #: how the station is named next to its series
    station: str
    pollutant: str


SENSORS: Final[dict[str, OpenaqSensor]] = {
    "sarajevo": OpenaqSensor(5077681, 9598, "Sarajevo (AirNow)", "pm25"),
}


class _Moment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    utc: datetime


class _Period(BaseModel):
    model_config = ConfigDict(extra="ignore")
    start: _Moment = Field(alias="datetimeFrom")
    end: _Moment = Field(alias="datetimeTo")


class _Parameter(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: str
    units: str


class _Flags(BaseModel):
    model_config = ConfigDict(extra="ignore")
    flagged: bool = Field(alias="hasFlags")


class _Hour(BaseModel):
    model_config = ConfigDict(extra="ignore")
    #: null for an hour the monitor did not report (seen in the real answer of 21 December 2026)
    value: float | None
    parameter: _Parameter
    period: _Period
    flags: _Flags = Field(alias="flagInfo")


class _Answer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    results: list[_Hour]


def sampling_point(sensor: OpenaqSensor) -> str:
    return f"{PREFIX}{sensor.station}"


def station_of(point: str) -> str | None:
    """The station's name for one of this source's sampling points; None for anybody else's."""
    return point[len(PREFIX) :] if point.startswith(PREFIX) else None


def read_hours(payload: object, sensor: OpenaqSensor) -> list[Measurement]:
    """OpenAQ's hours as measurements. An answer about another pollutant, in another unit or over anything but
    whole hours is refused whole. An hour without a value, a flagged hour, or a value below zero (AirNow's
    way of writing a missing one) is a gap: left out, never a value."""
    try:
        answer = _Answer.model_validate(payload)
    except ValidationError as error:
        raise AirDataError(f"openaq {sensor.station}: the answer has no readable results") from error
    measurements: list[Measurement] = []
    for hour in answer.results:
        if hour.parameter.name != sensor.pollutant:
            raise AirDataError(f"openaq {sensor.station}: {hour.parameter.name}, expected {sensor.pollutant}")
        if hour.parameter.units != UNIT:
            raise AirDataError(f"openaq {sensor.station}: unit {hour.parameter.units!r}, expected {UNIT!r}")
        start, end = hour.period.start.utc.astimezone(UTC), hour.period.end.utc.astimezone(UTC)
        if end - start != HOUR or start.minute or start.second:
            raise AirDataError(f"openaq {sensor.station}: {start.isoformat()} is not a whole hour")
        if hour.value is None or hour.flags.flagged or hour.value < 0:
            continue
        measurements.append(
            Measurement(
                sampling_point=sampling_point(sensor),
                pollutant=sensor.pollutant,
                aggregation=Aggregation.HOUR,
                start=start,
                end=end,
                value=hour.value,
                verified=False,
            )
        )
    return measurements


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def fetch(client: httpx.Client, sensor: OpenaqSensor, now: datetime, key: str) -> list[Measurement]:
    last = now.replace(minute=0, second=0, microsecond=0)
    response = client.get(
        f"{API_URL}/sensors/{sensor.id}/hours",
        params={"datetime_from": _iso(last - WINDOW), "datetime_to": _iso(last), "limit": PAGE},
        headers={"X-API-Key": key},
        timeout=60,
    )
    response.raise_for_status()
    try:
        payload = response.json()
    except ValueError as error:
        raise AirDataError(f"openaq {sensor.station}: the answer is not JSON") from error
    return read_hours(payload, sensor)


def fill(
    client: httpx.Client, city: City, *, have: AbstractSet[str], now: datetime, key: str | None
) -> list[Measurement]:
    """The city's hourly measurements of its sensor's pollutant, when it does not already ``have`` it; nothing
    for a city without a sensor here. Raises ``NoKeyError`` when there is something to ask and no key."""
    sensor = SENSORS.get(city.id)
    if sensor is None or sensor.pollutant in have:
        return []
    if not key:
        raise NoKeyError("no OPENAQ_API_KEY")
    found = fetch(client, sensor, now, key)
    log.info("read openaq", extra={"city": city.id, "station": sensor.station, "hours": len(found)})
    return found
