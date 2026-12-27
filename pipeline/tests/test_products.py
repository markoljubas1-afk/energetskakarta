from __future__ import annotations

import json
import math
from datetime import UTC, datetime
from itertools import pairwise

import pytest
import shapely
from shapely.geometry import LineString, MultiPolygon, Polygon, box

from conftest import BuildFactory
from energymap.geo.countries import CountryDataError, CountryIndex
from energymap.products import (
    OUTLINES_FILE,
    VOLTAGE_CLASSES,
    charger_grid,
    charger_statistics,
    outlines,
    voltage_class,
)
from energymap.schema import ChargingStation


@pytest.mark.parametrize(
    ("kv", "klass"),
    [
        (400.0, "380+"),
        (380.0, "380+"),
        (220.0, "220-379"),
        (110.0, "110-219"),
        (66.0, "60-109"),
        (None, "unknown"),
    ],
)
def test_voltage_class(kv: float | None, klass: str) -> None:
    assert voltage_class(kv) == klass
    assert klass in VOLTAGE_CLASSES


def test_line_shares(index: CountryIndex) -> None:
    shares = index.line_shares(LineString([(14.5, 45.5), (15.5, 45.5)]))
    assert set(shares) == {"SI", "HR"}
    assert shares["SI"] == pytest.approx(shares["HR"], rel=1e-6)
    assert shares["HR"] == pytest.approx(39_000, rel=0.01)


def test_boundary_features_are_clipped_and_flagged(index: CountryIndex) -> None:
    features = index.boundary_features((14.0, 44.0, 18.0, 47.0), frozenset({"HR"}))
    by_code = {f["properties"]["code"]: f for f in features}
    assert set(by_code) == {"HR", "SI", "SK"}
    assert by_code["HR"]["properties"]["inScope"] is True
    assert by_code["SI"]["properties"]["inScope"] is False
    xs = [x for ring in by_code["SI"]["geometry"]["coordinates"] for x, _ in ring]
    assert min(xs) == pytest.approx(14.0)  # clipped to the bbox


def test_outlines_are_clipped_simplified_and_rounded(index: CountryIndex) -> None:
    document = outlines(index, (14.0, 44.0, 18.0, 47.0), frozenset({"HR"}))
    assert document["version"] == 1
    assert document["source"] == "Natural Earth"
    assert document["scope"] == ["HR"]
    assert set(document["countries"]) == {"HR", "SI", "SK"}
    (hr,) = document["countries"]["HR"]  # one polygon, its outer ring only
    assert hr[0] == hr[-1]
    assert sorted(map(tuple, hr[:-1])) == [(15, 45), (15, 46), (17, 45), (17, 46)]
    (si,) = document["countries"]["SI"]
    assert min(x for x, _ in si) == 14  # clipped to the area
    every = [
        value
        for polygons in document["countries"].values()
        for ring in polygons
        for xy in ring
        for value in xy
    ]
    assert all(round(value, 2) == value for value in every)


def test_outlines_drop_islands_too_small_to_see_and_repeated_points() -> None:
    main = box(15.0, 45.0, 16.0, 46.0)
    # a dense ring: its points fall onto the same rounded coordinates, which must not repeat
    dense = Polygon([(16.5 + i * 0.0001, 45.0) for i in range(50)] + [(16.6, 45.5), (16.5, 45.5)])
    islet = box(17.0, 45.0, 17.01, 45.01)
    geometry = MultiPolygon([main, dense, islet])
    index = CountryIndex(("HR",), (geometry,), shapely.STRtree([geometry]), 500.0, 0.25)
    document = outlines(index, (10.0, 40.0, 25.0, 50.0), frozenset({"HR"}))
    polygons = document["countries"]["HR"]
    assert len(polygons) == 2  # the islet of 1 km by 1 km is gone
    for ring in polygons:
        assert ring[0] == ring[-1]
        assert all(a != b for a, b in pairwise(ring))


def test_outlines_refuse_a_scope_country_without_a_polygon(index: CountryIndex) -> None:
    with pytest.raises(CountryDataError, match="AT"):
        outlines(index, (14.0, 44.0, 18.0, 47.0), frozenset({"HR", "AT"}))


def test_build_writes_outlines(make_build: BuildFactory) -> None:
    build = make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))
    document = json.loads((build / OUTLINES_FILE).read_text())
    assert "HR" in document["countries"]
    assert document["scope"] == ["HR"]


