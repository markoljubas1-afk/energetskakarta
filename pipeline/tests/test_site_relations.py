"""Plants and substations mapped as ``type=site`` relations (Faza 1c): prefilter → extract."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import pytest
from shapely.geometry import Point

from energymap import config
from energymap.conflate import leave_out_crowded_sites
from energymap.geo.countries import CountryIndex
from energymap.osm import tags as t
from energymap.osm.extract import ExtractResult, extract
from energymap.osm.prefilter import prefilter
from energymap.schema import PowerPlant, Technology

RETRIEVED = datetime(2026, 12, 5, 12, 0, tzinfo=UTC)


@pytest.fixture
def result(fixtures: Path, index: CountryIndex, tmp_path: Path) -> ExtractResult:
    filtered = prefilter(fixtures / "sites.osm", tmp_path / "power.osm.pbf", config.POWER_FILTER)
    return extract(filtered, index, frozenset({"HR"}), RETRIEVED)


def test_wind_farm_sits_on_its_middle_turbine(result: ExtractResult) -> None:
    plant = result.plants["osm:relation/500"]
    # the untagged node far away is a member too, but turbines are preferred when the site has any
    assert plant.location == (15.02, 45.1)
    assert plant.technology is Technology.WIND
    assert plant.capacity_mw == 18.4
    assert plant.name == "VE Primjer"
    assert plant.provenance[0].source_id == "relation/500"


def test_site_without_generators_sits_on_the_member_nearest_its_middle(result: ExtractResult) -> None:
    # node 515 reaches the extract without its tag (the prefilter keeps it only as a member) and still counts
    assert result.plants["osm:relation/510"].location == (15.51, 45.21)


def test_site_whose_member_is_the_plant_is_not_repeated(result: ExtractResult) -> None:
    assert "osm:relation/520" not in result.plants
    assert "osm:node/521" in result.plants
    assert "osm:relation/550" not in result.plants
    assert "osm:relation/555" in result.plants
    assert result.stats["site_relation_member_is_same_kind"] == 2


def test_site_without_located_members_is_counted(result: ExtractResult) -> None:
    assert "osm:relation/530" not in result.plants
    assert result.stats["site_relation_without_members"] == 1


def test_substation_site(result: ExtractResult) -> None:
    substation = result.substations["osm:relation/540"]
    assert substation.location in {(16.2, 45.5), (16.21, 45.5)}
    assert substation.voltages_kv == (110.0,)


def test_site_plants_are_marked_for_the_crowding_check(result: ExtractResult) -> None:
    assert result.site_plants == {"osm:relation/500", "osm:relation/510"}


def test_an_outline_cut_at_the_border_is_placed_by_the_part_that_is_here(result: ExtractResult) -> None:
    plant = result.plants["osm:relation/560"]
    # `name` is in the neighbour's language
    assert plant.name == "HE Granica"
    assert plant.location in {(15.7, 45.7), (15.71, 45.7), (15.71, 45.71), (15.72, 45.7), (15.72, 45.71)}
    assert result.cut_outlines == {"osm:relation/560"} and result.stats["multipolygon_cut_at_border"] == 1
    # a piece of tunnel is not a place; it stays among those left out
    assert "osm:relation/570" not in result.plants
    # nor is a plant with most of it across the border ours
    assert "osm:relation/580" not in result.plants
    assert result.stats["multipolygon_not_assembled"] == 2


@pytest.mark.parametrize(
    ("country", "expected"),
    [
        ("RS", "Đerdap II"),
        ("AT", "Eisernes Tor 2"),
        ("HU", "Porțile de Fier II"),
        (None, "Porțile de Fier II"),
    ],
)
def test_the_name_in_the_country_of_the_plant(country: str | None, expected: str) -> None:
    tags = {"name": "Porțile de Fier II", "name:sr": "Ђердап II", "name:de": "Eisernes Tor 2"}
    assert t.name_in(tags, country) == expected


@pytest.mark.parametrize("whole_first", [True, False])
def test_the_file_with_the_whole_outline_knows_better(result: ExtractResult, whole_first: bool) -> None:
    key = "osm:relation/560"
    cut = ExtractResult(plants={key: result.plants[key]}, cut_outlines={key})
    whole = ExtractResult(plants={key: _like(result.plants[key], location=(15.8, 45.8))})
    merged = ExtractResult()
    for part in (whole, cut) if whole_first else (cut, whole):
        merged.merge(part)
    assert merged.plants[key].location == (15.8, 45.8) and not merged.cut_outlines


def _like(plant: PowerPlant, **update: object) -> PowerPlant:
    return plant.model_copy(update=update)


def test_site_next_to_a_plant_already_on_the_map_is_left_out(result: ExtractResult) -> None:
    wind = result.plants["osm:relation/500"]
    gem_point = _like(
        wind, id="gem:L100000000001:operating", name="Primjer wind farm", location=(15.05, 45.11)
    )
    plants = {wind.id: wind, gem_point.id: gem_point}
    left_out = leave_out_crowded_sites(plants, frozenset({wind.id}))
    assert set(plants) == {gem_point.id}
    assert left_out == [
        {
            "osm": wind.id,
            "osmName": "VE Primjer",
            "near": gem_point.id,
            "nearName": "Primjer wind farm",
            "distanceKm": left_out[0]["distanceKm"],
        }
    ]
    assert 2.0 < left_out[0]["distanceKm"] < 5.0  # inside the wind radius, outside the default one


def test_site_matched_by_gem_or_next_to_sites_or_other_kinds_stays(result: ExtractResult) -> None:
    wind = result.plants["osm:relation/500"]
    gem_source = wind.provenance[0].model_copy(update={"source": "gem", "source_id": "L100000000002"})
    matched = _like(wind, id="osm:relation/600", provenance=(*wind.provenance, gem_source))
    neighbour_site = _like(wind, id="osm:relation/601", location=(15.03, 45.1))
    solar = _like(wind, id="osm:way/602", technology=Technology.SOLAR, location=(15.021, 45.1))
    beside_matched = _like(wind, id="osm:node/603", location=(15.022, 45.101))
    plants = {p.id: p for p in (wind, matched, neighbour_site, solar)}
    sites = frozenset({wind.id, matched.id, neighbour_site.id})
    # only sites and a plant of another family nearby: nothing is left out
    assert leave_out_crowded_sites(dict(plants), sites) == []
    # an ordinary OSM plant beside them: the unmatched sites go, the one GEM matched keeps its place
    crowded = {**plants, beside_matched.id: beside_matched}
    left = {row["osm"] for row in leave_out_crowded_sites(crowded, sites)}
    assert left == {wind.id, neighbour_site.id}
    assert matched.id in crowded


def test_a_solar_farm_keeps_its_outline_and_no_other_plant_does(result: ExtractResult) -> None:
    assert result.outlines.keys() == {"osm:relation/590"}
    outline = result.outlines["osm:relation/590"]
    assert outline.intersects(Point(15.305, 45.805)) and not outline.intersects(Point(15.315, 45.815))
    merged = ExtractResult()
    merged.merge(result)
    merged.merge(result)
    assert merged.outlines.keys() == {"osm:relation/590"}
