"""The map's capacity per country and source beside ENTSO-E's installed capacity: a warning, never a stop.

A plant counted twice, or read a thousand times too large, looks like a real plant on its own; only the sum
gives it away. In December 2026 the map had 996 MW too much hydro in Bosnia and Herzegovina and 802 MW too
much coal in Kosovo. The map may rightly hold less (small plants are missing) and in places more: ENTSO-E
leaves out plants below its reporting limit, and a dam on a border counts whole on the map. So every excess
is listed, and only one that the published build did not have is a warning.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from energymap.entsoe.installed import Year
from energymap.schema import Status, Technology

#: The map exceeds ENTSO-E when it is larger by both. In December 2026, before the corrections, the known
#: errors were 10 % (Montenegro's hydro, HE Trebinje I) to 62 % (Kosovo's coal) over, 100 to 1000 MW.
MIN_RATIO = 1.1
MIN_EXCESS_MW = 99.0

#: sources the two sides tell apart differently are compared as one
_GROUP = {Technology.LIGNITE: Technology.COAL, Technology.PUMPED_STORAGE: Technology.HYDRO}

Key = tuple[str, Technology]


def _group(technology: Technology) -> Technology:
    return _GROUP.get(technology, technology)


@dataclass(frozen=True, slots=True)
class Excess:
    country: str
    technology: Technology
    year: int
    map_mw: float
    published_mw: float | None
    entsoe_mw: float
    #: the published build was not over
    new: bool


def map_sums(features: Iterable[Mapping[str, Any]]) -> dict[Key, float]:
    """MW of the operating plants per country and source."""
    sums: defaultdict[Key, float] = defaultdict(float)
    for feature in features:
        plant = feature["properties"]
        if plant["status"] == Status.OPERATING and plant["capacityMw"] is not None:
            sums[plant["country"], _group(Technology(plant["technology"]))] += plant["capacityMw"]
    return dict(sums)


def _is_over(map_mw: float, entsoe_mw: float) -> bool:
    return map_mw >= entsoe_mw * MIN_RATIO and map_mw - entsoe_mw >= MIN_EXCESS_MW


def excesses(
    current: Mapping[Key, float],
    published: Mapping[Key, float] | None,
    installed: Mapping[str, Sequence[Year]],
) -> list[Excess]:
    """Where the map holds clearly more than ENTSO-E's last year, largest excess first."""
    rows = []
    for country, years in installed.items():
        last = max(years, key=lambda each: each.year)
        reported: defaultdict[Technology, float] = defaultdict(float)
        for technology, mw in last.mw.items():
            reported[_group(technology)] += mw
        for (code, technology), map_mw in current.items():
            if code != country or not _is_over(map_mw, reported[technology]):
                continue
            before = None if published is None else published.get((code, technology), 0.0)
            new = before is None or not _is_over(before, reported[technology])
            rows.append(Excess(code, technology, last.year, map_mw, before, reported[technology], new))
    return sorted(rows, key=lambda row: row.entsoe_mw - row.map_mw)


def to_markdown(rows: list[Excess]) -> str:
    lines = ["## Capacity: more on the map than on ENTSO-E", ""]
    if not rows:
        return "\n".join([*lines, "None.", ""])
    lines += [
        "| Country | Source | Map, MW | Published, MW | ENTSO-E, MW (year) | New |",
        "|---|---|--:|--:|--:|---|",
    ]
    for row in rows:
        before = "-" if row.published_mw is None else f"{row.published_mw:.0f}"
        lines.append(
            f"| {row.country} | {row.technology.value} | {row.map_mw:.0f} | {before} "
            f"| {row.entsoe_mw:.0f} ({row.year}) | {'**yes**' if row.new else ''} |"
        )
    return "\n".join([*lines, ""])


def github_warnings(rows: list[Excess]) -> list[str]:
    """GitHub Actions warnings, one per new excess."""
    return [
        f"::warning title=Capacity::{row.country} {row.technology.value}: {row.map_mw:.0f} MW on the map, "
        f"{row.entsoe_mw:.0f} MW on ENTSO-E. A plant counted twice or read wrong?"
        for row in rows
        if row.new
    ]
