"""Sarajevo's hourly PM2.5 from the AirNow monitor there, read through OpenAQ (tasks/todo.md, „Zrak, korak B”,
step 2): the one fresh reference monitor found for a city EEA's up-to-date flow has nothing for.

Fixture: OpenAQ's real answer for sensor 5077681, the last six hours up to 21 December 2026 17:00 UTC.
"""

from __future__ import annotations

import copy
import json
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap.air import openaq
from energymap.air.eea import Aggregation, AirDataError
from energymap.air.series import CITIES

SARAJEVO = next(city for city in CITIES if city.id == "sarajevo")
ZAGREB = next(city for city in CITIES if city.id == "zagreb")
SENSOR = openaq.SENSORS["sarajevo"]
NOW = datetime(2026, 12, 21, 17, 30, tzinfo=UTC)


@pytest.fixture
def answer(fixtures: Path) -> dict[str, Any]:
    doc: dict[str, Any] = json.loads(
        (fixtures / "air" / "openaq_sarajevo_hours.json").read_text(encoding="utf-8")
    )
    return doc


def test_an_hour_is_read_with_its_own_start_and_end(answer: dict[str, Any]) -> None:
    measurements = openaq.read_hours(answer, SENSOR)
    assert [m.value for m in measurements] == [11.0, 13.0, 13.0, 16.0, 13.0, 10.0]
    last = measurements[-1]
    assert (last.start, last.end) == (
        datetime(2026, 12, 21, 16, tzinfo=UTC),
        datetime(2026, 12, 21, 17, tzinfo=UTC),
    )
    assert last.pollutant == "pm25" and last.aggregation is Aggregation.HOUR and not last.verified
    assert last.sampling_point == "openaq:Sarajevo (AirNow)"
    assert openaq.station_of(last.sampling_point) == "Sarajevo (AirNow)"
    assert openaq.station_of("iszz:ZAGREB-3") is None


def test_a_flagged_or_impossible_hour_is_a_gap_and_a_changed_answer_is_refused(
    answer: dict[str, Any],
) -> None:
    flagged = copy.deepcopy(answer)
    flagged["results"][0]["flagInfo"]["hasFlags"] = True
    # AirNow writes a missing value as a large negative number: never a measurement
    flagged["results"][1]["value"] = -999.0
    # and an hour it did not report at all has no value
    flagged["results"][2]["value"] = None
    assert [m.value for m in openaq.read_hours(flagged, SENSOR)] == [16.0, 13.0, 10.0]

    changes: list[tuple[Callable[[dict[str, Any]], object], str]] = [
        (lambda doc: doc["results"][0]["parameter"].update(name="pm10"), "pm10"),
        (lambda doc: doc["results"][0]["parameter"].update(units="ppm"), "ppm"),
        (lambda doc: doc["results"][0]["period"]["datetimeTo"].update(utc="2026-12-21T13:30:00Z"), "hour"),
        (lambda doc: doc.pop("results"), "results"),
    ]
    for change, said in changes:
        broken = copy.deepcopy(answer)
        change(broken)
        with pytest.raises(AirDataError, match=said):
            openaq.read_hours(broken, SENSOR)
    assert openaq.read_hours({"results": []}, SENSOR) == []


def test_the_city_is_asked_for_only_when_it_lacks_the_pollutant_and_a_key_is_there(
    answer: dict[str, Any],
) -> None:
    asked: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request)
        return httpx.Response(200, json=answer)

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        found = openaq.fill(client, SARAJEVO, have=set(), now=NOW, key="k")
        assert len(found) == 6
        [request] = asked
        assert request.url.path == "/v3/sensors/5077681/hours"
        assert request.headers["X-API-Key"] == "k"
        assert request.url.params["datetime_from"] == "2026-12-14T17:00:00Z"
        assert request.url.params["limit"] == "200"
        # EEA already gives the city PM2.5, or the city has no monitor here: nothing is asked
        assert openaq.fill(client, SARAJEVO, have={"pm25"}, now=NOW, key="k") == []
        assert openaq.fill(client, ZAGREB, have=set(), now=NOW, key="k") == []
        assert len(asked) == 1


def test_without_a_key_nothing_is_asked_and_the_caller_is_told() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"unexpected request {request.url}")

    with (
        httpx.Client(transport=httpx.MockTransport(handler)) as client,
        pytest.raises(openaq.NoKeyError),
    ):
        openaq.fill(client, SARAJEVO, have=set(), now=NOW, key=None)
