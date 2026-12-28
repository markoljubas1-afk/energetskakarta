"""The hand-kept promises: the file's rules, which plant a promise belongs to, the product."""

from __future__ import annotations

import json
from collections.abc import Callable
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import pytest
import yaml

from conftest import BuildFactory
from energymap import build as pipeline
from energymap import config, promises, publish
from energymap.schema import PowerPlant, Provenance, Status, Technology

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(__file__).parent / "fixtures"
SAMPLE = FIXTURES / "promises_sample.yaml"
TODAY = date(2026, 12, 28)
MOVED, UNDATED = 0, 1


def sample() -> dict[str, Any]:
    data: dict[str, Any] = yaml.safe_load(SAMPLE.read_text(encoding="utf-8"))
    return data


def write(tmp_path: Path, data: dict[str, Any]) -> Path:
    path = tmp_path / "promises.yaml"
    path.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    return path


def plant(key: str, status: Status) -> PowerPlant:
    return PowerPlant(
        id=f"gem:{key}",
        name="Primjer",
        operator=None,
        country="HR",
        capacity_mw=10.0,
        commissioning_year=None,
        technology=Technology.WIND,
        status=status,
        location=(16.0, 45.5),
        provenance=[
            Provenance(
                source="gem",
                source_id=key,
                license="CC-BY-4.0",
                retrieved_at=datetime(2026, 9, 1, tzinfo=UTC),
            )
        ],
    )


def on_map(*records: tuple[str, Status]) -> dict[str, PowerPlant]:
    return {p.id: p for p in (plant(key, status) for key, status in records)}


def test_the_kept_list_follows_the_rules() -> None:
    # a hand edit that breaks a rule fails here, in the pull request, not in the weekly build
    kept = promises.load(ROOT / "overrides" / "promises.yaml")
    assert len(kept.projects) == 21
    # a date said "within a year" stays a date; every project has a promise or says that none was found
    for project in kept.projects:
        assert project.promises or "nije nađen" in (project.note_hr or "")


@pytest.mark.parametrize(
    ("due", "last"),
    [
        ("2026", date(2026, 12, 31)),
        ("2028-02", date(2028, 2, 29)),
        ("2026-Q2", date(2026, 6, 30)),
        ("2026-H1", date(2026, 6, 30)),
        ("2027-summer", date(2027, 9, 30)),
    ],
)
def test_a_promise_lasts_to_the_end_of_its_period(due: str, last: date) -> None:
    assert promises.last_day(due) == last


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda p: p[MOVED]["promises"][0].pop("source"), "source"),
        (lambda p: p[MOVED]["promises"][0].update(source="http://example.org"), "source"),
        (lambda p: p[MOVED]["promises"][0].update(due="uskoro"), "not a year"),
        (lambda p: p[MOVED]["promises"][0].update(due="2026-13"), "not a year"),
        (lambda p: p[MOVED]["promises"][1].pop("said"), "only the first promise"),
        (lambda p: p[MOVED]["promises"][0].update(said=date(2026, 5, 1)), "oldest to the newest"),
        (lambda p: p[MOVED]["promises"][0].update(due="2027-Q2"), "not a new promise"),
        (lambda p: p[MOVED]["now"].update(seen=date(2026, 9, 2)), "newer than the day"),
        (lambda p: p[MOVED]["now"].pop("source"), "a known state needs"),
        (lambda p: p[UNDATED]["now"].update(seen=date(2026, 1, 1)), "'unknown' has neither"),
        (lambda p: p[UNDATED].pop("noteEn"), "a note needs both"),
        (lambda p: p[UNDATED].pop("noteSources"), "a note needs 'noteSources'"),
        (lambda p: [p[UNDATED].pop(k) for k in ("noteHr", "noteEn", "noteSources")], "needs a note"),
        (lambda p: p[UNDATED].update(gem=p[MOVED]["gem"]), "duplicate projects"),
        (lambda p: p[UNDATED].update(reason="?"), "Extra inputs"),
    ],
)
def test_a_broken_list_is_refused(
    change: Callable[[list[dict[str, Any]]], object], message: str, tmp_path: Path
) -> None:
    data = sample()
    change(data["projects"])
    with pytest.raises(promises.PromisesError, match=message):
        promises.load(write(tmp_path, data))


