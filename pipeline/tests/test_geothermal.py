"""Geothermal layer (Faza 21): curated sites, heat-flow grid and the published document."""

from __future__ import annotations

import json
import math
import random
from datetime import UTC, datetime
from io import BytesIO
from pathlib import Path
from typing import Any

import openpyxl
import pytest
from shapely.geometry import Point, box

from energymap import cli, config
from energymap.conflate import Overrides
from energymap.geo.countries import CountryIndex
from energymap.geothermal import heatflow
from energymap.geothermal import publish as geo_publish
from energymap.geothermal.sites import GeothermalDataError, load_sites, site_records

NOW = datetime(2026, 11, 15, 9, 0, tzinfo=UTC)
SITES = Path(__file__).resolve().parents[2] / "overrides" / "geothermal.yaml"
HEADER = [("Field ID",), ("Class",), ("Scheme",), ("Relevance",), ("Unit",)]
# the whole region: every cell with enough measurements is kept
EVERYWHERE = box(*heatflow.REGION)


def sheet_rows(data: list[tuple[Any, ...]]) -> list[tuple[Any, ...]]:
    return [*HEADER, ("name", "q", "qc", "lat_NS", "long_EW"), *data]


def lattice(q: float = 80.0) -> list[heatflow.Point]:
    return [heatflow.Point(15 + i * 0.3, 44 + j * 0.3, q + i) for i in range(6) for j in range(6)]


def test_the_curated_file_is_valid_and_every_site_names_a_source() -> None:
    parsed = load_sites(SITES)
    records = site_records(parsed)
    assert {r["id"] for r in records} >= {"velika-1", "legrad-1", "topusko"}
    assert all(r["sources"] for r in records)
    velika = next(r for r in records if r["id"] == "velika-1")
    assert velika["electricMw"] == 16.5 and velika["status"] == "stopped"  # not running since May 2023
    # G-2: the plants GEM lists in Croatia, as their sources tell them. Draskovec was never built (GEM:
    # operating 18.6 MW), so it has no capacity of its own and does not count as capacity standing still
    by_id = {r["id"]: r for r in records}
    assert by_id["draskovec"]["status"] == "stopped" and "electricMw" not in by_id["draskovec"]
    assert [by_id[i]["electricMw"] for i in ("babina-greda", "kutnjak")] == [15, 16]
    assert {by_id[i]["status"] for i in ("babina-greda", "kutnjak")} == {"project"}


def test_a_stopped_plant_is_off_the_plants_layer_and_a_running_one_is_not() -> None:
    # the two layers read two files; both sources have these plants as running (2026-12-27)
    records = {
        "velika-1": {"osm:way/773126631", "L100001042905:operating"},
        "draskovec": {"L100001042906:operating"},
    }
    overrides = Overrides.load(SITES.with_name("conflation.yaml"))
    closed = {plant for plant, _ in overrides.closed | overrides.closed_gem}
    status = {r["id"]: r["status"] for r in site_records(load_sites(SITES))}
    for site, keys in records.items():
        assert keys & closed == (keys if status[site] == "stopped" else set()), site


@pytest.mark.parametrize(
    "change",
    [
        {"sources": []},
        {"lon": 25.0},
        {"status": "rumoured"},
        {"note_hr": "samo hrvatski"},
        {"uses": []},
    ],
)
def test_one_bad_entry_rejects_the_file(tmp_path: Path, change: dict[str, Any]) -> None:
    site = {
        "id": "x", "name": "Test", "place": "Mjesto", "lon": 16.0, "lat": 45.5, "kind": "heat",
        "status": "operating", "uses": ["heating"], "sources": ["https://example.org/a"],
    }  # fmt: skip
    path = tmp_path / "g.yaml"
    path.write_text(json.dumps({"version": 1, "reviewed": "2026-11-15", "sites": [{**site, **change}]}))
    with pytest.raises(GeothermalDataError):
        load_sites(path)


def test_duplicate_ids_are_rejected(tmp_path: Path) -> None:
    site = {
        "id": "x", "name": "Test", "place": "Mjesto", "lon": 16.0, "lat": 45.5, "kind": "heat",
        "status": "operating", "uses": ["heating"], "sources": ["https://example.org/a"],
    }  # fmt: skip
    path = tmp_path / "g.yaml"
    path.write_text(json.dumps({"version": 1, "reviewed": "2026-11-15", "sites": [site, site]}))
    with pytest.raises(GeothermalDataError, match="duplicate"):
        load_sites(path)


