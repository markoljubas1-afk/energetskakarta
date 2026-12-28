"""The hand-kept oil terminals and refineries: the file's rules, the borders check, the product."""

from __future__ import annotations

import json
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import pytest
import yaml

from conftest import BuildFactory
from energymap import build as pipeline
from energymap import config, oil_sites, publish, tiles
from energymap.geo.countries import CountryIndex
from energymap.validate import BuildValidationError

ROOT = Path(__file__).resolve().parents[2]
SAMPLE = Path(__file__).parent / "fixtures" / "oil_sites_sample.yaml"
SCOPE = frozenset({"HR", "SI"})
TERMINAL, REFINERY, STOPPED = 0, 1, 2


def sample() -> dict[str, Any]:
    data: dict[str, Any] = yaml.safe_load(SAMPLE.read_text(encoding="utf-8"))
    return data


def write(tmp_path: Path, data: dict[str, Any]) -> Path:
    path = tmp_path / "oil_sites.yaml"
    path.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    return path


def test_the_kept_list_follows_the_rules() -> None:
    # a hand edit that breaks a rule fails here, in the pull request, not in the weekly build
    kept = oil_sites.load(ROOT / "overrides" / "oil_sites.yaml")
    assert len(kept.sites) == 24
    assert {site.country for site in kept.sites} <= {country.code for country in config.COUNTRIES}
    assert [site.id for site in kept.sites if site.group == "janaf"] == [
        "omisalj",
        "sisak-terminal",
        "virje",
        "slavonski-brod",
        "zitnjak",
    ]
    # a figure from the press is not a capacity
    press = ("startmag.it", "sky.it", "slobodnaevropa.org")
    assert not [s.id for s in kept.sites if s.capacity_source and any(p in s.capacity_source for p in press)]


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda d: d["sites"][REFINERY].pop("capacitySource"), "a capacity needs 'capacitySource'"),
        (lambda d: d["sites"][REFINERY].pop("processingMt"), "'capacitySource' a capacity"),
        (lambda d: d["sites"][STOPPED].update(qualifier="about"), "'qualifier' without a capacity"),
        (lambda d: d["sites"][REFINERY].update(crudeM3=5000), "not cubic metres or a group"),
        (lambda d: d["sites"][REFINERY].update(group="primjer"), "not cubic metres or a group"),
        (
            lambda d: d["sites"][TERMINAL].update(processingMt=2, capacitySource="https://example.invalid/x"),
            "not what it processes",
        ),
        (lambda d: d["sites"][REFINERY].update(processingBarrelsPerDay=90000), "not in both"),
        (
            lambda d: d["sites"][TERMINAL].update(crudeM3=5000, capacitySource="https://example.invalid/x"),
            "its own or its group's",
        ),
        (lambda d: d["sites"][STOPPED].pop("noteEn"), "both 'noteHr' and 'noteEn'"),
        (lambda d: [d["sites"][STOPPED].pop(k) for k in ("noteHr", "noteEn")], "needs a note"),
        (lambda d: d["sites"].append(dict(d["sites"][STOPPED])), "duplicate site ids"),
        (lambda d: d["sites"][STOPPED].update(osm="way/911"), "duplicate OpenStreetMap ids"),
        (lambda d: d["sites"][TERMINAL].update(group="drugi"), "group must be listed"),
        (lambda d: d["sites"][TERMINAL].pop("group"), "every group needs a terminal"),
        (
            lambda d: [d["groups"][0].pop(k) for k in ("crudeM3", "productsM3", "capacitySource")],
            "exists for its capacity",
        ),
        (lambda d: d["sites"][TERMINAL].update(tanks=12), "Extra inputs are not permitted"),
        (lambda d: d["sites"][TERMINAL].update(source="http://example.invalid"), "String should match"),
        (lambda d: d.update(sites=[]), "at least 1 item"),
    ],
)
def test_a_broken_entry_stops_the_whole_file(tmp_path: Path, change: Any, message: str) -> None:
    data = sample()
    change(data)
    with pytest.raises(oil_sites.OilSitesError, match=message):
        oil_sites.load(write(tmp_path, data))


def test_a_missing_file_is_an_error(tmp_path: Path) -> None:
    with pytest.raises(oil_sites.OilSitesError, match="cannot read"):
        oil_sites.load(tmp_path / "absent.yaml")


def test_a_site_far_from_its_country_is_a_problem(tmp_path: Path, index: CountryIndex) -> None:
    good = oil_sites.load(SAMPLE)
    assert oil_sites.check(good, index.distance_deg, SCOPE, tolerance_deg=0.1) == []
    data = sample()
    data["sites"][TERMINAL]["location"] = [16.1, 43.0]  # 2° south of the Croatian box
    moved = oil_sites.load(write(tmp_path, data))
    assert oil_sites.check(moved, index.distance_deg, SCOPE, tolerance_deg=1.0) == [
        "oil site uzorak-terminal at (16.1, 43.0) is 2.00° from HR"
    ]
    # a build of other countries has neither the site nor its problem
    assert oil_sites.check(moved, index.distance_deg, frozenset({"SI"}), tolerance_deg=1.0) == []


