"""The last seven days for "now" on the map: ``air/now.json`` (tasks/todo.md, Faza Z, Z2).

Fixtures: Zagreb hourly NO2 at SPO 402 from the EEA up-to-date dataset (1-2 January 2026, UTC+1) and a real
Open-Meteo forecast answer for Slavonski Brod (GFS, past_days=7, 10-17 December 2026), moved in time where a
test needs the two to meet.
"""

from __future__ import annotations

import json
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap.air import eea
from energymap.air.eea import Aggregation, AirDataError
from energymap.air.now import (
    FORECAST_MODEL,
    NOW_KEY,
    WINDOW_HOURS,
    CityRead,
    fetch_recent_measurements,
    fetch_recent_weather,
    now_document,
    publish_now,
    validate_now,
    window,
)
from energymap.air.publish import read_local, write_local
from energymap.air.series import CITIES
from energymap.air.weather import WeatherHour, read_weather
from energymap.publish import DirectoryStore

ZAGREB, BROD = CITIES[:2]


def _reads(zagreb: CityRead, brod: CityRead | None = None) -> list[CityRead]:
    """Every city once, in order: Zagreb and Slavonski Brod as given, the others with nothing measured."""
    weather = brod.weather if brod is not None else []
    return [zagreb, brod or CityRead(BROD, [], [], []), *(CityRead(c, [], weather, []) for c in CITIES[2:])]


# the fixture's newest hour starts 2 January 2026 22:00 UTC (23:00 at UTC+1)
NOW = datetime(2026, 1, 3, 0, 40, tzinfo=UTC)


@pytest.fixture
def air(fixtures: Path) -> Path:
    return fixtures / "air"


def _forecast(air: Path) -> dict[str, Any]:
    doc: dict[str, Any] = json.loads((air / "openmeteo_forecast_brod.json").read_text(encoding="utf-8"))
    return doc


def _no2(air: Path) -> list[eea.Measurement]:
    return eea.read_file(
        (air / "e2a_hour_no2.parquet").read_bytes(), Aggregation.HOUR, eea.Dataset.UP_TO_DATE
    ).measurements


def _weather_until(air: Path, end: datetime) -> list[WeatherHour]:
    """The forecast fixture's 192 hours moved to end at ``end``."""
    hours = read_weather(_forecast(air))
    shift = end - hours[-1].time
    return [replace(h, time=h.time + shift) for h in hours]


def test_the_window_is_the_last_seven_days_of_complete_hours() -> None:
    hours = window(NOW)
    assert len(hours) == WINDOW_HOURS == 168
    # 00:40 on 3 January: the hour 23:00-00:00 is the newest one that has ended
    assert hours[-1] == datetime(2026, 1, 2, 23, tzinfo=UTC)
    assert hours[0] == datetime(2025, 12, 27, tzinfo=UTC)
    assert window(datetime(2026, 1, 3, 1, 40, tzinfo=UTC).astimezone()) == window(
        datetime(2026, 1, 3, 1, 40, tzinfo=UTC)
    )


def test_a_city_carries_its_series_and_the_weather_at_each_hours_end(air: Path) -> None:
    weather = _weather_until(air, datetime(2026, 1, 3, tzinfo=UTC))
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), weather, []), CityRead(BROD, [], weather, [])), NOW)
    validate_now(doc)
    assert (doc["firstHour"], doc["hours"], doc["weatherModel"]) == (
        "2025-12-27T00:00:00Z",
        168,
        "gfs_seamless",
    )
    zagreb, brod = doc["cities"][:2]
    [series] = zagreb["series"]
    assert series["samplingPoint"] == "HR/HR_DOC_TYPE_D_SPO_402" and series["pollutant"] == "no2"
    values = series["values"]
    assert sum(v is not None for v in values) == 48
    # the window's last hour (23:00-00:00) is not in the file yet; the newest measured one starts at 22:00
    assert values[-1] is None and values[-2] is not None
    assert zagreb["latestHour"] == "2026-01-02T22:00:00Z"
    at = {h.time: h for h in weather}
    end = at[datetime(2026, 1, 3, tzinfo=UTC)].boundary_layer_m
    assert end is not None and zagreb["weather"]["boundaryLayer"][-1] == round(end)
    # a city with nothing measured in the window is still there, grey on the map, never missing
    assert brod["series"] == [] and brod["latestHour"] is None
    assert brod["point"] == [BROD.lon, BROD.lat]


