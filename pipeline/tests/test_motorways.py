"""Chargers along motorways: the right side, the right kilometre, and nothing guessed."""

from __future__ import annotations

import json
import logging
from datetime import UTC, datetime
from pathlib import Path

import pytest
from shapely.geometry import Point, Polygon

from conftest import BuildFactory
from energymap import motorways
from energymap.config import MOTORWAY_FILTER
from energymap.geo.countries import CountryIndex
from energymap.motorways import (
    MOTORWAYS,
    Carriageway,
    Motorway,
    RestArea,
    Roads,
    axis_of,
    motorway_chargers,
    read_roads,
)
from energymap.osm.prefilter import prefilter
from energymap.routes import distance_km
from energymap.schema import ChargingStation, Provenance

# An invented motorway due east along 45.5 N. A hundredth of a degree of longitude is 0.78 km there. Traffic
# keeps right: the carriageway to the east is the southern one.
SOUTH, NORTH = 45.4998, 45.5002
A3 = Motorway("A3", "Zapadno", "Istočno", (15.0, 45.5), (16.0, 45.5), 77.9)
READ = datetime(2026, 12, 28, tzinfo=UTC)


def road(*points: tuple[float, float], refs: tuple[str, ...] = ("A3",)) -> Carriageway:
    # a node's number follows from its place, so ways that meet share it
    return Carriageway(refs, tuple(hash(p) for p in points), points)


EAST = road((15.0, SOUTH), (15.5, SOUTH), (16.0, SOUTH))
WEST = road((16.0, NORTH), (15.5, NORTH), (15.0, NORTH))


def area(name: str | None, lon: float, lat: float, *, id: str | None = None, toll: bool = False) -> RestArea:
    corners = [
        (lon + x, lat + y)
        for x, y in ((-0.001, -0.0005), (0.001, -0.0005), (0.001, 0.0005), (-0.001, 0.0005))
    ]
    return RestArea(id or f"way/{name}", name, Polygon(corners), toll)


def station(id: str, lon: float, lat: float, *, fast: bool | None = True, **more: object) -> ChargingStation:
    source = Provenance(
        source="openstreetmap", source_id="node/1", license="ODbL-1.0", retrieved_at=READ, url=None
    )
    fields = {
        "id": f"osm:node/{id}",
        "name": None,
        "operator": None,
        "status": "operating",
        "provenance": (source,),
        "points": None,
        "country": "HR",
        "location": (lon, lat),
        "fast": fast,
    }
    return ChargingStation.model_validate(fields | more)


def listed(
    areas: list[RestArea], stations: list[ChargingStation], ways: tuple[Carriageway, ...] = (EAST, WEST)
) -> list[tuple[str, str | None, int, str]]:
    document = motorway_chargers(Roads(ways, tuple(areas)), stations, (A3,))
    assert document is not None
    return [(s["towards"], s["name"], s["km"], s["speed"]) for s in document["motorways"][0]["stops"]]


def test_a_station_belongs_to_the_direction_that_has_it_on_the_right() -> None:
    areas = [area("Odmorište Primjer jug", 15.2, 45.499), area("Odmorište Primjer sjever", 15.2, 45.501)]
    stations = [station("1", 15.2, 45.499), station("2", 15.2, 45.501, fast=None)]
    assert listed(areas, stations) == [
        ("end", "Odmorište Primjer jug", 16, "fast"),
        ("start", "Odmorište Primjer sjever", 16, "unknown"),
    ]


def test_what_is_not_a_stop_is_left_out() -> None:
    areas = [
        area("Naplatna postaja Primjer", 15.3, 45.499, toll=True),
        # a petrol station by an exit, 300 m from the road, tagged as a rest area
        area("Benzinska", 15.4, 45.4968),
        area("Odmorište", 15.6, 45.499),
    ]
    stations = [
        station("toll", 15.3, 45.499),
        station("exit", 15.4, 45.4968),
        station("town", 15.5, 45.498),
        station("private", 15.6, 45.499, access="private"),
        station("abroad", 15.6, 45.499, country="SI"),
        station("planned", 15.6, 45.499, status="planned"),
    ]
    assert listed(areas, stations) == []