def test_a_missing_list_is_an_error(tmp_path: Path) -> None:
    with pytest.raises(promises.PromisesError, match="cannot read"):
        promises.load(tmp_path / "none.yaml")


def test_a_promise_follows_its_project_into_construction_and_nowhere_else() -> None:
    listed = promises.load(SAMPLE)
    a, b = "L100000000002", "L100000000001"

    def ids(*records: tuple[str, Status]) -> tuple[list[str], int]:
        product, counters = promises.document(listed, on_map(*records), TODAY)
        return [each["id"] for each in product["projects"]] if product else [], counters[
            "promises_not_on_map"
        ]

    assert ids((f"{a}:construction", Status.CONSTRUCTION), (f"{b}:planned", Status.PLANNED)) == (
        [f"gem:{b}:planned", f"gem:{a}:construction"],
        0,
    )
    # GEM moved the planned one to construction
    assert ids((f"{b}:construction", Status.CONSTRUCTION)) == ([f"gem:{b}:construction"], 1)
    # phases that have run for years, or are still to come, are other projects
    assert ids((f"{b}:operating", Status.OPERATING), (f"{a}:planned", Status.PLANNED)) == ([], 2)


def test_an_old_check_is_reported_and_stays(caplog: pytest.LogCaptureFixture) -> None:
    plants = on_map(("L100000000002:construction", Status.CONSTRUCTION))
    product, counters = promises.document(promises.load(SAMPLE), plants, TODAY)
    assert counters == {"promises_to_check": 2, "promises_not_on_map": 1}
    assert "not checked for three months" in caplog.text
    assert product is not None
    assert product["projects"] == [
        {
            "id": "gem:L100000000002:construction",
            "promises": [
                {
                    "due": "2025",
                    "by": "investor",
                    "source": "https://example.org/prvi-rok",
                    "until": "2025-12-31",
                },
                {
                    "due": "2027-Q2",
                    "said": "2026-03-01",
                    "by": "authority",
                    "source": "https://example.org/drugi-rok",
                    "until": "2027-06-30",
                },
            ],
            "now": {"state": "building", "seen": "2026-08-01", "source": "https://example.org/gradiliste"},
            "noteSources": [],
            "checked": "2026-09-01",
        }
    ]


def test_a_build_publishes_the_promises(make_build: BuildFactory) -> None:
    first = make_build(datetime(2026, 9, 1, tzinfo=UTC))
    build = pipeline.build(
        config.Paths(first.parents[2]),
        [config.COUNTRY_BY_CODE["HR"]],
        now=datetime(2026, 9, 16, 3, tzinfo=UTC),
        allow_drop=True,
        gem=FIXTURES / "gem_sample.csv",
        promises_by_hand=SAMPLE,
    )
    product = json.loads((build / "promises.json").read_text(encoding="utf-8"))
    assert len(product["projects"]) == 2
    manifest = json.loads((build / "manifest.json").read_text(encoding="utf-8"))
    assert "manual" in manifest["attributionSources"]
    assert manifest["stats"]["promises_not_on_map"] == 0
    # without a published build to go on from, no record of years is begun
    assert not (build / "plannedyears.json").exists()
    assert not (first / "promises.json").exists()
    pointer = publish.pointer_document(build.name, manifest, {}, ["promises.json", "plannedyears.json"])
    assert pointer["promises"] == f"builds/{build.name}/promises.json"
    assert pointer["plannedYears"] == f"builds/{build.name}/plannedyears.json"
    assert "promises" not in publish.pointer_document(build.name, manifest, {}, [])
