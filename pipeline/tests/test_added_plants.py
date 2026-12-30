from __future__ import annotations

from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import pytest

from energymap import build as pipeline
from energymap import config
from energymap.conflate import Overrides, OverridesError, add_plants, suspected_doubles
from energymap.geo.countries import CountryIndex
from energymap.schema import LocationAccuracy, PowerPlant, Provenance, Status, Technology
from energymap.tiles import _plant

ROOT = Path(__file__).resolve().parents[2]
SCOPE = frozenset({"HR", "SI"})
TODAY = date(2026, 12, 27)
LIST = """\
added:
  - id: rhe-primjer
    name: Reverzibilna hidroelektrana Primjer
    technology: pumped_storage
    status: planned
    mw: 160
    operator: HEP d.d.
    location: [16.0, 45.5]
    approximate: true
    source: https://example.org/obavijest.pdf
    checked: 2026-12-27
"""


def load(tmp_path: Path, text: str = LIST) -> Overrides:
    path = tmp_path / "overrides.yaml"
    path.write_text(text, encoding="utf-8")
    return Overrides.load(path)


def mapped(
    n: int,
    lon: float,
    *,
    name: str | None = None,
    tech: Technology = Technology.PUMPED_STORAGE,
    status: Status = Status.PLANNED,
) -> PowerPlant:
    source = Provenance(
        source="openstreetmap",
        source_id=f"way/{n}",
        license="ODbL-1.0",
        retrieved_at=datetime(2026, 12, 21, tzinfo=UTC),
    )
    return PowerPlant(
        id=f"osm:way/{n}",
        status=status,
        operator=None,
        provenance=(source,),
        name=name,
        technology=tech,
        capacity_mw=90.0,
        commissioning_year=None,
        country="HR",
        location=(lon, 45.5),
    )


def test_the_plant_goes_on_the_map_as_its_source_describes_it(tmp_path: Path, index: CountryIndex) -> None:
    plants: dict[str, PowerPlant] = {}
    rows = add_plants(plants, load(tmp_path).added, index=index, scope=SCOPE, today=TODAY)
    [plant] = plants.values()
    assert (plant.id, plant.country, plant.status) == ("plant:rhe-primjer", "HR", Status.PLANNED)
    assert (plant.capacity_mw, plant.commissioning_year, plant.planned_phase) == (160.0, None, None)
    assert plant.location_accuracy is LocationAccuracy.APPROXIMATE
    assert rows == [
        {
            "id": "plant:rhe-primjer",
            "name": "Reverzibilna hidroelektrana Primjer",
            "country": "HR",
            "mw": 160.0,
            "source": "https://example.org/obavijest.pdf",
            "maybeSameAs": [],
            "toCheck": False,
        }
    ]
    tile = _plant(plant.to_feature()["properties"])
    assert tile["sources"] == "manual"
    assert tile["sourceUrl"] == "https://example.org/obavijest.pdf"
    assert (tile["sourceChecked"], tile["locationAccuracy"]) == ("2026-12-27", "approximate")
    other = _plant(mapped(1, 16.0).to_feature()["properties"])
    assert (other["sourceUrl"], other["sourceChecked"]) == (None, None)


def test_a_plant_of_the_sources_that_may_be_the_same_is_told_and_nothing_is_merged(
    tmp_path: Path, index: CountryIndex
) -> None:
    others = [
        mapped(1, 16.05),  # 4 km away, no name
        mapped(2, 16.05, tech=Technology.HYDRO, status=Status.CONSTRUCTION),  # one family
        mapped(3, 16.5, name="RHE Primjer"),  # 39 km away, the same name
        mapped(4, 16.0, name="HE Primjer", tech=Technology.HYDRO, status=Status.OPERATING),  # runs already
        mapped(5, 16.0, tech=Technology.WIND),  # another kind
        mapped(6, 16.5, name="RHE Drugi"),  # far, another name
    ]
    plants = {plant.id: plant for plant in others}
    [row] = add_plants(plants, load(tmp_path).added, index=index, scope=SCOPE, today=TODAY)
    assert row["maybeSameAs"] == ["osm:way/1", "osm:way/2", "osm:way/3"]
    assert len(plants) == len(others) + 1
    assert all(plants[plant.id] == plant for plant in others)
    assert suspected_doubles(plants) == []


