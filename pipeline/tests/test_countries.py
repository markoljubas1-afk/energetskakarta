from __future__ import annotations

import json
from pathlib import Path

import pytest
from shapely.geometry import LineString, box, mapping

from energymap.geo.countries import CountryDataError, CountryIndex, haversine_m, length_m


def test_haversine_one_degree_of_latitude() -> None:
    assert haversine_m(15.0, 45.0, 15.0, 46.0) == pytest.approx(111_195, rel=1e-3)


def test_length_of_line() -> None:
    assert length_m(LineString([(15.0, 45.0), (15.0, 45.5), (15.0, 46.0)])) == pytest.approx(
        111_195, rel=1e-3
    )


def test_point_inside_and_outside(index: CountryIndex) -> None:
    assert index.country_of_point(16.0, 45.5) == "HR"
    assert index.country_of_point(14.0, 45.5) == "SI"
    assert index.country_of_point(16.0, 44.9) == "HR"  # within coastal tolerance
    assert index.country_of_point(16.0, 44.0) is None  # far outside


def test_distance_to_a_named_country(index: CountryIndex) -> None:
    assert index.distance_deg("HR", 16.0, 45.5) == 0.0  # inside
    assert index.distance_deg("HR", 16.0, 44.5) == pytest.approx(0.5)  # at sea, south of the box
    assert index.distance_deg("HR", 14.0, 45.5) == pytest.approx(1.0)  # inside Slovenia, 1° west
    assert index.distance_deg("IT", 16.0, 45.5) is None  # not in the borders file
    assert index.is_in_or_near("HR", 16.0, 44.8) and not index.is_in_or_near("HR", 16.0, 44.5)


def test_kilometres_to_a_named_country(index: CountryIndex) -> None:
    assert index.distance_km("SI", 16.0, 45.5) == pytest.approx(1.0 * 111.32 * 0.7009, rel=0.01)  # 1° east
    assert index.distance_km("HR", 16.0, 44.5) == pytest.approx(55.6, rel=0.01)  # 0.5° south, at sea
    assert index.distance_km("HR", 16.0, 45.5) == 0.0
    assert index.distance_km("IT", 16.0, 45.5) is None


def test_bounds_of_the_scope(index: CountryIndex) -> None:
    assert index.bounds_of(["HR", "SI"]) == (13.0, 45.0, 17.0, 46.0)
    assert index.bounds_of(["HR", "XX"]) == (15.0, 45.0, 17.0, 46.0)  # an unknown code adds nothing
    assert index.bounds_of(["XX"]) is None


def test_border_point_is_deterministic(index: CountryIndex) -> None:
    assert index.country_of_point(15.0, 45.5) == "HR"  # on the SI/HR border: alphabetical


def test_interconnector_detected(index: CountryIndex) -> None:
    assert index.countries_of_line(LineString([(14.5, 45.5), (15.8, 45.5)])) == ("HR", "SI")


def test_border_hugging_line_is_domestic(index: CountryIndex) -> None:
    # ~160 m on the Slovenian side: generalised-border noise, not an interconnector
    assert index.countries_of_line(LineString([(14.998, 45.2), (15.3, 45.2)])) == ("HR",)


def test_submarine_cable_landfall_adds_nearest_country(index: CountryIndex) -> None:
    # starts in HR, ends just outside the polygon (sea) closest to HR's southern edge
    assert index.countries_of_line(LineString([(16.0, 45.5), (16.2, 44.9)])) == ("HR",)


def test_submarine_interconnector_between_landfalls(index: CountryIndex) -> None:
    # entirely at sea (south of both polygons), like an Adriatic HVDC cable: countries come from landfalls
    assert index.countries_of_line(LineString([(14.0, 44.9), (16.0, 44.9)])) == ("HR", "SI")


def test_short_line_uses_longest_share(index: CountryIndex) -> None:
    # 150 m entirely inside HR: below the threshold, but still assigned
    assert index.countries_of_line(LineString([(16.0, 45.5), (16.0019, 45.5)])) == ("HR",)


def test_invalid_iso_codes_are_ignored(index: CountryIndex) -> None:
    assert "-99" not in index.codes


