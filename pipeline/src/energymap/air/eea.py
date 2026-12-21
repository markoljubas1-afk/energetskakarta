"""Air quality measurements from the European Environment Agency (Air Quality Download Service).

The service answers a query (country, city, pollutants, dataset, aggregation) with a list of Parquet files,
one per sampling point. Two datasets: E1a, verified by the reporting country and published once a year for
the year before; E2a ("up-to-date"), unverified, from 2024 on. Together they make one continuous series per
sampling point (tasks/todo.md, Faza Z, Z0). A value is validated when it comes from E1a, whatever its
verification flag, and never when it comes from E2a (owner 2026-12-19): Austria flags whole E1a years of NO2
"preliminary verified" (2), and Austria and Italy flag recent E2a days 2 or 1.

Times in the files are UTC+1 all year round (no summer time). They are turned into UTC once, here.
"""

from __future__ import annotations

import io
import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from enum import IntEnum, StrEnum
from typing import TYPE_CHECKING

import httpx
import pyarrow.parquet as pq

if TYPE_CHECKING:
    from energymap.air.series import City

API_URL = "https://eeadmz1-downloads-api-appservice.azurewebsites.net"
#: the names the download service takes; its pollutant filter is ignored unless a city is named as well
REQUEST_POLLUTANTS = ("PM2.5", "PM10", "NO2")
#: EEA pollutant codes (http://dd.eionet.europa.eu/vocabulary/aq/pollutant) to our names
POLLUTANTS: dict[int, str] = {6001: "pm25", 5: "pm10", 8: "no2"}
UNIT = "ug.m-3"
#: EEA validity flags: valid (2 and 3: below the detection limit, as reported) and not valid
VALID = frozenset({1, 2, 3})
NOT_VALID = frozenset({-1, -99})
#: EEA verification flags: 1 verified, 2 preliminary verified, 3 not verified. Checked to be known, but the
#: dataset, not the flag, says whether a value is validated (module docstring)
VERIFICATION_FLAGS = frozenset({1, 2, 3})
#: EEA aggregation types seen in the files (2026-12-19). One sampling point's file can mix them: hourly rows
#: with "var" rows in Maribor, hourly and daily rows in Trieste; such a file comes back for both queries
AGGREGATION_TYPES = frozenset({"hour", "day", "var"})
EEA_OFFSET = timedelta(hours=1)
COLUMNS = (
    "Samplingpoint",
    "Pollutant",
    "Start",
    "End",
    "Value",
    "Unit",
    "AggType",
    "Validity",
    "Verification",
)


class AirDataError(ValueError):
    """A file or answer from the EEA service is not what this module knows how to read."""


class Dataset(IntEnum):
    UP_TO_DATE = 1  # E2a
    VERIFIED = 2  # E1a


class Aggregation(StrEnum):
    HOUR = "hour"
    DAY = "day"


@dataclass(frozen=True, slots=True)
class Measurement:
    """One valid hourly or daily value of one sampling point, in µg/m³, over [start, end) in UTC."""

    sampling_point: str
    pollutant: str
    aggregation: Aggregation
    start: datetime
    end: datetime
    value: float
    #: from E1a, the validated dataset (module docstring)
    verified: bool


@dataclass(frozen=True, slots=True)
class FileRead:
    measurements: list[Measurement]
    #: rows the reporting country marked as not valid (left out: a gap, never a value)
    not_valid: int
    #: rows of another aggregation than the one asked for (left out: read by that aggregation's query, if any)
    other_aggregation: int = 0


def file_urls(
    client: httpx.Client, *, country: str, city: str | None, aggregation: Aggregation, dataset: Dataset
) -> list[str]:
    """The Parquet files of one city's sampling points for PM2.5, PM10 and NO2; of the whole country when
    ``city`` is None (the service then sends every pollutant: the caller keeps what it reads)."""
    response = client.post(
        f"{API_URL}/ParquetFile/urls",
        json={
            "countries": [country],
            "cities": [] if city is None else [city],
            "pollutants": list(REQUEST_POLLUTANTS),
            "dataset": int(dataset),
            "aggregationType": aggregation.value,
            "source": "API",
        },
        timeout=120,
    )
    response.raise_for_status()
    lines = [line.strip().lstrip("﻿") for line in response.text.splitlines()]
    if not lines or lines[0] != "ParquetFileUrl":
        raise AirDataError(
            f"unexpected answer from the EEA service for {city or country}: {response.text[:200]!r}"
        )
    return [line for line in lines[1:] if line]


