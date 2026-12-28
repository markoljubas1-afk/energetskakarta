"""The record of planned years: what a new release of GEM may change, and what may never lose it."""

from __future__ import annotations

import json
from collections.abc import Callable
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from conftest import BuildFactory
from energymap import baseline, config, planned_years, publish
from energymap import build as pipeline
from energymap.schema import PowerPlant, Provenance, Status, Technology

FIXTURES = Path(__file__).parent / "fixtures"
HR = frozenset({"HR"})
DAY1, DAY2, DAY3 = date(2026, 12, 29), date(2027, 1, 4), date(2027, 1, 11)
P, C, R = Status.PLANNED, Status.CONSTRUCTION, Status.OPERATING


def plant(
    key: str, status: Status, year: int | None, *, country: str = "HR", id_: str | None = None
) -> PowerPlant:
    return PowerPlant(
        id=id_ or f"gem:{key}",
        name="Primjer",
        operator=None,
        country=country,
        capacity_mw=10.0,
        technology=Technology.WIND,
        status=status,
        commissioning_year=year,
        location=(16.0, 45.5),
        provenance=[
            Provenance(
                source="gem",
                source_id=f"L10000000000{key[1:]}",
                license="CC-BY-4.0",
                retrieved_at=datetime(2026, 9, 1, tzinfo=UTC),
            )
        ],
    )


def run(*builds: tuple[date, list[PowerPlant]], built: frozenset[str] = HR) -> dict[str, Any]:
    record = planned_years.empty()
    for day, plants in builds:
        record = planned_years.update(record, {p.id: p for p in plants}, built, day)
    return record


def years(record: dict[str, Any], id_: str) -> list[tuple[int, str]]:
    return [(each["year"], each["seen"]) for each in record["plants"][id_]["years"]]


def test_a_year_that_moves_is_added_and_one_that_stays_is_not() -> None:
    record = run(
        (DAY1, [plant("L1:planned", P, 2026), plant("L2:planned", P, None), plant("L3:operating", R, 2019)]),
        (DAY2, [plant("L1:planned", P, 2026)]),
        (DAY3, [plant("L1:planned", P, 2028)]),
    )
    assert record["since"] == "2026-12-29"
    # a plant without a year, or one that runs, has nothing to record
    assert list(record["plants"]) == ["gem:L1:planned"]
    assert years(record, "gem:L1:planned") == [(2026, "2026-12-29"), (2028, "2027-01-11")]


def test_a_project_keeps_its_record_through_construction_opening_and_a_new_id() -> None:
    record = run(
        (DAY1, [plant("L1:planned", P, 2026)]),
        (DAY2, [plant("L1:construction", C, 2027)]),
        (DAY3, [plant("L1:operating", R, 2027, id_="osm:way/1")]),
    )
    assert list(record["plants"]) == ["osm:way/1"]
    assert years(record, "osm:way/1") == [(2026, "2026-12-29"), (2027, "2027-01-04")]


def test_a_neighbouring_phase_never_takes_the_record() -> None:
    # Košava: the first phase runs since 2019, the second disappears
    old = plant("L1:operating", R, 2019)
    record = run((DAY1, [old, plant("L1:planned", P, 2026)]), (DAY2, [old]))
    assert list(record["plants"]) == ["gem:L1:planned"]
    assert record["plants"]["gem:L1:planned"]["gone"] == "2027-01-04"
    # Gvozd: the first phase opens, the second, without a year, was already there
    second = plant("L2:planned", P, None)
    record = run(
        (DAY1, [plant("L2:construction", C, 2026), second]), (DAY2, [plant("L2:operating", R, 2026), second])
    )
    assert list(record["plants"]) == ["gem:L2:operating"]
    # GEM moves a project back to planned while an older phase first gets its own record
    record = run(
        (DAY1, [plant("L3:construction", C, 2026)]),
        (DAY2, [plant("L3:operating", R, 2020), plant("L3:planned", P, 2029)]),
    )
    assert years(record, "gem:L3:planned") == [(2026, "2026-12-29"), (2029, "2027-01-04")]
    assert "gem:L3:operating" not in record["plants"]


def test_a_plant_that_disappears_stays_with_the_day_and_may_come_back() -> None:
    one = plant("L1:planned", P, 2026)
    record = run((DAY1, [one]), (DAY2, []), (DAY3, []))
    assert record["plants"]["gem:L1:planned"]["gone"] == "2027-01-04"
    back = planned_years.update(record, {one.id: one}, HR, DAY3)
    assert "gone" not in back["plants"][one.id]
    assert years(back, one.id) == [(2026, "2026-12-29")]