def test_points_come_from_parent_rows_inside_the_region() -> None:
    rows = sheet_rows(
        [
            ("Zagreb", 85.0, None, 45.8, 16.0),
            ("child", None, 90.0, 45.8, 16.0),  # an individual measurement: not counted twice
            ("Far", 70.0, None, 52.0, 13.0),  # outside the region
            ("Hot spring", 900.0, None, 45.0, 17.0),  # beyond MAX_Q
            ("Text", "n/a", None, 45.0, 17.0),
        ]
    )
    assert heatflow.read_points(rows) == [heatflow.Point(16.0, 45.8, 85.0)]


def test_the_region_covers_all_ten_countries() -> None:
    # Faza G, step G-3: the old box (12 to 21.5° E, 41.5 to 47.5° N) left these out
    places = [
        ("Larderello", 10.87, 43.24),
        ("Sicily", 14.0, 37.5),
        ("Vorarlberg", 9.75, 47.25),
        ("Debrecen", 21.63, 47.53),
        ("Gjirokastër", 20.14, 40.08),
    ]
    rows = sheet_rows([(name, 90.0, None, lat, lon) for name, lon, lat in places])
    assert heatflow.read_points(rows) == [heatflow.Point(lon, lat, 90.0) for _, lon, lat in places]


def _every_point_grid(points: list[heatflow.Point]) -> list[list[float]]:
    """The grid as it was made before G-3: every cell looks at every measurement."""
    west, south, east, north = heatflow.REGION
    cells = []
    for j in range(round((north - south) / heatflow.CELL_DEG)):
        lat = round(south + (j + 0.5) * heatflow.CELL_DEG, 4)
        for i in range(round((east - west) / heatflow.CELL_DEG)):
            lon = round(west + (i + 0.5) * heatflow.CELL_DEG, 4)
            distances = [(heatflow._km(lon, lat, p.lon, p.lat), p.q) for p in points]
            near = [(d, q) for d, q in distances if d <= heatflow.RADIUS_KM]
            if len(near) >= heatflow.MIN_POINTS:
                weights = [1.0 / max(d, 1.0) ** 2 for d, _ in near]
                q = sum(w * value for w, (_, value) in zip(weights, near, strict=True)) / sum(weights)
                cells.append([lon, lat, round(q), len(near)])
    return cells


def test_the_grid_finds_every_measurement_within_the_radius() -> None:
    # spread over the region, a cluster on whole degrees (the edges of the buckets) and a row in the north,
    # where a degree of longitude is shortest and a measurement two buckets away can be within the radius
    rng = random.Random(7)
    west, south, east, north = heatflow.REGION
    spread = [(rng.uniform(west, east), rng.uniform(south, north), rng.uniform(40, 120)) for _ in range(150)]
    points = [heatflow.Point(lon, lat, q) for lon, lat, q in spread]
    points += [heatflow.Point(16 + dx, 45 + dy, 70 + 10 * dx) for dx in (-0.01, 0, 0.01) for dy in (-0.01, 0)]
    points += [heatflow.Point(9.0 + i * 0.95, 49.3, 60.0 + i) for i in range(8)]
    cells = heatflow.grid(points, EVERYWHERE)
    expected = _every_point_grid(points)
    assert len(cells) == len(expected) > 0
    for got, want in zip(cells, expected, strict=True):
        assert got[:2] == want[:2] and got[3] == want[3]
        assert math.isclose(got[2], want[2], abs_tol=1)  # the sum's order differs, so a half may round apart


def test_a_sheet_without_the_columns_is_refused() -> None:
    with pytest.raises(GeothermalDataError, match="lat_NS"):
        heatflow.read_points([*HEADER, ("name", "q", "lat"), ("a", 1, 2)])


def test_the_workbook_is_read_from_bytes() -> None:
    workbook = openpyxl.Workbook()
    sheet = workbook.active
    assert sheet is not None
    for row in sheet_rows([("A", 80.0, None, 45.5, 16.5)]):
        sheet.append(list(row))
    buffer = BytesIO()
    workbook.save(buffer)
    assert heatflow.read_workbook(buffer.getvalue()) == [heatflow.Point(16.5, 45.5, 80.0)]
    with pytest.raises(GeothermalDataError):
        heatflow.read_workbook(b"not a workbook")


