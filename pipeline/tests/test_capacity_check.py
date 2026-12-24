from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from energymap.capacity_check import excesses, github_warnings, map_sums, to_markdown
from energymap.entsoe.installed import Installed, Year
from energymap.schema import Technology


def plant(country: str, technology: str, mw: float | None, status: str = "operating") -> dict[str, Any]:
    return {"properties": {"country": country, "technology": technology, "capacityMw": mw, "status": status}}


def installed(**countries: dict[Technology, float]) -> Installed:
    return Installed.model_construct(
        retrieved_at=datetime(2026, 12, 24, tzinfo=UTC),
        countries={
            # the last year counts, not the first
            code: [
                Year(year=2025, total=1, mw={Technology.HYDRO: 1}),
                Year(year=2026, total=round(sum(mw.values()), 1), mw=mw),
            ]
            for code, mw in countries.items()
        },
    )


ENTSOE = installed(
    BA={Technology.HYDRO: 1728.0, Technology.PUMPED_STORAGE: 420.0}, XK={Technology.LIGNITE: 1288.0}
)


def test_a_plant_counted_twice_is_a_warning() -> None:
    before = map_sums([plant("BA", "hydro", 2133), plant("XK", "lignite", 1290)])
    now = map_sums([plant("BA", "hydro", 2133), plant("XK", "lignite", 1290), plant("XK", "coal", 800)])
    [row] = excesses(now, before, ENTSOE)
    assert (row.country, row.technology, row.year, row.map_mw, row.new) == (
        "XK", Technology.COAL, 2026, 2090, True)  # fmt: skip
    [warning] = github_warnings([row])
    assert warning.startswith("::warning title=Capacity::XK coal: 2090 MW on the map, 1288 MW on ENTSO-E")
    assert "| XK | coal | 2090 | 1290 | 1288 (2026) | **yes** |" in to_markdown([row])


def test_an_excess_the_published_map_had_is_listed_without_a_warning() -> None:
    sums = map_sums([plant("BA", "hydro", 3144)])
    rows = excesses(sums, sums, ENTSOE)
    assert [row.new for row in rows] == [False] and github_warnings(rows) == []


def test_without_a_published_map_every_excess_is_new() -> None:
    [row] = excesses(map_sums([plant("BA", "hydro", 3144)]), None, ENTSOE)
    assert row.new and row.published_mw is None and "| - |" in to_markdown([row])


def test_small_differences_projects_and_unknown_capacity_do_not_count() -> None:
    sums = map_sums(
        [
            plant("BA", "hydro", 2200),  # 2 % over
            plant("BA", "wind", 98),  # not on ENTSO-E, small
            plant("BA", "hydro", 5000, "planned"),
            plant("BA", "hydro", None),
            plant("DE", "hydro", 9000),  # a country ENTSO-E's document does not have
        ]
    )
    assert excesses(sums, None, ENTSOE) == []
    assert "None." in to_markdown([])