def test_build_writes_search_and_stats(make_build: BuildFactory) -> None:
    build = make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))

    search = json.loads((build / "search.json").read_text())
    assert search["version"] == 2
    assert search["fields"] == ["id", "name", "layer", "country", "lon", "lat", "detail", "nameHr"]
    rows = {row[0]: row for row in search["rows"]}
    # named objects only; data centres are searchable, distribution assets deliberately are not
    assert set(rows) == {
        "osm:way/109",
        "osm:node/60",
        "osm:node/50",
        "osm:way/108",
        "osm:node/70",
        "osm:node/71",
        # extraction sites with a name
        "osm:node/80",
        "osm:node/81",
        "osm:node/82",
        "osm:node/85",
        "osm:way/112",
    }
    assert rows["osm:node/70"][2:4] == ["datacenters", "HR"]
    assert rows["osm:node/80"][2:4] == ["extraction", "HR"] and rows["osm:node/80"][6] == "well|gas"
    assert rows["osm:node/70"][6] == ""  # OSM knows of no published power
    assert rows["osm:way/109"][2:4] == ["plants", "HR"]
    assert rows["osm:way/109"][6] == "pumped_storage|276"
    assert rows["osm:node/50"][6] == "400"
    names = [row[1] for row in search["rows"]]
    assert names == sorted(names, key=str.casefold)

    stats = json.loads((build / "stats.json").read_text())
    hr = stats["plants"]["HR"]
    assert hr["pumped_storage"]["operating"] == {"count": 1, "capacityMw": 276.0, "withCapacity": 1}
    # planned in OpenStreetMap, which tells no phase
    assert hr["solar"]["planned"] == {
        "count": 1,
        "capacityMw": 9.9,
        "withCapacity": 1,
        "phaseMw": {"announced": 0.0, "pre_construction": 0.0},
    }
    assert hr["coal"]["operating"] == {"count": 1, "capacityMw": 0.0, "withCapacity": 0}
    assert stats["substations"]["HR"] == {"380+": 1, "110-219": 1}
    # the HR-SI interconnector contributes only its Croatian half (~39 km) to HR; SI is out of scope
    assert stats["lineKm"]["HR"]["380+"]["operating"] == pytest.approx(39.0, rel=0.01)
    assert "SI" not in stats["lineKm"]
    # data centres are counted even without a published power; withPower says how many had one
    assert stats["datacenters"]["HR"] == {
        "operating": {"count": 1, "powerMw": 0.0, "withPower": 0},
        "planned": {"count": 1, "powerMw": 0.0, "withPower": 0},
    }

    countries = [json.loads(x) for x in (build / "countries.ndjson").read_text().splitlines()]
    assert {f["properties"]["code"] for f in countries} == {"HR", "SI", "SK"}

    manifest = json.loads((build / "manifest.json").read_text())
    assert manifest["scope"] == ["HR"]


def test_the_plant_grid_adds_up_to_the_statistics(make_build: BuildFactory) -> None:
    """The grid answers "what is in this part of the map"; over the whole map it must say what the
    per-country statistics say, technology by technology and status by status."""
    build = make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))
    grid = json.loads((build / "plantgrid.json").read_text())
    assert grid["version"] == 1 and grid["cellDeg"] == 0.25
    assert grid["fields"] == ["lon", "lat", "technology", "status", "count", "withCapacity", "capacityMw"]
    assert grid["rows"], "the fixture has plants"

    from_grid: dict[tuple[str, str], list[float]] = {}
    for lon, lat, technology, status, count, with_capacity, capacity in grid["rows"]:
        # a cell's corner is a multiple of the cell size
        assert lon / 0.25 == pytest.approx(round(lon / 0.25)) and lat / 0.25 == pytest.approx(
            round(lat / 0.25)
        )
        total = from_grid.setdefault((technology, status), [0, 0, 0.0])
        total[0] += count
        total[1] += with_capacity
        total[2] += capacity

    from_stats: dict[tuple[str, str], list[float]] = {}
    stats = json.loads((build / "stats.json").read_text())
    for by_technology in stats["plants"].values():
        for technology, by_status in by_technology.items():
            for status, bucket in by_status.items():
                total = from_stats.setdefault((technology, status), [0, 0, 0.0])
                total[0] += bucket["count"]
                total[1] += bucket["withCapacity"]
                total[2] += bucket["capacityMw"]

    assert from_grid.keys() == from_stats.keys()
    for key, (count, with_capacity, capacity) in from_grid.items():
        assert [count, with_capacity] == from_stats[key][:2]
        assert capacity == pytest.approx(from_stats[key][2])
    # the plant at 16.51°E 45.81°N (osm:way/109) lies in the cell whose corner is 16.5, 45.75
    assert [16.5, 45.75, "pumped_storage", "operating", 1, 1, 276.0] in grid["rows"]


