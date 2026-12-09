from __future__ import annotations

import math

from energymap.validate import Placed, check_bounds, check_counts


def test_first_build_only_checks_empty_layers() -> None:
    assert check_counts({"lines": 5, "plants": 0}, None, max_drop=0.1) == ["layer 'plants' is empty"]


def test_small_drop_is_accepted() -> None:
    assert check_counts({"lines": 95}, {"lines": 100}, max_drop=0.1) == []


def test_large_drop_is_rejected() -> None:
    problems = check_counts({"lines": 80}, {"lines": 100}, max_drop=0.1)
    assert len(problems) == 1 and "dropped from 100 to 80" in problems[0]


def test_large_drop_allowed_explicitly() -> None:
    assert check_counts({"lines": 80}, {"lines": 100}, max_drop=0.1, allow_drop=True) == []


def test_missing_layer_is_rejected() -> None:
    assert check_counts({"lines": 100}, {"lines": 100, "plants": 3}, max_drop=0.1) == [
        "layer 'plants' disappeared (was 3)"
    ]


def test_growth_is_fine() -> None:
    assert check_counts({"lines": 150}, {"lines": 100}, max_drop=0.1) == []


# Croatia as the box lon 15-17, lat 45-46; the distance a CountryIndex would give, without the file.
def croatia(code: str, lon: float, lat: float) -> float | None:
    if code != "HR":
        return None
    dx = max(15 - lon, 0.0, lon - 17)
    dy = max(45 - lat, 0.0, lat - 46)
    return math.hypot(dx, dy)


BBOX = (0.0, 30.0, 30.0, 55.0)


def bounds(**layers: list[Placed]) -> list[str]:
    return check_bounds(layers, croatia, tolerance_deg=1.0, bbox=BBOX)


def test_points_in_or_near_their_country_pass() -> None:
    assert bounds(plants=[
        Placed("osm:node/1", [(16.0, 45.5)], "HR"),  # inside
        Placed("emodnet:windfarms/1", [(16.0, 44.4)], "HR"),  # at sea, 0.6° off the coast
    ]) == []  # fmt: skip


def test_point_far_from_its_country_is_rejected() -> None:
    problems = bounds(plants=[Placed("emodnet:windfarms/218", [(16.0, 43.5)], "HR")])
    assert problems == [
        "layer 'plants' has 1 record(s) out of bounds: emodnet:windfarms/218 at (16.0, 43.5) is 1.50° from HR"
    ]


def test_swapped_coordinates_are_rejected() -> None:
    # L-068: a city with latitude and longitude swapped landed in Yemen
    problems = bounds(cities=[Placed("gcom:1", [(45.5, 16.0)], "HR")])
    assert len(problems) == 1 and "gcom:1 at (45.5, 16.0)" in problems[0]


def test_point_naming_an_unknown_country_is_rejected() -> None:
    problems = bounds(springs=[Placed("osm:node/7", [(16.0, 45.5)], "XX")])
    assert problems == [
        "layer 'springs' has 1 record(s) out of bounds: osm:node/7 at (16.0, 45.5) names unknown country XX"
    ]


def test_line_leaving_the_scope_but_not_the_map_passes() -> None:
    # BRUA: one OSM way from Hungary on through Romania, far from every country in scope
    assert bounds(pipelines=[Placed("osm:way/220422601", [(20.0, 46.3), (25.7, 44.4)])]) == []


def test_line_leaving_the_map_is_rejected() -> None:
    problems = bounds(lines=[Placed("osm:way/9", [(16.0, 45.5), (16.0, 60.0)])])
    assert problems == [
        "layer 'lines' has 1 record(s) out of bounds: osm:way/9 has (16.0, 60.0) outside the map"
    ]


def test_problems_name_a_few_records_and_count_all() -> None:
    far = [Placed(f"gem:{i}", [(16.0, 40.0)], "HR") for i in range(8)]
    (problem,) = check_bounds({"plants": far}, croatia, tolerance_deg=1.0, bbox=BBOX, examples=2)
    assert problem.startswith("layer 'plants' has 8 record(s) out of bounds: gem:0 ")
    assert "gem:1 " in problem and "gem:2 " not in problem


def test_every_layer_is_reported() -> None:
    problems = bounds(
        plants=[Placed("a", [(16.0, 40.0)], "HR")],
        lines=[Placed("b", [(16.0, 45.0), (40.0, 45.0)])],
        chargers=[Placed("c", [(16.0, 45.5)], "HR")],
    )
    assert [p.split(" has ")[0] for p in problems] == ["layer 'plants'", "layer 'lines'"]
