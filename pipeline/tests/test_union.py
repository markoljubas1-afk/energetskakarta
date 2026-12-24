"""The Union list of PCIs and PMIs: the hand-kept file's rules, the borders check, the product."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
import yaml

from conftest import BuildFactory
from energymap import build as pipeline
from energymap import config, publish, tiles, union
from energymap.geo.countries import CountryIndex
from energymap.validate import BuildValidationError

ROOT = Path(__file__).resolve().parents[2]
SAMPLE = Path(__file__).parent / "fixtures" / "union_sample.yaml"
T = datetime(2026, 9, 16, 3, tzinfo=UTC)


def sample() -> dict[str, Any]:
    data: dict[str, Any] = yaml.safe_load(SAMPLE.read_text(encoding="utf-8"))
    return data


def write(tmp_path: Path, data: dict[str, Any]) -> Path:
    path = tmp_path / "union.yaml"
    path.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    return path


def test_the_kept_list_follows_the_rules() -> None:
    # a hand edit that breaks a rule fails here, in the pull request, not in the weekly build
    kept = union.load(ROOT / "overrides" / "union_projects.yaml")
    assert len(kept.projects) >= 20
    drawn = [p for p in kept.projects if p.not_drawn is None]
    assert drawn and all(p.segments or p.site for p in drawn)


def test_the_sample_loads() -> None:
    loaded = union.load(SAMPLE)
    assert [p.code for p in loaded.projects] == ["2.12", "2.4", "12.5"]
    assert loaded.projects[0].designation == "PMI"


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (
            lambda d: d["projects"][2].update(notDrawn=None, notDrawnHr=None),
            "either a geometry or the reason",
        ),
        (
            lambda d: d["projects"][1].update(notDrawn="unknown", notDrawnHr="nepoznato"),
            "either a geometry or the reason",
        ),
        (lambda d: d["projects"][2].pop("notDrawnHr"), "in both languages"),
        (lambda d: d["projects"][0].pop("nameHr"), "Field required"),
        (lambda d: d["projects"][0].pop("knownAs"), "knownAsHr translates knownAs"),
        (lambda d: d["projects"].append(dict(d["projects"][2])), "duplicate project codes"),
        (lambda d: d["projects"][0].update(countries=["SI"]), "not in countries"),
        (lambda d: d["projects"][1].update(kind="interconnector"), "a line has segments, not a site"),
        (lambda d: d["projects"][0].update(kind="storage"), "only lines have segments"),
        (lambda d: d["projects"][0].update(route="guessed"), "Extra inputs are not permitted"),
        (lambda d: d["projects"][0]["segments"][0][0].update(ref="wikipedia:x"), "String should match"),
        (lambda d: d["projects"][0].update(list="TEN-T"), "Input should be 'PCI' or 'PMI'"),
    ],
)
def test_a_broken_entry_stops_the_whole_file(tmp_path: Path, change: Any, message: str) -> None:
    data = sample()
    change(data)
    with pytest.raises(union.UnionListError, match=message):
        union.load(write(tmp_path, data))


def test_a_missing_file_is_an_error(tmp_path: Path) -> None:
    with pytest.raises(union.UnionListError, match="cannot read"):
        union.load(tmp_path / "absent.yaml")


def test_check_against_the_borders(index: CountryIndex) -> None:
    loaded = union.load(SAMPLE)
    assert union.check(loaded, index.distance_deg, frozenset({"HR", "SI"}), tolerance_deg=1.0) == []
    # out of scope: none of the project's countries is in this build's scope
    assert union.check(loaded, index.distance_deg, frozenset({"SK"}), tolerance_deg=1.0)[0] == (
        "union project 2.12 has no country in scope"
    )


def test_an_end_point_far_from_its_country_is_a_problem(tmp_path: Path, index: CountryIndex) -> None:
    data = sample()
    data["projects"][1]["site"]["location"] = [16.4, 43.0]  # 2° south of the Croatian box
    data["projects"][0]["segments"][0][0]["country"] = "IT"  # not in the borders file
    data["projects"][0]["countries"] = ["SI", "HR", "IT"]
    problems = union.check(
        union.load(write(tmp_path, data)), index.distance_deg, frozenset({"HR"}), tolerance_deg=1.0
    )
    assert problems == [
        "union project 2.12: Primjer at (14.6, 45.6) is in an unknown country",
        "union project 2.4: Uzorak at (16.4, 43.0) is 2.00° from HR",
    ]


def test_the_product_orders_by_code_and_keeps_what_the_act_says() -> None:
    doc = union.document(union.load(SAMPLE), "2026-12-09T00:00:00+00:00")
    assert [p["code"] for p in doc["projects"]] == ["2.4", "2.12", "12.5"]  # by number, not as text
    line, site, smart = doc["projects"][1], doc["projects"][0], doc["projects"][2]
    assert line["geometry"] == {"type": "LineString", "coordinates": [[14.6, 45.6], [16.2, 45.7]]}
    assert line["places"] == [
        {"name": "Primjer", "country": "SI", "ref": "osm:way/901"},
        {"name": "Uzorak", "country": "HR", "ref": "osm:way/902"},
    ]
    assert (line["list"], line["knownAs"], line["notDrawn"]) == ("PMI", "Test Corridor", None)
    assert line["nameHr"] == "Interkonekcijski vod između Primjera (SI) i Uzorka (HR)"
    assert (line["knownAsHr"], site["knownAsHr"], line["notDrawnHr"]) == ("Probni koridor", None, None)
    assert smart["notDrawnHr"] == "projekt pametne mreže nema jedno mjesto na karti"
    assert site["geometry"] == {"type": "Point", "coordinates": [16.4, 45.3]}
    assert (smart["geometry"], smart["notDrawn"]) == (
        None,
        "a smart grid project has no single place on the map",
    )
    assert (doc["license"], doc["locationLicenses"]) == ("CC-BY-4.0", {"osm": "ODbL-1.0", "gem": "CC-BY-4.0"})


def test_two_links_make_a_multiline(tmp_path: Path) -> None:
    data = sample()
    first = data["projects"][0]["segments"][0]
    data["projects"][0]["segments"].append(
        [dict(first[0], ref="osm:way/903"), dict(first[1], ref="osm:way/904")]
    )
    doc = union.document(union.load(write(tmp_path, data)), "x")
    assert doc["projects"][1]["geometry"]["type"] == "MultiLineString"
    assert len(doc["projects"][1]["places"]) == 4


def _build(make_build: BuildFactory, union_projects: Path | None) -> Path:
    first = make_build(datetime(2026, 9, 1, tzinfo=UTC))
    paths = config.Paths(first.parents[2])
    return pipeline.build(
        paths, [config.COUNTRY_BY_CODE["HR"]], scope={"HR", "SI"}, now=T, allow_drop=True,
        union_projects=union_projects,
    )  # fmt: skip


def test_build_publishes_the_list_and_names_its_source(make_build: BuildFactory) -> None:
    build = _build(make_build, SAMPLE)
    product = json.loads((build / "union.json").read_text(encoding="utf-8"))
    assert [p["code"] for p in product["projects"]] == ["2.4", "2.12", "12.5"]
    manifest = json.loads((build / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["attributionSources"][-2:] == ["eu", "naturalearth"]
    assert "European Commission" in manifest["attribution"]


def test_current_json_points_to_the_list_only_when_the_build_has_it() -> None:
    tiles_info = {a.key: {"min_zoom": 0, "max_zoom": 8, "bounds": [0, 0, 1, 1]} for a in tiles.ARCHIVES}
    manifest = {"createdAt": "x", "counts": {}, "attribution": "a", "license": "ODbL-1.0"}
    with_list = publish.pointer_document("20260101T000000Z", manifest, tiles_info, ["union.json"])
    assert with_list["unionProjects"] == "builds/20260101T000000Z/union.json"
    assert "unionProjects" not in publish.pointer_document("20260101T000000Z", manifest, tiles_info)


def test_build_without_the_list_has_neither_file_nor_source(make_build: BuildFactory) -> None:
    build = _build(make_build, None)
    assert not (build / "union.json").exists()
    assert "eu" not in json.loads((build / "manifest.json").read_text(encoding="utf-8"))["attributionSources"]


def test_build_with_a_far_end_point_is_not_published(make_build: BuildFactory, tmp_path: Path) -> None:
    data = sample()
    data["projects"][1]["site"]["location"] = [16.4, 43.0]
    with pytest.raises(
        BuildValidationError, match=r"union project 2\.4: Uzorak at \(16\.4, 43\.0\) is 2\.00° from HR"
    ):
        _build(make_build, write(tmp_path, data))
