"""Winter patterns from a daily document (energymap/air/patterns.py; tasks/todo.md, Faza Z, Z3), on synthetic
days whose groups and statistics can be worked out by hand."""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest

from energymap.air.eea import AirDataError
from energymap.air.patterns import (
    BOUNDARY_LAYER_EDGES,
    EPISODE_DAYS,
    EPISODE_PAD,
    MIN_DAYS,
    TEMPERATURE_EDGES,
    band,
    patterns_document,
    summary,
)

NOW = datetime(2026, 12, 18, 12, tzinfo=UTC)
POINT = "HR/HR_DOC_TYPE_D_SPO_676"

#: what a day looks like unless a test says otherwise: a mild, well-mixed, breezy winter day
QUIET = {
    "pm25": 10.0,
    "temperatureMean": 7.0,
    "boundaryLayerMax": 900.0,
    "boundaryLayerMin": 50.0,
    "windMean": 5.0,
}


def _daily(
    first: date,
    count: int,
    day: Callable[[date], dict[str, float | None]] = lambda _: {},
    unverified_from: str | None = None,
    no2: Callable[[date], float | None] | None = None,
) -> dict[str, Any]:
    """A daily document of ``count`` days from ``first``; ``day`` overrides QUIET for a given day."""
    days = [first + timedelta(days=i) for i in range(count)]
    rows = [{**QUIET, **day(d)} for d in days]
    series: list[dict[str, Any]] = [
        {
            "samplingPoint": POINT,
            "pollutant": "pm25",
            "kind": "day",
            "unverifiedFrom": unverified_from,
            "values": [r["pm25"] for r in rows],
        }
    ]
    if no2 is not None:
        series.append(
            {
                "samplingPoint": "HR/HR_DOC_TYPE_D_SPO_402",
                "pollutant": "no2",
                "kind": "hourMean",
                "unverifiedFrom": None,
                "values": [no2(d) for d in days],
            }
        )
    weather = (
        "temperatureMean",
        "humidityMean",
        "pressureMean",
        "windMean",
        "boundaryLayerMin",
        "boundaryLayerMax",
    )
    return {
        "version": 2,
        "generatedAt": NOW.isoformat(),
        "city": {"id": "zagreb", "name": "Zagreb", "country": "HR", "weatherPoint": [15.98, 45.81]},
        "unit": "µg/m³",
        "firstDay": first.isoformat(),
        "days": count,
        "series": series,
        "weather": {column: [r.get(column, 0.0) for r in rows] for column in weather},
        "sources": [{"name": "EEA"}],
    }


def test_bands_start_at_their_edge() -> None:
    assert [band(v, TEMPERATURE_EDGES) for v in (-0.1, 0.0, 4.9, 5.0)] == [0, 1, 1, 2]
    assert [band(v, BOUNDARY_LAYER_EDGES) for v in (399.0, 400.0, 799.9, 800.0)] == [0, 1, 1, 2]


def test_a_group_needs_enough_days_and_uses_the_inclusive_percentile() -> None:
    values = [float(v) for v in range(1, 31)]  # 1 … 30
    # inclusive 90th percentile: position 0.9 * 29 = 26.1 between the 27th (27) and 28th (28) value
    assert summary(values) == {"days": 30, "median": 15.5, "p90": 27.1}
    assert summary(values[: MIN_DAYS - 1]) == {"days": MIN_DAYS - 1}
    assert summary([]) == {"days": 0}


def test_winter_days_are_sorted_by_temperature_and_the_days_highest_boundary_layer() -> None:
    # 1 December 2024 to 28 February 2025: 90 winter days. The first 40 cold and still (-2 °C, the layer
    # never above 300 m) at 60 µg/m³; the rest QUIET.
    first = date(2024, 12, 1)

    def day(d: date) -> dict[str, float | None]:
        if (d - first).days < 40:
            return {"pm25": 60.0, "temperatureMean": -2.0, "boundaryLayerMax": 300.0}
        return {}

    doc = patterns_document(_daily(first, 90, day), NOW)
    regimes = doc["regimes"]
    assert regimes[0][0] == {"days": 40, "median": 60.0, "p90": 60.0}
    assert regimes[2][2] == {"days": 50, "median": 10.0, "p90": 10.0}
    assert sum(cell["days"] for row in regimes for cell in row) == 90
    assert doc["basis"]["thresholds"]["boundaryLayerMax"] == [400.0, 800.0]


