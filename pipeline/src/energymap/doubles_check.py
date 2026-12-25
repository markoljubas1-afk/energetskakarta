"""The build's list of plants that may be on the map twice, for a person to read: never a stop.

``conflate.suspected_doubles`` finds them and ``conflation.json`` keeps them. The same table goes to the
summary of the run and, every Monday, to one GitHub issue.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any


def _cell(text: object) -> str:
    """A name anyone can edit in OpenStreetMap, as plain text: in a code span GitHub neither notifies an
    @name nor follows a link; a bar would still end the cell."""
    words = " ".join(str(text or "-").replace("`", "'").split())
    return "`" + words.replace("|", "/") + "`"


def _mw(value: float | None) -> str:
    return "-" if value is None else f"{value:g}"


def to_markdown(rows: Sequence[Mapping[str, Any]]) -> str:
    lines = ["## Possible doubles on the map", ""]
    if not rows:
        return "\n".join([*lines, "None.", ""])
    lines += [
        f"{len(rows)} pairs, one record from Global Energy Monitor and one from OpenStreetMap or EMODnet, on "
        "the same spot or of the same name. A pair that is one plant goes under `force` (with EMODnet: "
        "`same`) in `overrides/conflation.yaml`, a pair that is two plants under `never`; either way it "
        "leaves this list.",
        "",
        "| Country | Source | GEM | MW | OpenStreetMap / EMODnet | MW | km | `osm` | `gem` |",
        "|---|---|---|--:|---|--:|--:|---|---|",
    ]
    lines += [
        f"| {row['country']} | {row['technology']} | {_cell(row['gemName'])} | {_mw(row['gemMw'])} "
        f"| {_cell(row['osmName'])} | {_mw(row['osmMw'])} | {row['distanceKm']} "
        f"| {_cell(row['osm'])} | {_cell(row['gem'])} |"
        for row in rows
    ]
    return "\n".join([*lines, ""])