#: a sampling point's file is named after its station: ".../SPO-RS0032A_06001_100.parquet"
_STATION_FILE = re.compile(r"/SPO-([A-Z]{2}\d{4}[A-Z])_[^/]*\.parquet$")
#: a file's name without folder and extension: ".../HR_DOC_TYPE_D_SPO_941.parquet" -> HR_DOC_TYPE_D_SPO_941
_FILE_NAME = re.compile(r"/([^/]+)\.parquet$")


def city_file_urls(
    client: httpx.Client, city: City, *, aggregation: Aggregation, dataset: Dataset
) -> list[str]:
    """A city's files: asked by its EEA name, or, for a city the service has no name for (Z4b), the country's
    files of the city's stations. A file whose station cannot be read from its name fails the run: it could
    be one of the city's."""
    if city.eea_city is not None:
        return file_urls(
            client, country=city.country, city=city.eea_city, aggregation=aggregation, dataset=dataset
        )
    urls = file_urls(client, country=city.country, city=None, aggregation=aggregation, dataset=dataset)
    points = {point for station in city.stations for point in station.points}
    if points:
        # Z4c: the file names carry no station code; the city's files are named one by one
        kept_points: list[str] = []
        for url in urls:
            name = _FILE_NAME.search(url)
            if name is None:
                raise AirDataError(f"{city.name}: cannot read the file name of the EEA file {url}")
            if name.group(1) in points:
                kept_points.append(url)
        return kept_points
    codes = {station.code for station in city.stations}
    kept: list[str] = []
    for url in urls:
        match = _STATION_FILE.search(url)
        if match is None:
            raise AirDataError(f"{city.name}: cannot read the station from the EEA file {url}")
        if match.group(1) in codes:
            kept.append(url)
    return kept


def _utc(local: datetime) -> datetime:
    if local.tzinfo is not None:
        raise AirDataError(f"EEA times are expected without a time zone (UTC+1), got {local.isoformat()}")
    return (local - EEA_OFFSET).replace(tzinfo=UTC)


def read_file(data: bytes, aggregation: Aggregation, dataset: Dataset) -> FileRead:
    """Read one sampling point's rows of ``aggregation`` from a file of ``dataset``. Fails loudly on anything
    unknown: a column, a pollutant, a unit, an aggregation type or a flag the module does not know would
    otherwise drop or misread data silently. Rows of another known aggregation are left out and counted."""
    table = pq.read_table(io.BytesIO(data))
    missing = [column for column in COLUMNS if column not in table.column_names]
    if missing:
        raise AirDataError(f"EEA file lacks columns {missing}")
    measurements: list[Measurement] = []
    not_valid = other_aggregation = 0
    for row in table.select(list(COLUMNS)).to_pylist():
        pollutant = POLLUTANTS.get(row["Pollutant"])
        if pollutant is None:
            raise AirDataError(f"unknown pollutant code {row['Pollutant']} in {row['Samplingpoint']}")
        if row["AggType"] not in AGGREGATION_TYPES:
            raise AirDataError(f"{row['Samplingpoint']}: unknown aggregation {row['AggType']!r}")
        if row["AggType"] != aggregation.value:
            other_aggregation += 1
            continue
        validity, verification = row["Validity"], row["Verification"]
        if validity not in VALID | NOT_VALID:
            raise AirDataError(f"unknown validity flag {validity} in {row['Samplingpoint']}")
        if verification not in VERIFICATION_FLAGS:
            raise AirDataError(f"unknown verification flag {verification} in {row['Samplingpoint']}")
        value = row["Value"]
        if validity in NOT_VALID or value is None:
            not_valid += 1
            continue
        if row["Unit"] != UNIT:
            raise AirDataError(f"{row['Samplingpoint']}: unit {row['Unit']!r}, expected {UNIT}")
        if not isinstance(value, Decimal | float | int):
            raise AirDataError(f"{row['Samplingpoint']}: value of type {type(value).__name__}")
        measurements.append(
            Measurement(
                sampling_point=str(row["Samplingpoint"]),
                pollutant=pollutant,
                aggregation=aggregation,
                start=_utc(row["Start"]),
                end=_utc(row["End"]),
                value=float(value),
                verified=dataset is Dataset.VERIFIED,
            )
        )
    return FileRead(measurements, not_valid, other_aggregation)


def merge(verified: Iterable[Measurement], up_to_date: Iterable[Measurement]) -> list[Measurement]:
    """One series from both datasets: where both have a value for the same sampling point and time, the
    verified one stands. Sorted by sampling point, then time."""
    merged = {(m.sampling_point, m.start): m for m in up_to_date}
    merged.update({(m.sampling_point, m.start): m for m in verified})
    return sorted(merged.values(), key=lambda m: (m.sampling_point, m.start))
