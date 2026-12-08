"""Five-year projections against Eurostat's real answers of 2026-12-03 (CC BY 4.0).

The fixtures are the capacity (``nrg_inf_epcrw``) and production (``nrg_bal_peh``) answers of that day, from
2018, for hydro, pumped storage, wind and solar in the map's eight countries. Croatia's hydro capacity for
2024 is in them as Eurostat wrote it: an unflagged 0 beside 6,727 GWh produced.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest

from energymap import projections
from energymap.publish import MemoryStore

NOW = datetime(2026, 12, 3, 20, 0, tzinfo=UTC)
FIXTURES = Path(__file__).parent / "fixtures"
NO_PROJECTS = projections.KeptProjects(version=1, reviewed="2026-12-03", projects=())
#: ENTSO-E's battery capacity as energy/capacity.json carries it: Croatia 66 MW on 1 January 2026
ENTSOE = {
    "retrievedAt": "2026-11-27T22:31:30+00:00",
    "countries": {"HR": [{"year": 2025, "mw": {"solar": 450.0}}, {"year": 2026, "mw": {"battery": 66.0}}]},
}


def answer(name: str) -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads((FIXTURES / name).read_text(encoding="utf-8"))
    return loaded


def plant(technology: str, status: str, year: int | None, mw: float, country: str = "HR") -> dict[str, Any]:
    return {
        "properties": {
            "technology": technology,
            "status": status,
            "commissioningYear": year,
            "capacityMw": mw,
            "country": country,
            "id": f"{technology}-{year}-{mw}",
            "provenance": [{"license": "CC-BY-NC-4.0" if mw == 200 else "CC-BY-4.0", "source": "gem"}],
        }
    }


def build(
    plants: list[dict[str, Any]] | None = None, kept: projections.KeptProjects = NO_PROJECTS
) -> projections.Projections:
    return projections.projections_document(
        answer("eurostat_capacity_renewables.json"),
        answer("eurostat_generation_by_plant.json"),
        ENTSOE,
        plants or [],
        kept,
        "20261130T134045Z",
        NOW,
    )


def series(document: projections.Projections, geo: str, technology: str) -> projections.Series:
    return next(each for each in document.countries[geo] if each.technology == technology)


def test_croatian_solar_from_eurostat_with_its_trend_and_factor() -> None:
    solar = series(build(), "HR", "solar")
    assert (solar.start_year, solar.measured[-1].mw) == (2024, 901.8)
    # (901.8 - 138.3) / 3 years
    assert solar.trend_mw == 254.5
    assert solar.factor_years == [2022, 2023, 2024]
    assert solar.factor == pytest.approx(0.1238, abs=1e-4)
    assert [each.year for each in solar.years] == list(range(2025, 2032))
    last = solar.years[-1]
    assert last.mw.base == pytest.approx(901.8 + 7 * 254.5, abs=0.1)
    assert last.mw.conservative == pytest.approx(901.8 + 3.5 * 254.5, abs=0.1)
    assert last.mw.ambitious == last.mw.base
    # the year's average capacity times the factor: 2025 runs from 901.8 to 1156.3 MW
    assert solar.years[0].gwh is not None
    assert solar.years[0].gwh.base == pytest.approx(0.1238 * 8.76 * (901.8 + 1156.3) / 2, abs=1)


def test_a_zero_beside_production_is_a_missing_figure_and_hydro_is_without_pumping() -> None:
    hydro = series(build(), "HR", "hydro")
    assert hydro.start_year == 2023
    assert hydro.measured[-1].mw == 2189.9
    italy = series(build(), "IT", "hydro")
    # 23,293.974 MW of hydro less 3,969.55 MW of pure pumped storage
    assert italy.measured[-1].mw == 19324.4
    # Austria reports no pure pumped-storage capacity, so its pumped plants' production stays in as well
    austria = series(build(), "AT", "hydro")
    assert (austria.measured[-1].mw, austria.measured[-1].gwh) == (15186.3, 45707.1)


def test_dated_projects_add_to_the_ambitious_scenario_only() -> None:
    plants = [
        plant("solar", "construction", 2027, 100),
        plant("solar", "planned", 2029, 200),
        plant("solar", "planned", 2023, 40),  # late: counted from 2027, the horizon's first year
        plant("solar", "construction", 2026, 60),  # still being built in December 2026: late as well
        plant("solar", "planned", None, 5000),  # no year: not placed
        plant("solar", "planned", 2035, 5000),  # after the horizon
        plant("pumped_storage", "planned", 2028, 500),
        plant("solar", "operating", 2027, 999),
    ]
    solar = series(build(plants), "HR", "solar")
    assert solar.projects == projections.Projects(construction_mw=160, planned_mw=240, late_mw=100, count=4)
    extra = {each.year: each.mw.ambitious - each.mw.base for each in solar.years}
    # nothing is counted in a year that is already over
    assert extra[2025] == extra[2026] == 0
    assert extra[2027] == pytest.approx(100 + 60 + 0.75 * 40)
    assert extra[2031] == pytest.approx(160 + 0.75 * 240)
    # the licences the counted records carry, the non-commercial one included
    plants_source = build(plants).sources[3]
    assert plants_source.license == "CC-BY-4.0, CC-BY-NC-4.0"


def test_batteries_start_from_entsoe_and_grow_only_by_kept_projects() -> None:
    kept = projections.KeptProjects(
        version=1,
        reviewed="2026-12-03",
        projects=(
            projections.KeptProject(
                id="test-bess",
                name="Test battery",
                country="HR",
                technology="battery",
                mw=50,
                year=2028,
                status="construction",
                sources=("https://example.org/bess",),
            ),
        ),
    )
    document = build(kept=kept)
    battery = series(document, "HR", "battery")
    assert (battery.source, battery.start_year, battery.measured[-1].mw) == ("entsoe", 2025, 66.0)
    assert battery.factor is None and all(each.gwh is None for each in battery.years)
    assert {each.year: each.mw.ambitious for each in battery.years}[2028] == 116.0
    assert battery.years[-1].mw.base == 66.0
    # a country that reports no battery has none, rather than a zero
    assert "battery" not in {each.technology for each in document.countries["SI"]}


def test_the_document_round_trips_and_publishing_refuses_a_lost_series() -> None:
    document = build()
    assert document.horizon == (2027, 2031)
    assert projections.parse(projections.dump(document)) == document
    store = MemoryStore()
    projections.publish_projections(store, document)
    smaller = document.model_copy(
        update={"countries": {**document.countries, "HR": document.countries["HR"][:3]}}
    )
    with pytest.raises(projections.ProjectionsDataError, match="HR battery"):
        projections.publish_projections(store, smaller)
    projections.publish_projections(store, smaller, allow_drop=True)


def test_publishes_over_a_document_of_the_scope_before() -> None:
    """Faza AX: the bucket held eight countries when the scope grew to ten."""
    document = build()
    store = MemoryStore()
    before = projections.dump(document)
    for code in ("AL", "XK"):
        del before["countries"][code]
    store.put_bytes(projections.KEY, json.dumps(before).encode(), projections.META)
    with pytest.raises(projections.ProjectionsDataError, match="countries must be exactly"):
        projections.parse(before)
    projections.publish_projections(store, document)
    assert set(json.loads(store.objects[projections.KEY][0])["countries"]) == set(projections.GEOS)
    # a country of the old document that lost a series is still refused
    store.put_bytes(projections.KEY, json.dumps(before).encode(), projections.META)
    smaller = document.model_copy(
        update={"countries": {**document.countries, "HR": document.countries["HR"][:3]}}
    )
    with pytest.raises(projections.ProjectionsDataError, match="HR battery"):
        projections.publish_projections(store, smaller)


def test_a_country_without_recent_capacity_is_refused() -> None:
    capacity = answer("eurostat_capacity_renewables.json")
    index = capacity["dimension"]["geo"]["category"]["index"]
    capacity["dimension"]["geo"]["category"]["index"] = {
        ("XX" if geo == "ME" else geo): position for geo, position in index.items()
    }
    with pytest.raises(projections.ProjectionsDataError, match="ME solar"):
        projections.projections_document(
            capacity,
            answer("eurostat_generation_by_plant.json"),
            ENTSOE,
            [],
            NO_PROJECTS,
            "b",
            NOW,
        )


def test_the_kept_list_in_the_repository_is_valid(tmp_path: Path) -> None:
    projections.load_kept(Path(__file__).parents[2] / "overrides" / "projects.yaml")
    broken = tmp_path / "projects.yaml"
    broken.write_text(
        'version: 1\nreviewed: "2026-12-03"\nprojects:\n'
        "  - {id: a, name: Ab, country: DE, technology: battery, mw: 1, year: 2027, status: planned,"
        " sources: ['https://example.org']}\n",
        encoding="utf-8",
    )
    with pytest.raises(projections.ProjectionsDataError, match="not on the map"):
        projections.load_kept(broken)
