"""Z4b (tasks/todo.md): cities found by their stations, not by an EEA city name; ERA5 kept between runs."""

from __future__ import annotations

import json
import math
from collections.abc import Mapping
from datetime import UTC, date, datetime, timedelta
from typing import Any

import httpx
import pytest

from energymap.air import eea, weather
from energymap.air.eea import AirDataError
from energymap.air.series import CITIES, City, Station, city_sources
from energymap.air.weather import final_year, kept_document, kept_from_url, weather_with_kept

# ---------------------------------------------------------------- the cities


def _km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    """Great-circle distance on a sphere of the Earth's mean radius."""
    p1, p2, dl = math.radians(lat1), math.radians(lat2), math.radians(lon2 - lon1)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(a))


def test_the_western_balkan_cities_are_in_after_the_eu_ones() -> None:
    ids = [city.id for city in CITIES]
    assert ids[-7:] == ["beograd", "sarajevo", "tuzla", "zenica", "pristina", "prizren", "korce"]
    assert ids[0] == "zagreb"


def test_a_city_is_found_by_its_eea_name_or_by_its_stations_never_both() -> None:
    for city in CITIES:
        assert (city.eea_city is None) != (len(city.stations) == 0), city.id


def test_a_citys_stations_are_urban_or_suburban_and_near_its_centre() -> None:
    for city in CITIES:
        for station in city.stations:
            assert station.code[:2] == city.country, station.code
            assert station.area in {"urban", "suburban"}, station.code
            assert _km(city.lon, city.lat, station.lon, station.lat) <= 10, station.code


def test_a_city_found_by_its_stations_names_where_their_coordinates_come_from() -> None:
    beograd = next(city for city in CITIES if city.id == "beograd")
    zagreb = CITIES[0]
    assert any("zenodo" in source["url"] for source in city_sources(beograd))
    assert not any("zenodo" in source["url"] for source in city_sources(zagreb))


# ---------------------------------------------------------------- EEA files by station

BASE = "https://eeadmz1batchservice02.blob.core.windows.net/airquality-p-e1a/RS"
TEST_CITY = City(
    "test",
    "Test",
    None,
    "RS",
    20.457,
    44.818,
    (Station("RS0032A", 20.4591, 44.8211, "urban"),),
)


def _service(urls: list[str], asked: list[dict[str, Any]]) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(json.loads(request.content))
        return httpx.Response(200, text="﻿ParquetFileUrl\n" + "\n".join(urls) + "\n")

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_a_city_without_an_eea_name_asks_for_its_country_and_keeps_its_stations_files() -> None:
    asked: list[dict[str, Any]] = []
    files = [
        f"{BASE}/SPO-RS0032A_06001_100.parquet",
        f"{BASE}/SPO-RS0032A_00008_100.parquet",
        f"{BASE}/SPO-RS0049A_06001_100.parquet",
    ]
    with _service(files, asked) as client:
        urls = eea.city_file_urls(
            client, TEST_CITY, aggregation=eea.Aggregation.HOUR, dataset=eea.Dataset.VERIFIED
        )
    assert urls == files[:2]
    assert asked[0]["countries"] == ["RS"] and asked[0]["cities"] == []


def test_a_city_with_an_eea_name_still_asks_by_it() -> None:
    asked: list[dict[str, Any]] = []
    with _service([], asked) as client:
        eea.city_file_urls(client, CITIES[0], aggregation=eea.Aggregation.DAY, dataset=eea.Dataset.VERIFIED)
    assert asked[0]["countries"] == ["HR"] and asked[0]["cities"] == ["Zagreb"]


def test_a_file_whose_station_cannot_be_read_fails_loudly() -> None:
    with (
        _service([f"{BASE}/something-else.parquet"], []) as client,
        pytest.raises(AirDataError, match=r"something-else\.parquet"),
    ):
        eea.city_file_urls(client, TEST_CITY, aggregation=eea.Aggregation.HOUR, dataset=eea.Dataset.VERIFIED)


# ---------------------------------------------------------------- ERA5 kept between runs

LON, LAT = 20.457, 44.818


def _answer(first: date, last: date, gap: datetime | None = None) -> dict[str, Any]:
    """An archive answer shaped like Open-Meteo's, its values made from the hour, so any two answers agree."""
    times: list[str] = []
    moment = datetime(first.year, first.month, first.day, tzinfo=UTC)
    while moment.date() <= last:
        times.append(moment.strftime("%Y-%m-%dT%H:%M"))
        moment += timedelta(hours=1)
    stamp = [datetime.fromisoformat(t).replace(tzinfo=UTC).timestamp() / 3600 for t in times]
    hourly: dict[str, list[Any]] = {"time": times}
    for i, variable in enumerate(weather.VARIABLES):
        hourly[variable] = [
            None if gap is not None and t == gap.strftime("%Y-%m-%dT%H:%M") else (s % 97) + i
            for t, s in zip(times, stamp, strict=True)
        ]
    units = {variable: unit for variable, (_, unit) in weather.VARIABLES.items()}
    return {"utc_offset_seconds": 0, "hourly_units": units, "hourly": hourly}