def test_the_charger_grid_adds_up_to_the_stations_in_the_build(make_build: BuildFactory) -> None:
    build = make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))
    grid = json.loads((build / "chargergrid.json").read_text())
    assert grid["type"] == "FeatureCollection" and grid["version"] == 1 and grid["cellDeg"] == 0.25
    lines = (build / "chargers.ndjson").read_text(encoding="utf-8").splitlines()
    stations = [json.loads(line) for line in lines if line.strip()]
    assert stations, "the fixture has charging stations"
    cells = [(f["geometry"]["coordinates"], f["properties"]) for f in grid["features"]]
    assert sum(p["count"] for _, p in cells) == len(stations)
    assert sum(p["fastCount"] for _, p in cells) == sum(s["properties"]["fast"] is True for s in stations)
    assert sum(p["points"] for _, p in cells) == sum(s["properties"].get("points") or 0 for s in stations)
    for (lon, lat), properties in cells:
        # a circle sits among its stations: inside the cell, and the country, they were counted in
        inside = [
            s for s in stations
            if s["properties"]["country"] == properties["country"]
            and s["properties"]["status"] == properties["status"]
            and math.floor(s["geometry"]["coordinates"][0] / 0.25) == math.floor(lon / 0.25)
            and math.floor(s["geometry"]["coordinates"][1] / 0.25) == math.floor(lat / 0.25)
        ]  # fmt: skip
        assert len(inside) == properties["count"]


def test_stations_of_two_countries_in_one_cell_stay_apart() -> None:
    def station(
        number: int, country: str, lon: float, points: int | None, fast: bool | None = None
    ) -> ChargingStation:
        return ChargingStation.model_validate(
            {
                "id": f"osm:node/{number}", "name": None, "points": points, "country": country, "fast": fast,
                "location": (lon, 45.51), "status": "operating", "operator": None,
                "provenance": [{"source": "openstreetmap", "source_id": f"node/{number}",
                                "license": "ODbL-1.0", "retrieved_at": "2026-09-16T12:00:00Z"}],
            }
        )  # fmt: skip

    grid = charger_grid(
        [station(1, "HR", 15.60, 2, True), station(2, "HR", 15.70, None), station(3, "SI", 15.62, 4, False)]
    )
    assert [(f["properties"], f["geometry"]["coordinates"]) for f in grid["features"]] == [
        ({"country": "HR", "status": "operating", "count": 2, "points": 2, "fastCount": 1}, [15.65, 45.51]),
        ({"country": "SI", "status": "operating", "count": 1, "points": 4, "fastCount": 0}, [15.62, 45.51]),
    ]


def _charger(number: int, country: str = "HR", **given: object) -> ChargingStation:
    return ChargingStation.model_validate(
        {
            "id": f"osm:node/{number}", "name": None, "points": None, "country": country, "operator": None,
            "location": (15.6, 45.51), "status": "operating",
            "provenance": [{"source": "openstreetmap", "source_id": f"node/{number}",
                            "license": "ODbL-1.0", "retrieved_at": "2026-09-16T12:00:00Z"}],
            **given,
        }
    )  # fmt: skip


def test_the_charger_totals_say_what_is_not_known() -> None:
    ccs = {"kind": "ccs", "count": 2}
    totals = charger_statistics(
        [
            _charger(
                1, operator="ELEN", fast=True, fee=True, sockets=[ccs, {"kind": "type2", "count": None}]
            ),
            _charger(2, operator="ELEN", fast=None),
            _charger(3, operator="Petrol", fast=False, fee=False, sockets=[{"kind": "type2", "count": 1}]),
            _charger(4, fast=True, sockets=[ccs]),
            _charger(5, operator="ELEN", fast=True, status="construction"),
            _charger(6, "SI", operator="Petrol"),
        ]
    )
    assert totals["HR"] == {
        "count": 4,
        "fast": 2,
        "unknownSpeed": 1,
        "withFee": 2,
        "withOperator": 3,
        "sockets": {"ccs": 2, "type2": 2},
        "operators": [["ELEN", 2, 1], ["Petrol", 1, 0]],
        "handKept": {"added": 0, "completed": 0},
    }
    assert list(totals) == ["HR", "SI"]
    assert charger_statistics([]) == {}


def test_only_the_largest_charging_operators_are_listed() -> None:
    chargers = [_charger(100 * n + i, operator=f"Op {n:02}") for n in range(1, 13) for i in range(n)]
    croatia = charger_statistics(chargers)["HR"]
    assert [name for name, _, _ in croatia["operators"]] == [f"Op {n:02}" for n in range(12, 2, -1)]
    assert croatia["withOperator"] == croatia["count"] == len(chargers)


def test_the_charger_totals_add_up_to_the_stations_in_the_build(make_build: BuildFactory) -> None:
    build = make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))
    totals = json.loads((build / "stats.json").read_text(encoding="utf-8"))["chargers"]
    lines = (build / "chargers.ndjson").read_text(encoding="utf-8").splitlines()
    stations = [json.loads(line)["properties"] for line in lines if line.strip()]
    running = [s for s in stations if s["status"] == "operating"]
    assert running, "the fixture has a charging station in use"
    assert sum(c["count"] for c in totals.values()) == len(running)
    assert sum(c["fast"] for c in totals.values()) == sum(s["fast"] is True for s in running)
