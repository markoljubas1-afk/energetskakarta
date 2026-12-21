"""Croatia's hourly air measurements from the national portal's own service, iszz.azo.hr (tasks/todo.md,
„Zrak, korak B”): the second source of ``air/now.json``, for the pollutants EEA's up-to-date flow lacks.

Fixture: the service's real answer for ZAGREB-3, PM2.5, 21 December 2026 (17 hours).
"""

from __future__ import annotations

import json
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap.air import iszz
from energymap.air.eea import Aggregation, AirDataError
from energymap.air.series import CITIES

ZAGREB = next(city for city in CITIES if city.id == "zagreb")
SPLIT = next(city for city in CITIES if city.id == "split")
STATION = iszz.STATIONS["zagreb"]


@pytest.fixture
def answer(fixtures: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = json.loads(
        (fixtures / "air" / "iszz_zagreb3_pm25.json").read_text(encoding="utf-8")
    )
    return rows


def test_a_value_is_the_mean_of_the_hour_that_ends_at_its_time(answer: list[dict[str, Any]]) -> None:
    # checked on 21 December 2026 against EEA's own file of the same station: equal values one hour apart
    measurements = iszz.read_rows(answer, STATION, "pm25")
    assert len(measurements) == 17
    first = measurements[0]
    assert (first.start, first.end) == (
        datetime(2026, 12, 20, 23, tzinfo=UTC),
        datetime(2026, 12, 21, 0, tzinfo=UTC),
    )
    assert first.value == 5.4 and first.pollutant == "pm25"
    assert first.aggregation is Aggregation.HOUR
    # real-time values are not the laboratories' official ones, the portal says: never counted as verified
    assert not any(m.verified for m in measurements)
    # the station is named, and never mistaken for one of EEA's sampling points
    assert first.sampling_point == "iszz:ZAGREB-3" == iszz.sampling_point(STATION)
    assert iszz.station_of("iszz:ZAGREB-3") == "ZAGREB-3"
    assert iszz.station_of("HR/HR_DOC_TYPE_D_SPO_402") is None


def test_an_answer_that_is_not_what_the_service_documents_is_refused(answer: list[dict[str, Any]]) -> None:
    with pytest.raises(AirDataError, match="unit"):
        iszz.read_rows([{**answer[0], "mjernaJedinica": "mg/m3"}], STATION, "pm25")
    with pytest.raises(AirDataError, match="hour"):
        iszz.read_rows([{**answer[0], "vrijeme": answer[0]["vrijeme"] + 60_000}], STATION, "pm25")
    with pytest.raises(AirDataError):
        iszz.read_rows({"error": "x"}, STATION, "pm25")
    with pytest.raises(AirDataError):
        iszz.read_rows([{"vrijednost": "n/a", "mjernaJedinica": "µg/m3", "vrijeme": 1}], STATION, "pm25")
    # nothing measured is an empty list, not an error
    assert iszz.read_rows([], STATION, "pm25") == []


def test_only_the_pollutants_the_city_lacks_are_asked_for_and_each_once(answer: list[dict[str, Any]]) -> None:
    asked: list[dict[str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(dict(request.url.params))
        return httpx.Response(200, json=answer)

    now = datetime(2026, 12, 21, 16, 30, tzinfo=UTC)
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        # EEA already gives Zagreb PM10 and NO2: the service is asked for PM2.5 alone
        measurements = iszz.fill(client, ZAGREB, have={"pm10", "no2"}, now=now, pause=0)
    assert [(q["postaja"], q["polutant"], q["tipPodatka"]) for q in asked] == [("157", "28", "0")]
    # the window's seven days, in the service's own date form
    assert (asked[0]["vrijemeOd"], asked[0]["vrijemeDo"]) == ("14.12.2026", "21.12.2026")
    assert len(measurements) == 17 and {m.pollutant for m in measurements} == {"pm25"}


def test_a_city_the_service_has_no_station_for_is_not_asked_about() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"unexpected request {request.url}")

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        assert iszz.fill(client, SPLIT, have=set(), now=datetime(2026, 12, 21, tzinfo=UTC), pause=0) == []
    assert "split" not in iszz.STATIONS


def test_the_dates_asked_for_cover_the_window() -> None:
    assert iszz.date_range(datetime(2026, 1, 3, 0, 40, tzinfo=UTC)) == (date(2025, 12, 27), date(2026, 1, 3))
    assert iszz.WINDOW.days == 7
