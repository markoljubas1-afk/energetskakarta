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
    CURRENT_DAYS,
    EPISODE_DAYS,
    EPISODE_PAD,
    MIN_DAYS,
    RECENT_DAYS,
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
    with pytest.raises(AirDataError, match=r"no validated PM2\.5"):
        patterns_document(doc, NOW)


def _pm25_series(
    doc: dict[str, Any], point: str, kind: str, measured: Callable[[date], bool]
) -> dict[str, Any]:
    """``doc`` with one more PM2.5 series of ``kind``, measured (20 µg/m³) on the days ``measured`` says."""
    first = date.fromisoformat(doc["firstDay"])
    days = [first + timedelta(days=i) for i in range(doc["days"])]
    values = [20.0 if measured(d) else None for d in days]
    series = {
        "samplingPoint": point,
        "pollutant": "pm25",
        "kind": kind,
        "unverifiedFrom": None,
        "values": values,
    }
    return {**doc, "series": [*doc["series"], series]}


#: five winters, 2020/21 to 2024/25, with the summers between them
FIVE_WINTERS = (date(2020, 12, 1), (date(2025, 3, 1) - date(2020, 12, 1)).days)


def _only(doc: dict[str, Any], measured: Callable[[date], bool]) -> dict[str, Any]:
    """``doc`` whose own PM2.5 series is measured only on the days ``measured`` says."""
    first = date.fromisoformat(doc["firstDay"])
    pm = doc["series"][0]
    values = [v if measured(first + timedelta(days=i)) else None for i, v in enumerate(pm["values"])]
    return {**doc, "series": [{**pm, "values": values}, *doc["series"][1:]]}


def test_a_current_daily_series_comes_before_an_hourly_one_with_more_winters() -> None:
    # Wien: the daily series has the last four winters, an hourly monitor all five
    doc = _only(_daily(*FIVE_WINTERS), lambda d: d >= date(2021, 12, 1))
    doc = _pm25_series(doc, "AT/HOURLY", "hourMean", lambda _: True)
    basis = patterns_document(doc, NOW)["basis"]
    assert (basis["samplingPoint"], basis["kind"]) == (POINT, "day")


def test_an_outdated_daily_series_gives_way_to_a_current_hourly_one() -> None:
    # Rijeka: the daily series stops after 2021/22, an hourly monitor carries on from 2022/23
    doc = _only(_daily(*FIVE_WINTERS), lambda d: d < date(2022, 3, 1))
    doc = _pm25_series(doc, "HR/HOURLY", "hourMean", lambda d: d >= date(2022, 12, 1))
    patterns = patterns_document(doc, NOW)
    assert (patterns["basis"]["samplingPoint"], patterns["basis"]["kind"]) == ("HR/HOURLY", "hourMean")
    assert [w["season"] for w in patterns["winters"]] == ["2022/23", "2023/24", "2024/25"]


def test_the_last_whole_winter_one_season_back_is_still_current() -> None:
    # Maribor: the daily series misses most of 2024/25 but has every winter before it
    doc = _only(_daily(*FIVE_WINTERS), lambda d: d < date(2025, 1, 1))
    doc = _pm25_series(doc, "SI/HOURLY", "hourMean", lambda d: d >= date(2022, 12, 1))
    assert patterns_document(doc, NOW)["basis"]["samplingPoint"] == POINT


def test_more_whole_winters_beat_more_days() -> None:
    # Budapest: both are current, but one has more days (its summers) and only the last two winters whole
    doc = _only(
        _daily(*FIVE_WINTERS), lambda d: d.month not in (12, 1, 2) or d >= date(2023, 12, 1) or d.day <= 10
    )
    doc = _pm25_series(doc, "HU/WHOLE", "day", lambda d: d.month in (12, 1, 2))
    pm = [v for v in doc["series"][0]["values"] if v is not None]
    assert len(pm) > sum(v is not None for v in doc["series"][1]["values"])
    assert patterns_document(doc, NOW)["basis"]["samplingPoint"] == "HU/WHOLE"


def test_without_a_whole_winter_the_daily_series_with_the_most_days_is_taken() -> None:
    doc = _daily(date(2025, 3, 1), 200)
    doc = _pm25_series(doc, "HR/HOURLY", "hourMean", lambda _: True)
    doc = _pm25_series(doc, "HR/SHORT", "day", lambda d: d.month == 3)
    assert patterns_document(doc, NOW)["basis"]["samplingPoint"] == POINT


def test_winters_are_named_by_their_december_and_count_days_over_the_limit() -> None:
    # 1 December 2024 to 31 March 2025: winter 2024/25 is December to February (90 days), March is spring.
    # 31 of its days (all of January) at 30 µg/m³, above the 25 µg/m³ daily limit.
    doc = patterns_document(
        _daily(date(2024, 12, 1), 121, lambda d: {"pm25": 30.0} if d.month == 1 else {}), NOW
    )
    [winter] = doc["winters"]
    assert winter["season"] == "2024/25"
    assert (winter["days"], winter["daysOver"]) == (90, 31)