def test_a_build_of_fewer_countries_leaves_the_others_alone() -> None:
    both = [plant("L1:planned", P, 2026), plant("L2:planned", P, 2027, country="SI")]
    record = run((DAY1, both), built=frozenset({"HR", "SI"}))
    after = planned_years.update(record, {both[0].id: both[0]}, HR, DAY2)
    assert after == record


def _pointer(**more: str) -> dict[str, Any]:
    downloads = {"lines": "l", "substations": "s", "plants": "p"}
    return {"buildId": "x", "counts": {}, "downloads": downloads, **more}


@pytest.mark.parametrize(
    "answer",
    [
        lambda _: httpx.Response(404),
        lambda _: httpx.Response(200, text="<html>"),
        lambda _: httpx.Response(200, json={"version": 1, "since": None, "plants": {}}),
        lambda _: httpx.Response(200, json={"version": 1, "since": "2026-12-29", "plants": {"a": {}}}),
    ],
)
def test_a_record_that_cannot_be_read_stops_the_build(
    answer: Callable[[httpx.Request], httpx.Response],
) -> None:
    published = baseline.parse_pointer(
        "https://example.org/", _pointer(plannedYears="builds/x/plannedyears.json")
    )
    with (
        httpx.Client(transport=httpx.MockTransport(answer)) as client,
        pytest.raises(baseline.BaselineError),
    ):
        planned_years.fetch(client, published)


def test_the_first_build_starts_from_nothing() -> None:
    with httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(500))) as client:
        published = baseline.parse_pointer("https://example.org/", _pointer())
        assert planned_years.fetch(client, published) == planned_years.empty()


def _build(first: Path, day: int, *, gem: bool, before: dict[str, Any] | None) -> Path:
    return pipeline.build(
        config.Paths(first.parents[2]),
        [config.COUNTRY_BY_CODE["HR"]],
        now=datetime(2026, 9, day, 3, tzinfo=UTC),
        allow_drop=True,
        gem=FIXTURES / "gem_sample.csv" if gem else None,
        years_before=before,
    )


def _read(build: Path) -> dict[str, Any]:
    data: dict[str, Any] = json.loads((build / "plannedyears.json").read_text(encoding="utf-8"))
    return data


def test_builds_hand_the_record_on(make_build: BuildFactory) -> None:
    first = make_build(datetime(2026, 9, 1, tzinfo=UTC))
    assert not (first / "plannedyears.json").exists()
    started = _read(_build(first, 16, gem=True, before=planned_years.empty()))
    [solar] = [id_ for id_, each in started["plants"].items() if each["place"] == "L100000000002"]
    assert years(started, solar) == [(2027, "2026-09-16")]
    assert _read(_build(first, 17, gem=True, before=started)) == started
    # without GEM every planned plant is missing, which says nothing about them
    assert _read(_build(first, 18, gem=False, before=started)) == started
    assert not (_build(first, 19, gem=False, before=planned_years.empty()) / "plannedyears.json").exists()


@pytest.mark.parametrize(
    ("since", "kept"), [(None, "2026-12-29"), ("2027-02-01", "2026-12-29"), ("2026-12-29", "own")]
)
def test_publishing_never_loses_the_record(
    make_build: BuildFactory, monkeypatch: pytest.MonkeyPatch, since: str | None, kept: str
) -> None:
    from test_publish import _ready_build

    store = publish.MemoryStore()
    live = {"version": 1, "since": "2026-12-29", "plants": {}}
    before = _ready_build(make_build, datetime(2026, 9, 1, tzinfo=UTC))
    (before / "plannedyears.json").write_text(json.dumps(live), encoding="utf-8")
    publish.publish_build(store, before)
    after = _ready_build(make_build, datetime(2026, 9, 2, tzinfo=UTC))
    if since is not None:
        (after / "plannedyears.json").write_text(
            json.dumps({**live, "since": since, "own": 1}), encoding="utf-8"
        )
    publish.publish_build(store, after)
    pointer = json.loads(store.get_bytes("current.json") or b"")
    assert pointer["plannedYears"] == f"builds/{after.name}/plannedyears.json"
    out = json.loads(store.get_bytes(pointer["plannedYears"]) or b"")
    assert out == ({**live, "own": 1} if kept == "own" else live)
