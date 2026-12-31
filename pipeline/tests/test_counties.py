"""Which Croatian county a record stands in, and what the counties' file says about each."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

import pytest
import shapely

from energymap.counties import PLANT_FIELDS, counties, croatian_counties
from energymap.schema import ChargingStation, PowerPlant, Substation

PROVENANCE = [
    {
        "source": "openstreetmap",
        "source_id": "way/1",
        "license": "ODbL-1.0",
        "retrieved_at": "2026-12-30T12:00:00Z",
    }
]
SPLIT = (16.44, 43.52)
POZEGA = (17.68, 45.34)
ACROSS_THE_DRAVA = (17.4296, 45.9523)  # a solar plant in Barcs, Hungary


def plant(number: int, location: tuple[float, float], **changes: Any) -> PowerPlant:
    record: dict[str, Any] = {
        "id": f"osm:way/{number}", "name": f"Plant {number}", "technology": "wind", "capacity_mw": 10.0,
        "commissioning_year": 2020, "country": "HR", "location": location, "status": "operating",
        "operator": None, "provenance": PROVENANCE,
    }  # fmt: skip
    return PowerPlant.model_validate({**record, **changes})


def substation(number: int, voltages: tuple[float, ...], **changes: Any) -> Substation:
    record: dict[str, Any] = {
        "id": f"osm:way/{number}", "name": None, "voltages_kv": voltages, "country": "HR",
        "location": SPLIT, "status": "operating", "operator": None, "provenance": PROVENANCE,
    }  # fmt: skip
    return Substation.model_validate({**record, **changes})


def charger(number: int, fast: bool | None, **changes: Any) -> ChargingStation:
    record: dict[str, Any] = {
        "id": f"osm:node/{number}", "name": None, "country": "HR", "location": SPLIT, "status": "operating",
        "operator": None, "provenance": PROVENANCE, "points": None, "max_kw": None, "sockets": (),
        "access": None, "always_open": False, "fee": None, "fast": fast,
    }  # fmt: skip
    return ChargingStation.model_validate({**record, **changes})


def by_name(document: Mapping[str, Any], name: str) -> dict[str, Any]:
    found: dict[str, Any] = next(county for county in document["counties"] if county["name"] == name)
    return found


def test_the_borders_are_the_twenty_counties_and_zagreb_side_by_side() -> None:
    borders = croatian_counties()
    assert [county.code for county in borders.counties] == [f"HR-{n:02d}" for n in range(1, 22)]
    assert shapely.coverage_is_valid([county.area for county in borders.counties])


@pytest.mark.parametrize(
    ("place", "code"),
    [
        ((15.978, 45.814), "HR-21"),  # Zagreb, inside the county of the same name
        ((16.244, 45.72), "HR-01"),  # Ivanić-Grad side of Zagreb County
        ((16.70, 43.455), "HR-17"),  # Zakučac
        ((14.442, 45.327), "HR-08"),  # Rijeka
        ((16.18, 43.05), "HR-17"),  # Vis, an island
        ((18.109, 42.641), "HR-19"),  # Dubrovnik, beyond Neum
        ((18.694, 45.551), "HR-14"),  # Osijek
        ((16.434, 46.384), "HR-20"),  # Čakovec
        ((13.939, 45.239), "HR-18"),  # Pazin
        ((17.685, 45.340), "HR-11"),  # Požega
    ],
)
def test_known_places_are_in_their_county(place: tuple[float, float], code: str) -> None:
    assert croatian_counties().of(*place) == code


def test_a_point_on_the_very_border_is_in_and_one_across_it_is_abroad() -> None:
    borders = croatian_counties()
    east = next(county.area for county in borders.counties if county.code == "HR-16").bounds[2]
    edge = max(
        shapely.get_coordinates(next(c.area for c in borders.counties if c.code == "HR-16")).tolist(),
        key=lambda point: point[0],
    )
    assert edge[0] == east
    assert borders.of(edge[0] + 0.0005, edge[1]) == "HR-16"  # about 40 m
    assert borders.of(edge[0] + 0.003, edge[1]) is None  # about 230 m


def test_every_croatian_plant_is_in_one_county_or_named_outside() -> None:
    document = counties(
        [
            plant(1, SPLIT, name="Sunčana elektrana", technology="solar", capacity_mw=None),
            plant(2, POZEGA, status="planned", planned_phase="announced", location_accuracy="approximate"),
            plant(3, ACROSS_THE_DRAVA),
            plant(4, (15.05, 46.05), country="SI"),
        ],
        [],
        [],
    )
    assert document["plantFields"] == list(PLANT_FIELDS)
    split = by_name(document, "Splitsko-dalmatinska županija")
    assert split["plants"] == [
        ["osm:way/1", "Sunčana elektrana", None, "solar", None, "operating", None, 2020, False]
    ]
    [row] = by_name(document, "Požeško-slavonska županija")["plants"]
    assert (row[0], row[5], row[6], row[8]) == ("osm:way/2", "planned", "announced", True)
    assert sum(len(county["plants"]) for county in document["counties"]) == 2
    assert document["outside"] == ["osm:way/3"]


def test_substations_count_by_their_highest_voltage_from_110_kv_up() -> None:
    stations = [
        substation(1, (400.0, 220.0, 110.0)),
        substation(2, (110.0, 35.0)),
        substation(3, (110.0,)),
        substation(4, (35.0,)),
        substation(5, ()),
        substation(6, (220.0,), status="planned"),
    ]
    split = by_name(counties([], stations, []), "Splitsko-dalmatinska županija")
    assert split["substations"] == {"400": 1, "220": 0, "110": 2}


def test_chargers_count_by_what_is_known_of_their_speed() -> None:
    stations = [
        charger(1, True),
        charger(2, False),
        charger(3, None),
        charger(4, None),
        charger(5, True, access="private"),
    ]
    split = by_name(counties([], [], stations), "Splitsko-dalmatinska županija")
    assert split["chargers"] == {"fast": 1, "slow": 1, "unknown": 2}


def test_a_county_without_anything_is_still_there() -> None:
    document = counties([], [], [])
    assert len(document["counties"]) == 21
    assert document["outside"] == []
    assert document["license"] == "ODbL-1.0" and document["bordersRetrievedAt"].startswith("20")


def test_the_counties_together_are_croatia_without_what_lies_across_its_borders() -> None:
    croatia = croatian_counties().country()
    metkovic, straza = (
        (17.6501, 43.0545),
        (15.7163, 46.2213),
    )  # Croatian, though Natural Earth has them abroad
    for place in (SPLIT, POZEGA, metkovic, straza):
        assert croatia.intersects(shapely.Point(place))
    sredisce_ob_dravi = (16.278, 46.3946)
    for place in (ACROSS_THE_DRAVA, sredisce_ob_dravi):
        assert not croatia.intersects(shapely.Point(place))