def test_the_grid_interpolates_only_near_measurements() -> None:
    cells = heatflow.grid(lattice(), EVERYWHERE)
    assert cells, "cells near the lattice"
    for lon, lat, q, n in cells:
        assert n >= heatflow.MIN_POINTS and 80 <= q <= 85
        assert 14.2 < lon < 17.4 and 43.2 < lat < 46.2  # nothing far from the measurements
    with pytest.raises(GeothermalDataError, match="only"):
        heatflow.grid(lattice()[:5], EVERYWHERE)


def test_only_cells_near_the_maps_countries_are_kept(tmp_path: Path) -> None:
    # a square "Croatia" (15.0 to 15.9° E) and, east of it, a country outside the map ("Germany")
    square = {
        "type": "Polygon",
        "coordinates": [[[15.0, 44.0], [15.9, 44.0], [15.9, 45.9], [15.0, 45.9], [15.0, 44.0]]],
    }
    other = {
        "type": "Polygon",
        "coordinates": [[[15.9, 44.0], [17.0, 44.0], [17.0, 45.9], [15.9, 45.9], [15.9, 44.0]]],
    }
    borders = tmp_path / "borders.geojson"
    features = [
        {"type": "Feature", "properties": {"ISO_A2_EH": code}, "geometry": g}
        for code, g in [("HR", square), ("DE", other)]
    ]
    borders.write_text(json.dumps({"type": "FeatureCollection", "features": features}))
    index = CountryIndex.from_geojson(borders, bbox=None, min_segment_m=1.0, coastal_tolerance_deg=0.01)
    area = heatflow.scope_area(index, frozenset({"HR"}))
    cells = heatflow.grid(lattice(), area)
    everywhere = heatflow.grid(lattice(), EVERYWHERE)
    assert cells and len(cells) < len(everywhere)
    assert all(15.0 - heatflow.CLIP_DEG <= lon <= 15.9 + heatflow.CLIP_DEG for lon, *_ in cells)
    assert any(lon > 15.9 for lon, *_ in cells), "a cell just beyond the border keeps its colour"
    assert {tuple(cell[:2]) for cell in cells} <= {tuple(cell[:2]) for cell in everywhere}
    with pytest.raises(GeothermalDataError, match="none of the map"):
        heatflow.scope_area(index, frozenset({"SI"}))


def test_the_real_borders_cover_every_country(tmp_path: Path) -> None:
    borders = Path(__file__).resolve().parents[1] / "data" / "reference" / "ne_10m_admin_0_countries.geojson"
    if not borders.exists():
        pytest.skip("Natural Earth borders not downloaded (the build fetches them)")
    from energymap import build

    area = heatflow.scope_area(build.load_index(borders, config.SCOPE_CODES), config.SCOPE_CODES)
    for lon, lat in [(10.87, 43.24), (20.14, 40.08), (9.75, 47.25), (21.63, 47.53), (14.5, 44.5)]:
        assert area.contains(
            box(lon, lat, lon, lat).centroid
        )  # Larderello, Albania, Austria, Hungary, Adriatic
    for lon, lat in [(11.5, 48.5), (23.9, 45.8), (22.9, 40.6)]:
        assert not area.contains(Point(lon, lat))  # Bavaria, Romania, Thessaloniki


def test_the_document_validates_and_publishes(tmp_path: Path) -> None:
    doc = geo_publish.document(load_sites(SITES), (lattice(), EVERYWHERE), NOW)
    geo_publish.validate(doc)
    assert doc["heatFlow"]["license"] == "CC-BY-4.0" and doc["sitesReviewed"] == "2026-12-08"
    store = tmp_path / "bucket"
    from energymap.publish import DirectoryStore

    geo_publish.publish_geothermal(DirectoryStore(store), doc)
    assert json.loads((store / "geothermal" / "current.json").read_text())["version"] == 1
    with pytest.raises(GeothermalDataError):
        geo_publish.validate({**doc, "sites": []})


def test_cli_fetch_and_publish(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        geo_publish,
        "collect",
        lambda client, sites, paths, now: geo_publish.document(
            load_sites(sites), (lattice(), EVERYWHERE), now
        ),
    )
    assert (
        cli.main(["geothermal", "publish-dir", "--data-dir", str(tmp_path), "--out", str(tmp_path / "b")])
        == 1
    )
    assert cli.main(["geothermal", "fetch", "--data-dir", str(tmp_path), "--sites", str(SITES)]) == 0
    assert (
        cli.main(["geothermal", "publish-dir", "--data-dir", str(tmp_path), "--out", str(tmp_path / "b")])
        == 0
    )
    assert (tmp_path / "b" / "geothermal" / "current.json").exists()
