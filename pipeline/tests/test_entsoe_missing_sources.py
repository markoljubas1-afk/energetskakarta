"""Days published without some of their sources (entsoe/missing_sources.py), modelled on real ones."""

from __future__ import annotations

import json
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest

from energymap import publish
from energymap.entsoe import fetch as ef
from energymap.entsoe import release as er
from energymap.entsoe.energy import DailyEnergy
from energymap.entsoe.missing_sources import missing_sources, withhold
from energymap.entsoe.store import EnergyDataError, YearFile, periods
from energymap.schema import Technology
from energymap.validate import BuildValidationError

SERBIA = {"lignite": 62_000.0, "hydro": 12_000.0, "wind": 3_000.0, "biomass": 1_200.0}
Days = dict[date, dict[str, float]]


def run(first: date, n: int, usual: dict[str, float], other: Days | None = None) -> Days:
    """``n`` days from ``first``, each as usual except those in ``other`` (the whole day's sources)."""
    days = [first + timedelta(days=i) for i in range(n)]
    return {day: (other or {}).get(day, usual) for day in days}


def years(country: str, days: Days, coverage: dict[date, float] | None = None) -> list[YearFile]:
    energy = DailyEnergy(
        generation={d: {Technology(t): v for t, v in values.items()} for d, values in days.items()},
        generation_coverage={d: (coverage or {}).get(d, 1.0) for d in days},
        load=dict.fromkeys(days, 90_000.0),
        load_coverage=dict.fromkeys(days, 1.0),
    )
    files = [YearFile(year) for year in sorted({d.year for d in days})]
    for f in files:
        f.merge(country, energy, ["area"])
    return files


BAD = date(2026, 8, 3)
ZEROS = {"lignite": 0.0, "hydro": 480.0, "wind": 2_600.0, "biomass": 1_200.0}


def test_main_sources_that_drop_together_are_missing() -> None:
    """Serbia, 2026-08-03: every hour reported, most of them zero."""
    found = missing_sources(years("RS", run(date(2026, 7, 20), 30, SERBIA, {BAD: ZEROS})))
    assert found == {"RS": {BAD: "far below the days around: hydro, lignite"}}


def test_one_source_that_drops_is_an_outage() -> None:
    lignite_off = {**SERBIA, "lignite": 0.0}
    assert missing_sources(years("RS", run(date(2026, 7, 20), 30, SERBIA, {BAD: lignite_off}))) == {}


def test_a_plant_that_already_stood_still_is_no_gap() -> None:
    """Montenegro, 2017-12-02 and -03: the lignite plant off since the 30th, the hydro for the weekend."""
    usual = {"coal": 4_800.0, "hydro": 2_300.0}
    off = {"coal": 0.0, "hydro": 1_800.0}
    still = {"coal": 0.0, "hydro": 0.0}
    days = run(
        date(2017, 11, 20),
        25,
        usual,
        {date(2017, 12, 1): off, date(2017, 12, 2): still, date(2017, 12, 3): still},
    )
    assert missing_sources(years("ME", days)) == {}


def test_a_calm_dark_day_is_weather() -> None:
    usual = {"wind": 9_000.0, "solar": 6_000.0, "hydro": 14_000.0}
    calm = {"wind": 100.0, "solar": 50.0, "hydro": 9_000.0}
    assert missing_sources(years("HR", run(date(2026, 3, 1), 20, usual, {date(2026, 3, 10): calm}))) == {}


def test_a_source_without_a_value_is_missing_however_many_days_in_a_row() -> None:
    """Italy's gas of October 2016 (5 days) and Montenegro's lignite and hydro of November 2023 (19)."""
    italy = {"gas": 200_000.0, "hydro": 80_000.0, "other": 270_000.0}
    gap = {date(2016, 10, 27) + timedelta(days=i): {"hydro": 80_000.0, "other": 270_000.0} for i in range(5)}
    found = missing_sources(years("IT", run(date(2016, 10, 10), 40, italy, gap)))
    assert found == {"IT": dict.fromkeys(gap, "no value: gas")}

    montenegro = {"lignite": 4_800.0, "hydro": 5_000.0, "wind": 1_200.0}
    gap = {date(2023, 11, 7) + timedelta(days=i): {"wind": 1_200.0} for i in range(19)}
    found = missing_sources(years("ME", run(date(2023, 10, 20), 60, montenegro, gap)))
    assert found == {"ME": dict.fromkeys(gap, "no value: hydro, lignite")}


def test_a_source_that_starts_ends_rests_or_is_small_is_not_missing() -> None:
    base = {"hydro": 100.0, "gas": 100.0}
    first = date(2025, 1, 1)
    solar = {**base, "solar": 50.0}
    starts = {first + timedelta(days=i): base for i in range(30)}
    assert missing_sources(years("HR", run(first, 60, solar, starts))) == {}
    ends = {first + timedelta(days=i): base for i in range(30, 60)}
    assert missing_sources(years("HR", run(first, 60, solar, ends))) == {}
    rests = {first + timedelta(days=i): base for i in range(20, 60)}  # 40 days: longer than a gap
    assert missing_sources(years("HR", run(first, 90, solar, rests))) == {}
    small = {**base, "oil": 2.0}
    assert missing_sources(years("HR", run(first, 30, small, {date(2025, 1, 15): base}))) == {}