def test_a_station_between_the_carriageways_is_not_guessed(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.INFO):
        assert listed([area("Odmorište", 15.2, 45.5)], [station("1", 15.2, 45.49985)]) == []
    left_out = [r.__dict__["stations"] for r in caplog.records if "left out of the list" in r.message]
    assert left_out == [{"wrong side": ["osm:node/1"]}]


def test_a_rest_area_for_both_directions_counts_in_both(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(motorways, "BOTH_WAYS", {"way/7": "Odmorište"})
    stops = listed([area("Odmorište", 15.2, 45.499, id="way/7")], [station("1", 15.2, 45.499)])
    assert [s[0] for s in stops] == ["end", "start"]


def test_on_a_two_way_road_the_right_hand_side_decides() -> None:
    there = road((15.0, 45.5), (16.0, 45.5))
    back = road((16.0, 45.5), (15.0, 45.5))
    areas = [area("Jug", 15.2, 45.499), area("Sjever", 15.7, 45.501)]
    stops = listed(areas, [station("1", 15.2, 45.499), station("2", 15.7, 45.501)], (there, back))
    assert [(s[0], s[2]) for s in stops] == [("end", 16), ("start", 55)]


def test_stations_of_one_rest_area_are_one_stop_with_the_best_speed() -> None:
    stations = [
        station("1", 15.2, 45.499, fast=None, operator="B"),
        station("2", 15.2005, 45.499, max_kw=150, operator="A"),
        station("3", 15.2002, 45.499, fast=False, max_kw=22),
    ]
    document = motorway_chargers(Roads((EAST, WEST), (area("Odmorište", 15.2, 45.499),)), stations, (A3,))
    assert document is not None
    (stop,) = document["motorways"][0]["stops"]
    assert (stop["speed"], stop["maxKw"], stop["operators"]) == ("fast", 150, ["A", "B"])
    assert len(stop["stations"]) == 3
    assert document["readAt"] == READ.isoformat()


def test_a_name_that_contradicts_the_side_is_reported(caplog: pytest.LogCaptureFixture) -> None:
    listed([area("Odmorište Primjer - sjever", 15.2, 45.499)], [station("1", 15.2, 45.499)])
    assert "rest area's name does not fit the side found for it" in caplog.messages


def test_the_longest_stretch_names_its_ends_in_the_order_of_travel() -> None:
    lons = {"a": 15.1, "b": 15.3, "c": 15.8}
    speeds = {"a": True, "b": None, "c": True}
    areas = [
        area(f"{n}{s}", lon, lat) for n, lon in lons.items() for s, lat in (("j", 45.499), ("s", 45.501))
    ]
    stations = [
        station(f"{n}{s}", lon, lat, fast=speeds[n])
        for n, lon in lons.items()
        for s, lat in (("j", 45.499), ("s", 45.501))
    ]
    document = motorway_chargers(Roads((EAST, WEST), tuple(areas)), stations, (A3,))
    assert document is not None
    road_document = document["motorways"][0]
    stops, longest = road_document["stops"], road_document["longest"]

    def names(towards: str) -> tuple[str, str, list[str]]:
        found = longest[towards]
        return (
            stops[found["after"]]["name"],
            stops[found["before"]]["name"],
            [stops[i]["name"] for i in found["unknown"]],
        )

    assert names("end") == ("aj", "cj", ["bj"])
    assert names("start") == ("cs", "as", ["bs"])
    assert longest["end"]["km"] == longest["start"]["km"] == 55


def test_without_a_fast_station_the_whole_road_is_the_stretch() -> None:
    document = motorway_chargers(Roads((EAST, WEST), ()), [], (A3,))
    assert document is not None
    assert document["motorways"][0]["longest"]["end"] == {
        "km": 78,
        "after": None,
        "before": None,
        "unknown": [],
    }


def test_the_line_crosses_gaps_and_stops_at_the_ends_of_the_motorway() -> None:
    ways = [
        road((14.5, SOUTH), (15.4, SOUTH)),  # begins abroad, under the same number
        road((15.5, SOUTH), (16.3, SOUTH)),
        road((15.6, 45.497), (15.62, 45.497)),  # a lane beside it
        WEST,
    ]
    axis = axis_of(A3, ways)
    assert axis[0] == pytest.approx((15.0, SOUTH))
    assert axis[-1] == pytest.approx((16.0, SOUTH))
    assert motorways._length(axis) == pytest.approx(77.9, abs=0.2)


def test_the_two_carriageways_are_not_joined_where_they_meet() -> None:
    there = road((15.0, SOUTH), (16.0, SOUTH), (16.001, 45.5))
    back = road((16.001, 45.5), (16.0, NORTH), (15.0, NORTH))
    assert len(motorways._joined([there, back])) == 2


def test_a_motorway_of_another_length_is_left_out(caplog: pytest.LogCaptureFixture) -> None:
    short = road((15.0, SOUTH), (15.8, SOUTH))
    assert motorway_chargers(Roads((short,), ()), [], (A3,)) is None
    assert any("its length in OpenStreetMap" in message for message in caplog.messages)
    assert motorway_chargers(Roads((), ()), [], (A3,)) is None


OSM = """<osm version="0.6">
  <node id="1" lat="45.5" lon="15.2"/><node id="2" lat="45.5" lon="15.3"/><node id="3" lat="45.5" lon="15.4"/>
  <node id="4" lat="45.5" lon="14.2"/><node id="5" lat="45.5" lon="14.3"/>
  <node id="6" lat="45.51" lon="15.2"/><node id="7" lat="45.51" lon="15.21"/>
  <node id="8" lat="45.52" lon="15.21"/>
  <node id="9" lat="45.49" lon="15.2"><tag k="highway" v="rest_area"/><tag k="name" v="Točka"/></node>
  <way id="1"><nd ref="1"/><nd ref="2"/><tag k="highway" v="motorway"/><tag k="ref" v="A3;A9"/></way>
  <way id="2"><nd ref="2"/><nd ref="3"/><tag k="highway" v="trunk"/><tag k="ref" v="A3"/></way>
  <way id="3"><nd ref="4"/><nd ref="5"/><tag k="highway" v="motorway"/><tag k="ref" v="A3"/></way>
  <way id="4"><nd ref="2"/><nd ref="3"/><tag k="highway" v="trunk"/><tag k="ref" v="D1"/></way>
  <way id="5"><nd ref="6"/><nd ref="7"/><nd ref="8"/><nd ref="6"/><tag k="highway" v="services"/>
    <tag k="name" v="Naplatna postaja Primjer"/></way>
  <way id="6"><nd ref="6"/><nd ref="7"/><nd ref="8"/><nd ref="6"/></way>
  <relation id="7"><member type="way" ref="6" role="outer"/>
    <tag k="type" v="multipolygon"/><tag k="highway" v="rest_area"/></relation>
</osm>"""


def test_reading_keeps_our_motorways_and_every_kind_of_rest_area(tmp_path: Path, index: CountryIndex) -> None:
    source = tmp_path / "roads.osm"
    source.write_text(OSM, encoding="utf-8")
    roads = read_roads(prefilter(source, tmp_path / "roads.osm.pbf", MOTORWAY_FILTER), index, (A3,))
    # way 1 one way, though it does not say so; way 2 both ways; way 3 lies far abroad, way 4 is no motorway
    assert sorted(w.nodes for w in roads.carriageways) == [(1, 2), (2, 3), (3, 2)]
    assert {w.refs for w in roads.carriageways} == {("A3",)}
    kinds = {a.id: (a.name, a.toll, isinstance(a.outline, Point)) for a in roads.rest_areas}
    assert kinds == {
        "node/9": ("Točka", False, True),
        "way/5": ("Naplatna postaja Primjer", True, False),
        "relation/7": (None, False, False),
    }


def test_a_build_with_croatia_writes_the_file(make_build: BuildFactory) -> None:
    build_dir = make_build(datetime(2026, 12, 28, 12, tzinfo=UTC))
    document = json.loads((build_dir / motorways.MOTORWAY_CHARGERS_FILE).read_text(encoding="utf-8"))
    # the fixture has only an invented A11; the ten others are left out, not published at a wrong length
    assert [(m["ref"], m["stops"]) for m in document["motorways"]] == [("A11", [])]


def test_the_table_is_consistent() -> None:
    assert [m.ref for m in MOTORWAYS] == [f"A{n}" for n in range(1, 12)]
    for motorway in MOTORWAYS:
        straight = distance_km(motorway.start_at, motorway.end_at)
        assert 0.4 * motorway.km < straight <= motorway.km, motorway.ref