def test_a_plant_that_runs_is_added_until_a_source_has_it(tmp_path: Path, index: CountryIndex) -> None:
    text = LIST.replace("status: planned", "status: operating").replace("pumped_storage", "solar")
    others = [
        mapped(1, 16.05, tech=Technology.SOLAR, status=Status.OPERATING),  # 4 km away
        mapped(2, 16.05, tech=Technology.SOLAR, status=Status.CONSTRUCTION),  # its source is a step behind
        mapped(3, 16.05, tech=Technology.SOLAR),  # only planned: another project
        mapped(4, 16.5, tech=Technology.SOLAR, status=Status.OPERATING),  # far, no name
    ]
    plants = {plant.id: plant for plant in others}
    [row] = add_plants(plants, load(tmp_path, text).added, index=index, scope=SCOPE, today=TODAY)
    assert plants["plant:rhe-primjer"].status is Status.OPERATING
    assert row["maybeSameAs"] == ["osm:way/1", "osm:way/2"]


def test_an_entry_nobody_has_checked_for_a_year_is_told(tmp_path: Path, index: CountryIndex) -> None:
    added = load(tmp_path).added
    for today, old in ((date(2027, 12, 27), False), (date(2027, 12, 28), True)):
        [row] = add_plants({}, added, index=index, scope=SCOPE, today=today)
        assert row["toCheck"] is old


def test_a_plant_outside_the_region_stays_off_the_map(tmp_path: Path, index: CountryIndex) -> None:
    plants: dict[str, PowerPlant] = {}
    added = load(tmp_path, LIST.replace("[16.0, 45.5]", "[2.0, 48.0]")).added
    assert add_plants(plants, added, index=index, scope=SCOPE, today=TODAY) == []
    assert plants == {}


@pytest.mark.parametrize(
    ("old", "new"),
    [
        ("status: planned", "status: cancelled"),
        ("mw: 160", "mw: 0"),
        ("https://", "http://"),
        ("    checked: 2026-12-27\n", ""),
        ("    approximate: true\n", ""),
        ("technology: pumped_storage", "technology: pumped"),
        ("id: rhe-primjer", "id: RHE Primjer"),
        ("operator:", "owner:"),
    ],
)
def test_an_entry_that_is_not_right_stops_the_build(tmp_path: Path, old: str, new: str) -> None:
    assert old in LIST
    with pytest.raises(OverridesError, match="added"):
        load(tmp_path, LIST.replace(old, new))


def test_an_id_twice_stops_the_build(tmp_path: Path) -> None:
    with pytest.raises(OverridesError, match="twice"):
        load(tmp_path, LIST + LIST.removeprefix("added:\n"))


def test_a_build_adds_the_plant_and_credits_the_list(make_build: Any, tmp_path: Path) -> None:
    make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))
    load(tmp_path)
    built = pipeline.build(
        config.Paths(tmp_path / "data"),
        [config.COUNTRY_BY_CODE["HR"]],
        now=datetime(2026, 12, 27, 12, tzinfo=UTC),
        allow_drop=True,
        overrides=tmp_path / "overrides.yaml",
    )
    assert "plant:rhe-primjer" in (built / "plants.ndjson").read_text(encoding="utf-8")
    manifest = (built / "manifest.json").read_text(encoding="utf-8")
    assert '"manual"' in manifest and '"plants_by_hand": 1' in manifest


def test_the_real_list_has_vinodol_as_a_plan_without_a_year_and_lipik_running() -> None:
    added = {plant.id: plant for plant in Overrides.load(ROOT / "overrides" / "conflation.yaml").added}
    vinodol = added["rhe-vinodol"]
    assert (vinodol.mw, vinodol.status, vinodol.year, vinodol.approximate) == (160, "planned", None, True)
    lipik = added["se-lipik"]
    assert (lipik.mw, lipik.status, lipik.year, lipik.approximate) == (5, "operating", 2025, False)