def test_the_last_week_and_days_without_neighbours_are_not_judged() -> None:
    last = date(2026, 8, 9)
    assert missing_sources(years("RS", run(date(2026, 7, 20), 21, SERBIA, {BAD: ZEROS}))) == {}
    assert last - BAD == timedelta(days=6)
    # one more day and the week after it is there
    assert BAD in missing_sources(years("RS", run(date(2026, 7, 20), 22, SERBIA, {BAD: ZEROS})))["RS"]
    days = run(date(2026, 7, 20), 30, SERBIA, {BAD: ZEROS})
    partly = {BAD - timedelta(days=i): 0.5 for i in range(1, 6)}
    assert missing_sources(years("RS", days, partly)) == {}


def test_the_week_around_reaches_over_new_year() -> None:
    bad = date(2026, 1, 1)
    found = missing_sources(years("RS", run(date(2025, 12, 20), 30, SERBIA, {bad: ZEROS})))
    assert list(found["RS"]) == [bad]


def test_a_withheld_day_is_a_gap_everywhere_and_keeps_its_load(tmp_path: Path) -> None:
    (tmp_path / "daily").mkdir()
    days = run(date(2026, 7, 20), 43, SERBIA, {BAD: ZEROS})
    path = tmp_path / "daily" / "2026.json"
    path.write_text(json.dumps(years("RS", days)[0].to_json()))
    assert ef.withhold_missing_sources(tmp_path) == {"RS": {BAD: "far below the days around: hydro, lignite"}}
    stored = YearFile.from_json(json.loads(path.read_text()))
    country, index = stored.countries["RS"], stored.days.index(BAD)
    assert {column[index] for column in country.generation.values()} == {None}
    assert (country.generation_coverage[index], country.load[index]) == (0.0, 90_000.0)
    assert country.withheld == {BAD: "far below the days around: hydro, lignite"}
    assert ef.withhold_missing_sources(tmp_path) == {}  # a second run finds nothing more
    august = periods([stored])["countries"]["RS"]["months"]
    at = august["periods"].index("2026-08")
    assert august["generation"]["lignite"][at] == 62_000 * 30
    assert august["coverage"]["generation"][at] == pytest.approx(30 / 31, abs=1e-4)


def test_a_day_the_source_has_corrected_comes_back() -> None:
    f = years("RS", run(date(2026, 7, 20), 30, SERBIA, {BAD: ZEROS}))[0]
    assert withhold([f], missing_sources([f])) == {2026}
    corrected = DailyEnergy(
        generation={BAD: {**{Technology(t): v for t, v in SERBIA.items()}, Technology.LIGNITE: 60_000.0}},
        generation_coverage={BAD: 1.0},
    )
    f.merge("RS", corrected, [])
    assert f.countries["RS"].withheld == {}
    assert f.countries["RS"].generation["lignite"][f.days.index(BAD)] == 60_000
    assert missing_sources([f]) == {}


def test_a_withheld_day_does_not_stop_a_publication_but_a_lost_one_does(tmp_path: Path) -> None:
    (tmp_path / "daily").mkdir()
    path = tmp_path / "daily" / "2026.json"
    days = run(date(2026, 7, 20), 30, SERBIA, {BAD: ZEROS})
    path.write_text(json.dumps(years("RS", days)[0].to_json()))
    store = publish.MemoryStore()
    now = datetime(2026, 9, 1, tzinfo=UTC)
    before = er.release(store, tmp_path, now)["years"]["2026"]
    assert "withheldDays" not in before

    ef.withhold_missing_sources(tmp_path)
    after = er.release(store, tmp_path, now)["years"]["2026"]
    assert after["coveredDays"]["RS"] == {"generation": 29, "load": 30}
    assert after["withheldDays"] == {"RS": 1}

    del days[date(2026, 8, 18)]
    path.write_text(json.dumps(years("RS", days)[0].to_json()))
    ef.withhold_missing_sources(tmp_path)
    with pytest.raises(BuildValidationError, match="RS 2026 generation: covered days dropped from 30 to 29"):
        er.release(store, tmp_path, now)


@pytest.mark.parametrize("raw", [["2026-08-03"], {"3 August": "x"}, {"2025-08-03": "x"}, {"2026-08-03": 1}])
def test_a_malformed_list_of_withheld_days_is_refused(raw: object) -> None:
    data = years("RS", run(BAD, 1, SERBIA))[0].to_json()
    data["countries"]["RS"]["withheld"] = raw
    with pytest.raises(EnergyDataError, match="withheld"):
        YearFile.from_json(data)
