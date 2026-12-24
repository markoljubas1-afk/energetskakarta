"""Italian solar farms named after their municipality are shown there, not in the middle of the province."""

from __future__ import annotations

from dataclasses import replace

import pytest

from energymap.build import attribution_sources
from energymap.conflate import gem_only_plant, leave_out_crowded_sites
from energymap.gem.normalize import GemPlant
from energymap.gem.towns import town_named, town_of
from energymap.schema import LocationAccuracy, Status, Technology
from test_conflate import NOW, osm

#: GEM's point for 29 plants of the province of Viterbo
CANINO = GemPlant("L100000000001", Status.OPERATING, "Canino Viterbo solar farm I", Technology.SOLAR, 5.0,
                  2011, None, "IT", 42.4937, 11.9451, True, None, False, 1)  # fmt: skip


@pytest.mark.parametrize(
    ("name", "town", "province", "lon", "lat"),
    [
        ("Canino Viterbo solar farm I", "Canino", "Viterbo", 11.95, 42.49),
        ("Simeri Crichi Catanzaro solar farm", "Simeri Crichi", "Catanzaro", 16.4, 38.9),
        ("Villavallelonga L'Aquila solar farm", "Villavallelonga", "l' Aquila", 13.6, 42.1),
        # only the municipality, and no other in Italy has the name
        ("Recanati solar farm", "Recanati", "Macerata", 13.15, 43.15),
        # two municipalities of one name: the province decides
        ("Samone Torino solar farm", "Samone", "Torino", 7.68, 45.07),
        # the province has another name at GeoNames, or has been divided since
        ("Pomezia Roma solar farm", "Pomezia", "Roma Capitale", 12.48, 41.89),
        ("Isili Sud Sardegna solar farm V", "Isili", "Cagliari", 8.53, 40.78),
    ],
)
def test_the_municipality_in_the_name(name: str, town: str, province: str, lon: float, lat: float) -> None:
    found = town_named(name, lon, lat)
    assert found is not None and (found.name, found.province) == (town, province)


@pytest.mark.parametrize(
    "name",
    [
        "Samone solar farm",  # two of them, no province
        "Canino Catania solar farm",  # not in that province
        "Viterbo 2 (Enfinity) solar farm",
        "Lazio Phenix solar farm",
        "Viterbo solar farm VI",  # the town or the province
        "solar farm",
        "",
    ],
)
def test_a_name_that_leaves_doubt_is_not_used(name: str) -> None:
    assert town_named(name, 11.95, 42.49) is None


def test_only_approximate_italian_solar_farms_are_moved() -> None:
    assert town_of(CANINO) is not None
    assert town_of(replace(CANINO, approximate=False)) is None
    assert town_of(replace(CANINO, technology=Technology.WIND)) is None
    assert town_of(replace(CANINO, country="HR")) is None
    # Sindia is in Sardinia; GEM's point on the mainland means another place or a wrong one
    assert town_of(replace(CANINO, name="Sindia solar farm")) is None


def test_the_record_says_where_it_stands_and_whose_the_place_is() -> None:
    plant = gem_only_plant(CANINO, "IT", NOW)
    assert plant.municipality == "Canino" and plant.location_accuracy is LocationAccuracy.APPROXIMATE
    assert plant.location == pytest.approx((11.749, 42.465), abs=0.01)
    assert [p.source for p in plant.provenance] == ["gem", "geonames"]
    left = gem_only_plant(replace(CANINO, name="Cimo solar farm"), "IT", NOW)
    assert left.municipality is None and left.location == (11.9451, 42.4937)
    assert [p.source for p in left.provenance] == ["gem"]


def test_a_plant_in_its_municipality_pushes_no_mapped_plant_off_the_map() -> None:
    moved = gem_only_plant(CANINO, "IT", NOW)
    mapped = osm("osm:relation/1", *moved.location, tech=Technology.SOLAR)
    plants = {plant.id: plant for plant in (moved, mapped)}
    assert leave_out_crowded_sites(plants, frozenset({mapped.id})) == [] and mapped.id in plants


def test_geonames_is_credited_only_when_a_plant_was_moved() -> None:
    assert "geonames" in attribution_sources({"inTheirMunicipality": 3})
    assert "geonames" not in attribution_sources({"inTheirMunicipality": 0})
