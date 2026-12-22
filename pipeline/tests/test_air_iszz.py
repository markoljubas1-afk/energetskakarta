"""Croatia's hourly air measurements from the national portal's own service, iszz.azo.hr (tasks/todo.md,
„Zrak, korak B”): the second source of ``air/now.json``, for the pollutants EEA's up-to-date flow lacks.

Fixture: the service's real answer for ZAGREB-3, PM2.5, 21 December 2026 (17 hours).
"""

from __future__ import annotations

import json
import time
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap.air import iszz
from energymap.air.eea import Aggregation, AirDataError
from energymap.air.series import CITIES, NOW_CITIES

ZAGREB = next(city for city in CITIES if city.id == "zagreb")
LJUBLJANA = next(city for city in CITIES if city.id == "ljubljana")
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
        assert iszz.fill(client, LJUBLJANA, have=set(), now=datetime(2026, 12, 21, tzinfo=UTC), pause=0) == []


def test_every_croatian_city_of_the_map_has_a_station_and_no_other_city_does() -> None:
    # the stations the portal's own form lists (rs/podatak/frm/gg, read on 22 December 2026); each was asked
    # for the three pollutants that day and answered with hours up to two before
    assert {city.id for city in NOW_CITIES if city.country == "HR"} == set(iszz.STATIONS)
    assert {key: (station.id, station.name) for key, station in iszz.STATIONS.items()} == {
        "zagreb": (157, "ZAGREB-3"),
        "slavonski-brod": (165, "SLAVONSKI BROD-1"),
        "split": (305, "SPLIT-3"),
        "rijeka": (159, "RIJEKA-2"),
        "osijek": (299, "OSIJEK-2"),
        "kutina": (161, "KUTINA-1"),
        "koprivnica": (295, "KOPRIVNICA-2"),
        "zadar": (323, "Luka Zadar 1"),
        "velika-gorica": (310, "VELIKA GORICA"),
        "pula": (286, "PULA FIŽELA"),
        "karlovac": (278, "KARLOVAC-1"),
        "varazdin": (277, "VARAŽDIN-1"),
    }


def test_a_station_is_asked_only_for_the_pollutants_it_measures(answer: list[dict[str, Any]]) -> None:
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.params["polutant"])
        return httpx.Response(200, json=answer)

    now = datetime(2026, 12, 21, 16, 30, tzinfo=UTC)
    by_id = {city.id: city for city in NOW_CITIES}
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        # asked on 22 December 2026: these four answer for NO2 alone, KOPRIVNICA-2 for the particles alone
        for town in ("velika-gorica", "pula", "karlovac", "varazdin"):
            iszz.fill(client, by_id[town], have=set(), now=now, pause=0)
        assert asked == ["1"] * 4
        asked.clear()
        iszz.fill(client, by_id["koprivnica"], have=set(), now=now, pause=0)
        assert asked == ["5", "28"]
        asked.clear()
        iszz.fill(client, by_id["zadar"], have=set(), now=now, pause=0)
        assert asked == ["1", "5", "28"]


def test_the_dates_asked_for_cover_the_window() -> None:
    assert iszz.date_range(datetime(2026, 1, 3, 0, 40, tzinfo=UTC)) == (date(2025, 12, 27), date(2026, 1, 3))
    assert iszz.WINDOW.days == 7


def test_every_request_waits_its_turn_the_first_of_a_city_too(
    answer: list[dict[str, Any]], monkeypatch: pytest.MonkeyPatch
) -> None:
    # found on 22 December 2026: with a pause only between one city's pollutants, the next city's first
    # request came 0.4-0.7 s after the last and was refused with 429 (Slavonski Brod, Osijek, Kutina)
    slept: list[float] = []
    monkeypatch.setattr(time, "sleep", slept.append)
    with httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(200, json=answer))) as c:
        iszz.fill(c, ZAGREB, have=set(), now=datetime(2026, 12, 21, 16, 30, tzinfo=UTC))
    assert slept == [iszz.PAUSE_SECONDS] * 3 and iszz.PAUSE_SECONDS >= 2


def test_a_refusal_for_too_many_requests_is_tried_once_more_after_the_wait_it_names(
    answer: list[dict[str, Any]], monkeypatch: pytest.MonkeyPatch
) -> None:
    slept: list[float] = []
    monkeypatch.setattr(time, "sleep", slept.append)
    now = datetime(2026, 12, 21, 16, 30, tzinfo=UTC)
    answers = [httpx.Response(429, headers={"Retry-After": "7"}), httpx.Response(200, json=answer)]
    with httpx.Client(transport=httpx.MockTransport(lambda request: answers.pop(0))) as client:
        found = iszz.fill(client, ZAGREB, have={"pm10", "no2"}, now=now, pause=0)
    assert len(found) == 17 and slept == [7.0] and answers == []

    # no wait named, or one out of proportion: the module's own; and a second refusal is the city's failure
    slept.clear()
    answers = [httpx.Response(429, headers={"Retry-After": "86400"}), httpx.Response(429)]
    with (
        httpx.Client(transport=httpx.MockTransport(lambda request: answers.pop(0))) as client,
        pytest.raises(httpx.HTTPStatusError, match="429"),
    ):
        iszz.fill(client, ZAGREB, have={"pm10", "no2"}, now=now, pause=0)
    assert slept == [iszz.RETRY_SECONDS] and answers == []