def test_missing_file_raises(tmp_path: Path) -> None:
    with pytest.raises(CountryDataError):
        CountryIndex.from_geojson(
            tmp_path / "nope.geojson", bbox=None, min_segment_m=1, coastal_tolerance_deg=1
        )


def test_empty_bbox_raises(fixtures: Path) -> None:
    with pytest.raises(CountryDataError):
        CountryIndex.from_geojson(
            fixtures / "countries.geojson", bbox=(100, 0, 101, 1), min_segment_m=1, coastal_tolerance_deg=1
        )


@pytest.fixture
def exact_index(fixtures: Path) -> CountryIndex:
    """Croatia really begins at 15.1° up to 45.5° and at 14.9° above it, and reaches out over the sea."""
    area = box(15.1, 44.8, 17.0, 45.5).union(box(14.9, 45.5, 17.0, 46.0))
    return CountryIndex.from_geojson(
        fixtures / "countries.geojson",
        bbox=None,
        min_segment_m=500,
        coastal_tolerance_deg=0.25,
        exact=("HR", area),
    )


def test_the_exact_area_decides_for_points_on_land(exact_index: CountryIndex) -> None:
    assert exact_index.country_of_point(16.0, 45.5) == "HR"
    assert exact_index.country_of_point(14.5, 45.7) == "SI"
    assert exact_index.country_of_point(14.95, 45.7) == "HR"  # Slovenian by the generalised border
    assert exact_index.country_of_point(15.05, 45.2) == "SI"  # Croatian by it


def test_the_exact_area_says_nothing_at_sea(index: CountryIndex, exact_index: CountryIndex) -> None:
    # the first point is in the exact area, the others are not; all are south of both polygons
    for lon, lat in ((16.0, 44.9), (15.02, 44.95), (14.5, 44.9), (16.0, 44.0)):
        assert exact_index.country_of_point(lon, lat) == index.country_of_point(lon, lat)


def test_distances_keep_the_generalised_borders(exact_index: CountryIndex) -> None:
    assert exact_index.distance_km("HR", 15.05, 45.2) == 0.0


def test_an_exact_area_of_a_country_without_a_polygon_is_refused(fixtures: Path) -> None:
    with pytest.raises(CountryDataError, match="No polygon for AT"):
        CountryIndex.from_geojson(
            fixtures / "countries.geojson",
            bbox=None,
            min_segment_m=500,
            coastal_tolerance_deg=0.25,
            exact=("AT", box(15, 45, 16, 46)),
        )


def test_land_lost_at_a_tripoint_is_shared_between_the_neighbours(tmp_path: Path) -> None:
    # Croatia's northern strip is not Croatian; Slovenia borders its western half, Hungary the eastern
    polygons = {
        "HR": box(16.0, 46.0, 16.04, 46.02),
        "SI": box(16.0, 46.02, 16.02, 46.04),
        "HU": box(16.02, 46.02, 16.04, 46.04),
    }
    features = [
        {"type": "Feature", "properties": {"ISO_A2_EH": code}, "geometry": mapping(area)}
        for code, area in polygons.items()
    ]
    path = tmp_path / "borders.geojson"
    path.write_text(json.dumps({"type": "FeatureCollection", "features": features}), encoding="utf-8")
    index = CountryIndex.from_geojson(
        path,
        bbox=None,
        min_segment_m=500,
        coastal_tolerance_deg=0.1,
        exact=("HR", box(16.0, 46.0, 16.04, 46.01)),
    )
    along = LineString([(16.0, 46.015), (16.04, 46.015)])
    shares = index.line_shares(along)
    assert shares.get("HR", 0.0) == 0.0
    assert shares["SI"] == pytest.approx(length_m(along) / 2, rel=0.06)
    assert shares["HU"] == pytest.approx(length_m(along) / 2, rel=0.06)
    assert index.countries_of_line(LineString([(16.002, 46.03), (16.002, 46.011)])) == ("SI",)
    assert index.countries_of_line(LineString([(16.038, 46.03), (16.038, 46.011)])) == ("HU",)
