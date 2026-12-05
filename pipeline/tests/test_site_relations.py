"""Plants and substations mapped as ``type=site`` relations (Faza 1c): prefilter → extract."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import pytest

from energymap import config
from energymap.geo.countries import CountryIndex
from energymap.osm.extract import ExtractResult, extract
from energymap.osm.prefilter import prefilter
from energymap.schema import Technology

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