def test_an_entry_unchecked_for_a_year_is_reported(caplog: pytest.LogCaptureFixture) -> None:
    listed = oil_sites.load(SAMPLE)
    assert oil_sites.report_unchecked(listed, date(2027, 12, 28)) == 0
    assert oil_sites.report_unchecked(listed, date(2027, 12, 29)) == 3
    assert "not checked for a year" in caplog.text


def test_an_area_gone_from_openstreetmap_is_reported(
    tmp_path: Path, fixtures: Path, caplog: pytest.LogCaptureFixture
) -> None:
    data = sample()
    data["sites"][TERMINAL]["osm"] = "way/100"  # in the sample extract
    data["sites"][STOPPED]["osm"] = "relation/100"  # the same number, but no such relation
    listed = oil_sites.load(write(tmp_path, data))
    assert oil_sites.missing_areas(listed, "HR", fixtures / "sample.osm") == ["stara-rafinerija"]
    assert "gone from OpenStreetMap" in caplog.text
    assert oil_sites.missing_areas(listed, "HU", tmp_path / "never-read.osm.pbf") == []


def test_the_product_says_only_what_is_known() -> None:
    doc = oil_sites.document(oil_sites.load(SAMPLE), SCOPE)
    assert doc is not None
    refinery, stopped, terminal = doc["sites"]  # by id
    assert (refinery["processingMt"], refinery["qualifier"]) == (4.5, "about")
    assert refinery["location"] == [14.4, 45.5]
    # what is not known is absent, never a zero
    assert not {"processingMt", "crudeM3", "operator", "capacitySource"} & set(stopped)
    assert stopped["noteEn"] == "Not running since 2018."
    assert terminal["group"] == "primjer" and "crudeM3" not in terminal
    assert doc["groups"][0]["crudeM3"] == 900000
    assert (doc["license"], doc["checked"]) == ("ODbL-1.0", "2026-12-28")


def test_the_product_has_only_the_countries_of_the_build() -> None:
    listed = oil_sites.load(SAMPLE)
    slovenia = oil_sites.document(listed, frozenset({"SI"}))
    assert slovenia is not None
    assert ([s["id"] for s in slovenia["sites"]], slovenia["groups"]) == (["probna-rafinerija"], [])
    assert oil_sites.document(listed, frozenset({"HU"})) is None


def _build(make_build: BuildFactory, listed: Path | None) -> Path:
    first = make_build(datetime(2026, 9, 1, tzinfo=UTC))
    return pipeline.build(
        config.Paths(first.parents[2]),
        [config.COUNTRY_BY_CODE["HR"]],
        scope=SCOPE,
        now=datetime(2026, 9, 16, 3, tzinfo=UTC),
        allow_drop=True,
        oil_sites_by_hand=listed,
    )


def test_a_build_publishes_the_list_and_credits_it(make_build: BuildFactory) -> None:
    build = _build(make_build, SAMPLE)
    product = json.loads((build / "oilsites.json").read_text(encoding="utf-8"))
    assert len(product["sites"]) == 3
    manifest = json.loads((build / "manifest.json").read_text(encoding="utf-8"))
    assert "manual" in manifest["attributionSources"]
    # the invented areas are not in the sample extract: reported, and the sites stay (above)
    assert manifest["stats"]["oil_sites_gone_from_osm"] == 2  # only Croatia's extract is read


def test_a_build_without_the_list_has_neither_file_nor_credit(make_build: BuildFactory) -> None:
    build = _build(make_build, None)
    assert not (build / "oilsites.json").exists()
    manifest = json.loads((build / "manifest.json").read_text(encoding="utf-8"))
    assert "manual" not in manifest["attributionSources"]


def test_a_build_with_a_misplaced_site_is_not_published(make_build: BuildFactory, tmp_path: Path) -> None:
    data = sample()
    data["sites"][TERMINAL]["location"] = [16.1, 43.0]
    with pytest.raises(BuildValidationError, match="oil site uzorak-terminal"):
        _build(make_build, write(tmp_path, data))


def test_current_json_points_to_the_list_only_when_the_build_has_it() -> None:
    tiles_info = {a.key: {"min_zoom": 0, "max_zoom": 8, "bounds": [0, 0, 1, 1]} for a in tiles.ARCHIVES}
    manifest = {"createdAt": "x", "counts": {}, "attribution": "a", "license": "ODbL-1.0"}
    with_list = publish.pointer_document("20260101T000000Z", manifest, tiles_info, ["oilsites.json"])
    assert with_list["oilSites"] == "builds/20260101T000000Z/oilsites.json"
    assert "oilSites" not in publish.pointer_document("20260101T000000Z", manifest, tiles_info)
