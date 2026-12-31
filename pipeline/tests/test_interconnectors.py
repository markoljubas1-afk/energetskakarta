"""A line split at the border is one interconnector, and one that cuts a corner is none."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from shapely.geometry import LineString, box

from energymap.geo.countries import CountryIndex
from energymap.interconnectors import join_at_borders
from energymap.schema import TransmissionLine

PROVENANCE = [
    {
        "source": "openstreetmap",
        "source_id": "way/1",
        "license": "ODbL-1.0",
        "retrieved_at": "2026-12-31T12:00:00Z",
    }
]
BORDER = (15.0, 45.5)  # between SI and HR in the fixture


def line(number: int, *points: tuple[float, float], index: CountryIndex, **changes: Any) -> TransmissionLine:
    route = LineString(points)
    countries = index.countries_of_line(route)
    record: dict[str, Any] = {
        "id": f"osm:way/{number}", "status": "operating", "operator": None, "provenance": PROVENANCE,
        "kind": "line", "voltages_kv": (400.0,), "circuits": None, "is_hvdc": False, "countries": countries,
        "is_interconnector": index.joins_countries(route, countries), "geometry": points,
    }  # fmt: skip
    return TransmissionLine.model_validate({**record, **changes})


def joined(index: CountryIndex, *lines: TransmissionLine) -> tuple[int, list[tuple[tuple[str, ...], bool]]]:
    found = {each.id: each for each in lines}
    marked = join_at_borders(found, index)
    return marked, [(each.countries, each.is_interconnector) for each in found.values()]


def test_two_halves_that_meet_at_the_border_are_interconnectors(index: CountryIndex) -> None:
    west, east = line(1, (14.5, 45.5), BORDER, index=index), line(2, BORDER, (15.5, 45.5), index=index)
    onward = line(3, (15.5, 45.5), (16.0, 45.5), index=index)
    assert (west.countries, east.countries) == (("SI",), ("HR",))
    assert joined(index, west, east, onward) == (
        2,
        [(("SI", "HR"), True), (("HR", "SI"), True), (("HR",), False)],
    )


def test_halves_that_meet_far_from_the_border_keep_what_they_are(index: CountryIndex) -> None:
    joint = (15.01, 45.5)  # 0.8 km into Croatia
    west, east = line(1, (14.5, 45.5), joint, index=index), line(2, joint, (15.5, 45.5), index=index)
    assert joined(index, west, east) == (0, [(("SI", "HR"), True), (("HR",), False)])


@pytest.mark.parametrize("change", [{"voltages_kv": (35.0,)}, {"voltages_kv": ()}, {"status": "planned"}])
def test_a_small_or_a_planned_line_does_not_go_on_with_it(
    index: CountryIndex, change: dict[str, Any]
) -> None:
    west = line(1, (14.5, 45.5), BORDER, index=index)
    east = line(2, BORDER, (15.5, 45.5), index=index, **change)
    assert joined(index, west, east) == (0, [(("SI",), False), (("HR",), False)])


def test_a_line_that_cuts_a_corner_joins_nothing(index: CountryIndex) -> None:
    corner = line(1, (14.95, 45.2), (15.05, 45.3), (14.95, 45.4), index=index)
    assert set(corner.countries) == {"HR", "SI"} and not corner.is_interconnector
    onward = line(2, (14.95, 45.4), (14.0, 45.4), index=index)
    marked, found = joined(index, corner, onward)
    assert marked == 0 and not any(interconnector for _, interconnector in found)
    assert found[1][0] == ("SI",)


def test_a_cable_between_two_coasts_joins_them(index: CountryIndex) -> None:
    cable = line(1, (14.0, 44.9), (16.0, 44.9), index=index)
    assert cable.countries == ("HR", "SI") and cable.is_interconnector


def test_the_exact_border_moves_land_for_lines_and_not_the_coast(fixtures: Path) -> None:
    """Croatia really begins at 15.1°, not 15°, and its exact area reaches 0.2° out over the sea."""
    index = CountryIndex.from_geojson(
        fixtures / "countries.geojson",
        bbox=None,
        min_segment_m=500,
        coastal_tolerance_deg=0.25,
        exact=("HR", box(15.1, 44.8, 17.0, 46.0)),
    )
    route = LineString([(14.5, 45.5), (15.05, 45.5)])
    assert index.countries_of_line(route) == ("SI",)
    whole = index.line_shares(LineString([(14.5, 45.5), (15.5, 45.5)]))
    assert whole["SI"] / whole["HR"] == pytest.approx(0.6 / 0.4, rel=0.01)
    assert index.line_shares(LineString([(16.0, 44.85), (16.5, 44.85)])) == {}  # at sea, as before
    assert index.border_km("HR", 15.05, 45.5) == pytest.approx(3.9, rel=0.02)
    assert index.distance_km("HR", 15.05, 45.5) == 0.0  # the tolerance for GEM is measured on these borders
