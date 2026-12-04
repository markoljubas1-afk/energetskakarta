"""The monthly exchange by border (R-2b) against a mocked platform: months, merging, failures, validation."""

from __future__ import annotations

import json
import logging
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest

from energymap import publish
from energymap.entsoe import exchange_months as em
from energymap.entsoe.client import EntsoeError, NoData
from energymap.entsoe.exchange import Month, month_bounds
from energymap.entsoe.parse import Interval, Series

NOW = datetime(2026, 12, 4, 8, tzinfo=UTC)
HR, SI, HU = em.CODES["HR"], em.CODES["SI"], em.CODES["HU"]
BORDERS = (("SI", "HR"), ("HU", "HR"))


class Platform:
    """Steady flows: SI→HR 100 MW, HR→SI 10 MW, HU→HR 50 MW, HR→HU none; ``gap`` halves a month."""

    def __init__(
        self, *, first: str = "2015-01", failing: frozenset[str] = frozenset(), gap: str = ""
    ) -> None:
        self.first = first
        self.failing = failing
        self.gap = gap
        self.asked: list[tuple[str, str, datetime, datetime]] = []

    def flows(self, sender: str, receiver: str, start: datetime, end: datetime) -> list[Series]:
        self.asked.append((sender, receiver, start, end))
        if sender in self.failing or receiver in self.failing:
            raise EntsoeError("HTTP 503")
        mw = {(SI, HR): 100.0, (HR, SI): 10.0, (HU, HR): 50.0}.get((sender, receiver))
        if mw is None:
            raise NoData("no flows")
        begin = max(start, month_bounds(self.first)[0])
        stop = min(end, NOW)
        intervals = []
        cursor = begin
        while cursor < stop:
            gap_start, gap_end = month_bounds(self.gap) if self.gap else (stop, stop)
            if not (gap_start + (gap_end - gap_start) / 2 <= cursor < gap_end):
                intervals.append(Interval(cursor, cursor + timedelta(hours=1), mw))
            cursor += timedelta(hours=1)
        return [Series(None, False, tuple(intervals))] if intervals else []


def run(
    store: publish.ObjectStore, platform: Platform, months: list[str], now: datetime = NOW
) -> dict[str, Any]:
    return em.publish_exchange(store, platform, months, now, BORDERS)


def side(document: dict[str, Any], border: str, key: str) -> dict[str, Any]:
    found = next(each for each in document["borders"] if each["id"] == border)
    result: dict[str, Any] = found[key]
    return result


def test_months_are_asked_a_year_at_a_time_and_split_into_local_months() -> None:
    assert em.months_back(date(2026, 12, 4), 2) == ["2026-11", "2026-12"]
    assert em.months_back(date(2015, 2, 1), 5) == ["2015-01", "2015-02"]
    assert [len(run) for run in em.spans(em.months_between("2015-01", "2016-03"))] == [12, 3]
    assert em.spans(["2026-01", "2026-03"]) == [["2026-01"], ["2026-03"]]
    store = publish.MemoryStore()
    platform = Platform(first="2025-11")
    document = run(store, platform, em.months_between("2025-11", "2026-12"))
    # two runs of months per border and direction: 12 and 2
    assert len(platform.asked) == 2 * 2 * 2
    months = document["months"]
    assert months[0] == "2015-01" and months[-1] == "2026-12"
    forward = side(document, "SI-HR", "forward")
    at = months.index("2026-11")
    # 100 MW for the 720 hours of November
    assert forward["gwh"][at] == 72.0 and forward["coverage"][at] == 1.0
    # nothing before the border's first answer, and the month in progress only as far as it has gone
    assert forward["gwh"][0] is None and forward["coverage"][0] == 0.0
    assert 0 < forward["coverage"][-1] < 0.2
    # HR→HU has no flow at all: every month empty, the border still listed
    assert set(side(document, "HU-HR", "backward")["gwh"]) == {None}
    published = json.loads(store.get_bytes(em.KEY) or b"")
    assert published["sourceUrl"] == em.SOURCE_URL and published["unit"] == "GWh"
    # every border is listed, in one order; one not fetched yet has no figures
    assert [border["id"] for border in published["borders"]] == [f"{a}-{b}" for a, b in em.BORDERS]
    assert set(side(published, "AT-DE", "forward")["gwh"]) == {None}


def test_a_daily_run_keeps_the_history_and_a_failed_border_keeps_its_months(
    caplog: pytest.LogCaptureFixture,
) -> None:
    store = publish.MemoryStore()
    run(store, Platform(first="2025-11"), em.months_between("2025-11", "2026-12"))
    before = side(json.loads(store.get_bytes(em.KEY) or b""), "HU-HR", "forward")
    # the next day Hungary does not answer, and Slovenia's November comes back with half its hours
    with caplog.at_level(logging.WARNING):
        document = run(
            store,
            Platform(first="2025-11", failing=frozenset({HU}), gap="2026-11"),
            ["2026-11", "2026-12"],
            NOW + timedelta(days=1),
        )
    assert side(document, "HU-HR", "forward") == before
    months = document["months"]
    at = months.index("2026-11")
    assert side(document, "SI-HR", "forward")["gwh"][at] == 72.0
    assert side(document, "SI-HR", "forward")["gwh"][months.index("2025-12")] is not None
    assert any("border not fetched" in record.message for record in caplog.records)
    assert any("less of the month than published" in record.message for record in caplog.records)


def test_nothing_is_published_when_nothing_could_be_fetched_or_the_data_is_old() -> None:
    store = publish.MemoryStore()
    run(store, Platform(first="2025-11"), em.months_between("2025-11", "2026-12"))
    good = store.get_bytes(em.KEY)
    with pytest.raises(em.ExchangeDataError, match="no border could be fetched"):
        run(store, Platform(failing=frozenset({HR})), ["2026-12"])
    with pytest.raises(em.ExchangeDataError, match="too old"):
        run(publish.MemoryStore(), Platform(first="2025-11"), ["2026-01"], NOW + timedelta(days=400))
    assert store.get_bytes(em.KEY) == good


def test_validation_refuses_impossible_figures_and_gaps() -> None:
    document = em.merge(None, {"SI-HR": {"forward": {"2026-11": Month(72.0, 1.0)}, "backward": {}}}, NOW)
    em.validate(document, NOW)
    broken = json.loads(json.dumps(document))
    broken["borders"][0]["forward"]["gwh"][-1] = -1.0
    with pytest.raises(em.ExchangeDataError, match="impossible"):
        em.validate(broken, NOW)
    broken = json.loads(json.dumps(document))
    del broken["months"][3]
    with pytest.raises(em.ExchangeDataError, match="gap"):
        em.validate(broken, NOW)
    # a month with overlapping series is dropped, not published
    doubled = em.merge(None, {"SI-HR": {"forward": {"2026-11": Month(144.0, 2.0)}, "backward": {}}}, NOW)
    assert set(doubled["borders"][0]["forward"]["gwh"]) == {None}


def test_one_code_per_country_and_the_silent_border_left_out() -> None:
    assert em.CODES["IT"] == "10YIT-GRTN-----B" and em.CODES["DE"] == "10Y1001A1001A83F"
    assert ("RS", "AL") not in em.BORDERS and ("AT", "DE") in em.BORDERS
    assert all(a in em.CODES and b in em.CODES for a, b in em.BORDERS)
