"""Lines that OpenStreetMap ends at the border and goes on with as another line on the other side.

A line is an interconnector when it leads from one country to another (CountryIndex.joins_countries). Mappers
often split one right at the border, and then neither half does: on 31 December 2026 the 400 kV line from
Žerjavinec to Hungary was two domestic ones. Two transmission lines that end in the same point near a border,
one in each country, are therefore both interconnectors, and each names the other's country too.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import MutableMapping

from energymap.geo.countries import CountryIndex
from energymap.schema import TransmissionLine

#: below it a line serves a district; two that meet near a border seldom carry power between countries
MIN_VOLTAGE_KV = 110.0
#: how far from the other country the common end may be. Along Croatia every such end was within 0.24 km.
MAX_DISTANCE_KM = 0.5


def _sides(line: TransmissionLine, end: tuple[float, float], index: CountryIndex) -> frozenset[str]:
    """The countries the line leads to: without one whose corner it only cuts."""
    if line.is_interconnector or len(line.countries) == 1:
        return frozenset(line.countries)
    return frozenset(filter(None, [index.country_of_point(*end)]))


def join_at_borders(lines: MutableMapping[str, TransmissionLine], index: CountryIndex) -> int:
    """Mark the halves, in place. Returns how many lines were not interconnectors before."""
    ends: dict[tuple[float, float], list[str]] = defaultdict(list)
    for key, line in lines.items():
        if (line.max_voltage_kv or 0.0) >= MIN_VOLTAGE_KV:
            for end in {line.geometry[0], line.geometry[-1]}:
                ends[end].append(key)

    # decided on the lines as they were, so a mark does not travel on from one line to the next
    found: dict[str, set[str]] = defaultdict(set)
    for end, keys in ends.items():
        if len(keys) < 2:
            continue
        sides = {key: _sides(lines[key], end, index) for key in keys}
        if len(frozenset().union(*sides.values())) < 2:
            continue
        for key in keys:
            others = [sides[k] for k in keys if k != key and lines[k].status is lines[key].status]
            for country in frozenset().union(*others) - sides[key]:
                away = index.border_km(country, *end)
                if away is not None and away <= MAX_DISTANCE_KM:
                    found[key].add(country)

    marked = 0
    for key, countries in found.items():
        line = lines[key]
        marked += not line.is_interconnector
        added = tuple(sorted(countries - set(line.countries)))
        # rebuilt through the constructor so the record is validated like any other
        lines[key] = TransmissionLine.model_validate(
            {**dict(line), "countries": (*line.countries, *added), "is_interconnector": True}
        )
    return marked