def test_summer_days_stay_out_of_the_regimes_but_count_in_their_month() -> None:
    # 1 June to 31 August 2025: no winter at all
    doc = patterns_document(_daily(date(2025, 6, 1), 92), NOW)
    assert all(cell == {"days": 0} for row in doc["regimes"] for cell in row)
    assert doc["months"][6] == {"days": 31, "median": 10.0, "p90": 10.0}  # July
    assert doc["months"][0] == {"days": 0}
    assert doc["episode"] is None
    assert doc["winters"] == []


def test_a_day_without_its_boundary_layer_is_left_out_of_the_regimes_only() -> None:
    # ERA5 lacks the boundary layer for January-June 2024: such a day still counts for its month and winter
    first = date(2023, 12, 1)
    doc = patterns_document(
        _daily(first, 91, lambda d: {"boundaryLayerMax": None} if d.month == 1 else {}), NOW
    )
    assert sum(cell["days"] for row in doc["regimes"] for cell in row) == 91 - 31
    assert doc["months"][0]["days"] == 31
    assert doc["winters"][0]["days"] == 91


def test_only_validated_days_count() -> None:
    # the first unverified value starts on 31 December 2025 at 23:00 UTC: EEA day 1 January 2026
    doc = patterns_document(_daily(date(2025, 12, 1), 62, unverified_from="2025-12-31T23:00:00Z"), NOW)
    assert doc["basis"]["validatedThrough"] == "2025-12-31"
    assert doc["months"][11]["days"] == 31 and doc["months"][0] == {"days": 0}


def test_no_validated_pm25_fails_loudly() -> None:
    doc = _daily(date(2025, 12, 1), 10, unverified_from="2025-11-30T23:00:00Z")
    with pytest.raises(AirDataError, match=r"no validated daily PM2\.5"):
        patterns_document(doc, NOW)


def test_winters_are_named_by_their_december_and_count_days_over_the_limit() -> None:
    # 1 December 2024 to 31 March 2025: winter 2024/25 is December to February (90 days), March is spring.
    # 31 of its days (all of January) at 30 µg/m³, above the 25 µg/m³ daily limit.
    doc = patterns_document(
        _daily(date(2024, 12, 1), 121, lambda d: {"pm25": 30.0} if d.month == 1 else {}), NOW
    )
    [winter] = doc["winters"]
    assert winter["season"] == "2024/25"
    assert (winter["days"], winter["daysOver"]) == (90, 31)


def test_weekdays_and_weekends_are_split_by_the_local_day() -> None:
    # 2 December 2024 is a Monday; 10 weeks of winter. Weekends at 40, weekdays at 20; NO2 the other way
    # round.
    first = date(2024, 12, 2)
    weekend = {5, 6}
    doc = patterns_document(
        _daily(
            first,
            70,
            lambda d: {"pm25": 40.0 if d.weekday() in weekend else 20.0},
            no2=lambda d: 15.0 if d.weekday() in weekend else 35.0,
        ),
        NOW,
    )
    pm = doc["weekdays"]["pm25Winter"]
    assert pm["weekday"] == {"days": 50, "median": 20.0, "p90": 20.0}
    assert pm["weekend"] == {"days": 20}  # fewer than MIN_DAYS weekend days
    [no2] = doc["weekdays"]["no2"]
    assert no2["samplingPoint"].endswith("SPO_402")
    assert no2["weekday"]["median"] == 35.0


def test_the_episode_is_the_worst_winter_week_with_a_week_either_side() -> None:
    first = date(2024, 12, 1)
    peak = date(2025, 1, 10)
    worst = {peak + timedelta(days=i) for i in range(EPISODE_DAYS)}
    # one missing day inside the week still counts (6 of 7 measured)
    doc = patterns_document(
        _daily(
            first,
            90,
            lambda d: (
                {"pm25": None} if d == peak + timedelta(days=3) else ({"pm25": 80.0} if d in worst else {})
            ),
        ),
        NOW,
    )
    episode = doc["episode"]
    assert episode["peakFirstDay"] == "2025-01-10"
    assert episode["peakMean"] == 80.0
    assert episode["firstDay"] == (peak - timedelta(days=EPISODE_PAD)).isoformat()
    length = EPISODE_DAYS + 2 * EPISODE_PAD
    assert all(len(episode[k]) == length for k in ("pm25", "temperatureMean", "boundaryLayerMax", "windMean"))
    assert episode["pm25"][EPISODE_PAD + 3] is None


def test_on_a_tie_the_earlier_week_is_the_episode() -> None:
    first = date(2024, 12, 1)
    doc = patterns_document(_daily(first, 90), NOW)  # every day the same
    assert doc["episode"]["peakFirstDay"] == "2024-12-01"
    # the days before the record are blanks, not borrowed values
    assert doc["episode"]["pm25"][:EPISODE_PAD] == [None] * EPISODE_PAD