def test_a_station_that_stopped_is_left_out(air: Path) -> None:
    old = eea.Measurement(
        "HR/HR_DOC_TYPE_D_SPO_414",
        "pm10",
        Aggregation.HOUR,
        datetime(2014, 3, 1, tzinfo=UTC),
        datetime(2014, 3, 1, 1, tzinfo=UTC),
        40.0,
        False,
    )
    doc = now_document(_reads(CityRead(ZAGREB, [*_no2(air), old], [], [])), NOW)
    assert [s["samplingPoint"] for s in doc["cities"][0]["series"]] == ["HR/HR_DOC_TYPE_D_SPO_402"]
    # no weather (the service failed to answer for these hours): gaps, not zeros
    assert set(doc["cities"][0]["weather"]["temperature"]) == {None}


def test_the_forecast_hours_still_to_come_are_cut(air: Path) -> None:
    asked: list[httpx.URL] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url)
        return httpx.Response(200, json=_forecast(air))

    now = datetime(2026, 12, 17, 22, 49, tzinfo=UTC)
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        hours = fetch_recent_weather(client, BROD, now)
    [url] = asked
    assert url.params["models"] == FORECAST_MODEL and url.params["past_days"] == "7"
    assert url.params["timezone"] == "UTC" and url.params["wind_speed_unit"] == "ms"
    assert hours[0].time == datetime(2026, 12, 10, tzinfo=UTC)
    assert hours[-1].time == datetime(2026, 12, 17, 22, tzinfo=UTC)
    assert all(h.boundary_layer_m is not None for h in hours)


def test_only_the_up_to_date_hourly_files_are_read_and_their_publication_noted(air: Path) -> None:
    queries: list[dict[str, Any]] = []
    parquet = (air / "e2a_hour_no2.parquet").read_bytes()

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST":
            queries.append(json.loads(request.content))
            return httpx.Response(200, text="﻿ParquetFileUrl\r\nhttps://eea.test/SPO_402.parquet\r\n")
        return httpx.Response(
            200, content=parquet, headers={"Last-Modified": "Thu, 17 Dec 2026 22:44:44 GMT"}
        )

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        measurements, published = fetch_recent_measurements(client, ZAGREB)
    [query] = queries
    assert (query["dataset"], query["aggregationType"], query["cities"]) == (1, "hour", ["Zagreb"])
    assert len(measurements) == 48 and published == ["Thu, 17 Dec 2026 22:44:44 GMT"]


def test_a_broken_document_is_not_published(air: Path, tmp_path: Path) -> None:
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), [], [])), NOW)
    short = json.loads(json.dumps(doc))
    short["cities"][0]["series"][0]["values"].pop()
    with pytest.raises(AirDataError, match="zagreb has columns of lengths"):
        publish_now(DirectoryStore(tmp_path), short)
    one_city = {**doc, "cities": doc["cities"][:1]}
    with pytest.raises(AirDataError, match="expected \\['zagreb', 'slavonski-brod', 'split'"):
        validate_now(one_city)
    assert not (tmp_path / NOW_KEY).exists()
    publish_now(DirectoryStore(tmp_path), doc)
    assert json.loads((tmp_path / NOW_KEY).read_text(encoding="utf-8"))["hours"] == 168


def test_the_full_publish_leaves_now_alone(air: Path, tmp_path: Path) -> None:
    """``now.json`` is rebuilt every hour on its own; the full rebuild must not carry a copy of it along."""
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), [], [])), NOW)
    write_local(tmp_path, {NOW_KEY: doc, "air/index.json": {"version": 1}})
    assert list(read_local(tmp_path)) == ["air/index.json"]


def test_the_window_moves_with_the_clock() -> None:
    later = window(NOW + timedelta(hours=1))
    assert later[0] == window(NOW)[1] and later[-1] == window(NOW)[-1] + timedelta(hours=1)
