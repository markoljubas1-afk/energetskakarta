"""Z4c (tasks/todo.md): Croatian cities found by their stations' sampling points, whose file names carry no
station code."""

from __future__ import annotations

import json
import math
from typing import Any

import httpx
import pytest

from energymap.air import eea
from energymap.air.eea import AirDataError
from energymap.air.series import CITIES, POINTS_SOURCE, City, Station, city_sources

E1A = "https://eeadmz1batchservice02.blob.core.windows.net/airquality-p-e1a/HR"


def _km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    """Great-circle distance on a sphere of the Earth's mean radius."""
    p1, p2, dl = math.radians(lat1), math.radians(lat2), math.radians(lon2 - lon1)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(a))


def _city(city_id: str) -> City:
    return next(city for city in CITIES if city.id == city_id)


def test_the_four_croatian_cities_follow_the_first_three() -> None:
    ids = [city.id for city in CITIES]
    assert ids[:7] == ["zagreb", "slavonski-brod", "split", "rijeka", "osijek", "kutina", "koprivnica"]


@pytest.mark.parametrize(
    ("city_id", "code", "point", "area"),
    [
        ("rijeka", "HR0031A", "HR_DOC_TYPE_D_SPO_941", "suburban"),
        ("osijek", "HR0039A", "HR_DOC_TYPE_D_SPO_1028", "suburban"),
        ("kutina", "HR0035A", "HR_DOC_TYPE_D_SPO_1011", "urban"),
        ("koprivnica", "HR0037A", "HR_DOC_TYPE_D_SPO_1015", "suburban"),
    ],
)
def test_each_croatian_city_has_its_one_pm25_station_and_point(
    city_id: str, code: str, point: str, area: str
) -> None:
    city = _city(city_id)
    assert city.eea_city is None and city.country == "HR"
    assert [(s.code, s.points, s.area) for s in city.stations] == [(code, (point,), area)]
    station = city.stations[0]
    assert _km(city.lon, city.lat, station.lon, station.lat) <= 5


def test_a_city_lists_points_for_all_its_stations_or_for_none() -> None:
    for city in CITIES:
        with_points = {bool(station.points) for station in city.stations}
        assert len(with_points) <= 1, city.id


def test_a_city_found_by_its_points_names_the_eea_station_service_too() -> None:
    rijeka, beograd, zagreb = _city("rijeka"), _city("beograd"), CITIES[0]
    assert POINTS_SOURCE in city_sources(rijeka)
    assert any("zenodo" in source["url"] for source in city_sources(rijeka))
    assert POINTS_SOURCE not in city_sources(beograd)
    assert POINTS_SOURCE not in city_sources(zagreb)


# ---------------------------------------------------------------- EEA files by sampling point

TEST_CITY = City(
    "test",
    "Test",
    None,
    "HR",
    14.433,
    45.333,
    (Station("HR0031A", 14.4835, 45.3208, "suburban", ("HR_DOC_TYPE_D_SPO_941",)),),
)


def _service(urls: list[str], asked: list[dict[str, Any]]) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(json.loads(request.content))
        return httpx.Response(200, text="﻿ParquetFileUrl\n" + "\n".join(urls) + "\n")

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_a_city_with_points_asks_for_its_country_and_keeps_exactly_its_points_files() -> None:
    asked: list[dict[str, Any]] = []
    files = [
        f"{E1A}/HR_DOC_TYPE_D_SPO_941.parquet",
        # a number that starts like the point's is another point
        f"{E1A}/HR_DOC_TYPE_D_SPO_9410.parquet",
        f"{E1A}/HR_DOC_TYPE_D_SPO_1018.parquet",
    ]
    with _service(files, asked) as client:
        urls = eea.city_file_urls(
            client, TEST_CITY, aggregation=eea.Aggregation.DAY, dataset=eea.Dataset.VERIFIED
        )
    assert urls == files[:1]
    assert asked[0]["countries"] == ["HR"] and asked[0]["cities"] == []


def test_a_city_with_points_does_not_read_station_codes_from_file_names() -> None:
    # Croatian names carry no station code: nothing fails, the city simply has no file of its own
    with _service([f"{E1A}/HR_DOC_TYPE_D_SPO_447.parquet"], []) as client:
        urls = eea.city_file_urls(
            client, TEST_CITY, aggregation=eea.Aggregation.HOUR, dataset=eea.Dataset.UP_TO_DATE
        )
    assert urls == []


def test_a_file_url_without_a_parquet_name_fails_loudly_for_a_city_with_points() -> None:
    with (
        _service([f"{E1A}/"], []) as client,
        pytest.raises(AirDataError, match="cannot read"),
    ):
        eea.city_file_urls(client, TEST_CITY, aggregation=eea.Aggregation.DAY, dataset=eea.Dataset.VERIFIED)