def _archive(asked: list[tuple[date, date]], gap: datetime | None = None) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        first = date.fromisoformat(request.url.params["start_date"])
        last = date.fromisoformat(request.url.params["end_date"])
        asked.append((first, last))
        return httpx.Response(200, json=_answer(first, last, gap))

    return httpx.Client(transport=httpx.MockTransport(handler))


TODAY = date(2026, 12, 20)
START, END = date(2023, 3, 10), TODAY


def test_a_year_is_final_once_era5s_final_release_has_reached_its_december() -> None:
    # ERA5T is replaced by the final release two to three months later (Copernicus): last year from April on
    assert final_year(2024, date(2026, 1, 5))
    assert not final_year(2025, date(2026, 3, 31))
    assert final_year(2025, date(2026, 4, 1))
    assert not final_year(2026, date(2026, 12, 20))


def test_kept_years_give_the_same_hours_as_asking_for_everything() -> None:
    fresh: list[tuple[date, date]] = []
    with _archive(fresh) as client:
        everything = weather.fetch_weather(client, LON, LAT, START, END)
        first = weather_with_kept(client, LON, LAT, START, END, lambda year: None, TODAY)
    assert first.hours == everything
    # the final years are asked whole and kept; this year is asked only as far as it goes, and not kept
    assert sorted(first.keep) == [2023, 2024, 2025]
    assert first.asked == 4

    kept = {year: json.loads(json.dumps(doc)) for year, doc in first.keep.items()}
    again: list[tuple[date, date]] = []
    with _archive(again) as client:
        second = weather_with_kept(client, LON, LAT, START, END, kept.get, TODAY)
    assert second.hours == everything
    assert again == [(date(2026, 1, 1), TODAY)]
    assert second.asked == 1 and second.keep == {}


def test_a_kept_year_for_another_point_or_model_is_asked_again() -> None:
    with _archive([]) as client:
        kept = weather_with_kept(client, LON, LAT, START, END, lambda year: None, TODAY).keep
    moved = {year: {**doc, "point": [LON + 0.1, LAT]} for year, doc in kept.items()}
    other_model = {year: {**doc, "model": "era5_land"} for year, doc in kept.items()}
    for changed in (moved, other_model):
        asked: list[tuple[date, date]] = []
        with _archive(asked) as client:
            weather_with_kept(client, LON, LAT, START, END, changed.get, TODAY)
        assert len(asked) == 4


def test_a_kept_year_that_does_not_read_is_asked_again() -> None:
    broken: dict[int, Mapping[str, Any]] = {2024: {"version": 1, "answer": {"hourly": {}}}}
    asked: list[tuple[date, date]] = []
    with _archive(asked) as client:
        read = weather_with_kept(client, LON, LAT, date(2024, 1, 1), TODAY, broken.get, TODAY)
    assert (date(2024, 1, 1), date(2024, 12, 31)) in asked
    assert 2024 in read.keep


def test_a_year_with_an_hour_missing_is_not_kept() -> None:
    with _archive([], gap=datetime(2024, 6, 1, 12, tzinfo=UTC)) as client:
        read = weather_with_kept(client, LON, LAT, date(2024, 1, 1), TODAY, lambda year: None, TODAY)
    assert 2024 not in read.keep and 2025 in read.keep


def test_last_year_is_not_kept_before_april() -> None:
    january = date(2026, 1, 20)
    with _archive([]) as client:
        read = weather_with_kept(client, LON, LAT, date(2024, 1, 1), january, lambda year: None, january)
    assert sorted(read.keep) == [2024]


def test_a_kept_document_names_its_point_model_and_year() -> None:
    doc = kept_document(_answer(date(2024, 1, 1), date(2024, 12, 31)), LON, LAT, 2024)
    assert (doc["point"], doc["model"], doc["year"]) == ([LON, LAT], weather.MODEL, 2024)
    assert doc["variables"] == list(weather.VARIABLES)


def test_kept_years_are_read_from_the_public_bucket_and_a_missing_one_is_none(
    caplog: pytest.LogCaptureFixture,
) -> None:
    doc = kept_document(_answer(date(2024, 1, 1), date(2024, 12, 31)), LON, LAT, 2024)

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/air/weather/beograd/2024.json":
            return httpx.Response(200, json=doc)
        if request.url.path == "/air/weather/beograd/2023.json":
            return httpx.Response(503)
        return httpx.Response(404)

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        get = kept_from_url(client, "https://data.example/", "beograd")
        assert get(2024) == doc
        assert get(2022) is None
        # a bucket that does not answer costs a fresh download, not the run; and it is logged
        assert get(2023) is None
    assert "503" in caplog.text