def test_every_winter_day_is_there_and_agrees_with_the_winters_counts() -> None:
    # 15 January 2024 to 10 December 2025, 1 February 2025 not measured, unverified from 6 December 2025
    first = date(2024, 1, 15)

    def day(d: date) -> dict[str, float | None]:
        if d == date(2025, 2, 1):
            return {"pm25": None}
        return {"pm25": 25.0 if d.day == 2 else 25.1 if d.month == 1 else 10.0, "windMean": float(d.day)}

    count = (date(2025, 12, 10) - first).days + 1
    doc = patterns_document(_daily(first, count, day, "2025-12-05T23:00:00Z"), NOW)
    rows = doc["winterDays"]
    assert [(r["season"], r["firstDay"], len(r["pm25"])) for r in rows] == [
        ("2023/24", "2023-12-01", 91),  # 2024 is a leap year
        ("2024/25", "2024-12-01", 90),
        ("2025/26", "2025-12-01", 90),
    ]
    for row, winter in zip(rows, doc["winters"], strict=True):
        measured = [value for value in row["pm25"] if value is not None]
        assert row["season"] == winter["season"]
        # exactly 25 is not over the limit
        assert (len(measured), sum(v > 25.0 for v in measured)) == (winter["days"], winter["daysOver"])
        assert len(row["temperatureMean"]) == len(row["windMean"]) == len(row["pm25"])
    # before the series, on the gap and from the unverified day on there is no value, never a zero
    assert rows[0]["pm25"][44] is None and rows[0]["pm25"][45] == 25.1
    assert rows[1]["pm25"][62] is None
    assert rows[2]["pm25"][4] == 10.0 and rows[2]["pm25"][5] is None
    # the weather goes on where the particles stop, up to the document's last day
    assert rows[2]["windMean"][9] == 10.0 and rows[2]["windMean"][10] is None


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


# --- the last twelve months (tasks/todo.md, „Zrak: zadnjih 12 mjeseci”) ------------------------------------

YEAR_FIRST = date(2024, 1, 1)
YEAR_COUNT = 800  # 2024-01-01 … 2026-03-10


def _with(daily: dict[str, Any], pollutant: str, point: str, values: list[float | None]) -> dict[str, Any]:
    daily["series"].append(
        {
            "samplingPoint": point,
            "pollutant": pollutant,
            "kind": "hourMean",
            "unverifiedFrom": None,
            "values": values,
        }
    )
    return daily


def _last_day(daily: dict[str, Any]) -> date:
    return date.fromisoformat(daily["firstDay"]) + timedelta(days=daily["days"] - 1)


def test_the_last_twelve_months_end_on_the_documents_last_day() -> None:
    daily = _daily(YEAR_FIRST, YEAR_COUNT)
    recent = patterns_document(daily, NOW)["recent"]
    last = _last_day(daily)
    assert recent["lastDay"] == last.isoformat()
    assert recent["firstDay"] == (last - timedelta(days=RECENT_DAYS - 1)).isoformat()
    for column in ("values", "temperatureMean", "boundaryLayerMax", "boundaryLayerMin", "windMean"):
        assert len(recent[column]) == RECENT_DAYS


def test_a_current_pm25_series_is_drawn_unverified_days_included() -> None:
    # unverified from the last 40 days: the winter patterns leave them out, the last twelve months keep them
    cut = YEAR_FIRST + timedelta(days=YEAR_COUNT - 40)
    daily = _daily(
        YEAR_FIRST, YEAR_COUNT, unverified_from=f"{(cut - timedelta(days=1)).isoformat()}T23:00:00Z"
    )
    recent = patterns_document(daily, NOW)["recent"]
    assert recent["pollutant"] == "pm25"
    assert recent["samplingPoint"] == POINT
    assert recent["unverifiedFrom"] == cut.isoformat()
    assert recent["values"][-1] == QUIET["pm25"]
    assert recent["measuredThrough"] == _last_day(daily).isoformat()


def test_pm10_stands_in_when_pm25_has_stopped_and_says_so() -> None:
    stop = YEAR_FIRST + timedelta(days=YEAR_COUNT - CURRENT_DAYS - 10)
    daily = _daily(YEAR_FIRST, YEAR_COUNT, lambda d: {"pm25": None} if d > stop else {})
    days = [YEAR_FIRST + timedelta(days=i) for i in range(YEAR_COUNT)]
    _with(daily, "pm10", "HR/PM10", [20.0 for _ in days])
    recent = patterns_document(daily, NOW)["recent"]
    assert recent["pollutant"] == "pm10"
    assert recent["samplingPoint"] == "HR/PM10"
    assert recent["values"][-1] == 20.0
    assert recent["unverifiedFrom"] is None


def test_without_a_current_series_the_winter_series_is_drawn_with_its_gap() -> None:
    stop = YEAR_FIRST + timedelta(days=YEAR_COUNT - 60)
    daily = _daily(YEAR_FIRST, YEAR_COUNT, lambda d: {"pm25": None} if d > stop else {})
    recent = patterns_document(daily, NOW)["recent"]
    assert recent["pollutant"] == "pm25"
    assert recent["values"][-1] is None
    assert recent["measuredThrough"] == stop.isoformat()


def test_weather_gaps_stay_gaps_and_the_last_weather_day_is_named() -> None:
    lag = _last_day(_daily(YEAR_FIRST, YEAR_COUNT)) - timedelta(days=5)
    none: dict[str, float | None] = {
        "temperatureMean": None,
        "boundaryLayerMax": None,
        "boundaryLayerMin": None,
        "windMean": None,
    }
    daily = _daily(YEAR_FIRST, YEAR_COUNT, lambda d: none if d > lag else {})
    recent = patterns_document(daily, NOW)["recent"]
    assert recent["temperatureMean"][-5:] == [None] * 5
    assert recent["windMean"][-6] == QUIET["windMean"]
    assert recent["weatherThrough"] == lag.isoformat()


def test_a_document_shorter_than_a_year_is_drawn_whole() -> None:
    daily = _daily(YEAR_FIRST, 100)
    recent = patterns_document(daily, NOW)["recent"]
    assert recent["firstDay"] == YEAR_FIRST.isoformat()
    assert len(recent["values"]) == 100
