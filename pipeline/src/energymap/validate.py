"""Build gates: a build that fails these checks is never published."""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass

#: Degrees from a point to the named country, or None when that country is unknown.
DistanceToCountry = Callable[[str, float, float], float | None]


class BuildValidationError(RuntimeError):
    def __init__(self, problems: list[str]) -> None:
        super().__init__("Build rejected: " + "; ".join(problems))
        self.problems = problems


@dataclass(frozen=True, slots=True)
class Placed:
    """Where one record is, as the bounds check needs it.

    A point names its ``country`` and is checked against it. A line or pipeline has no ``country``: it
    may run on into a country outside the scope (BRUA into Romania), so only its coordinates are checked
    against the area the map shows."""

    id: str
    coordinates: Sequence[tuple[float, float]]
    country: str | None = None


def check_counts(
    current: Mapping[str, int],
    previous: Mapping[str, int] | None,
    *,
    max_drop: float,
    allow_drop: bool = False,
) -> list[str]:
    """Return every problem found; an empty list means the build may be published.

    Empty layers are always an error. A drop larger than ``max_drop`` versus the previous build is an
    error unless ``allow_drop`` is set (for example after a deliberate change to the filtering rules).
    """
    problems = [f"layer '{layer}' is empty" for layer, count in current.items() if count == 0]
    if previous is None or allow_drop:
        return problems
    for layer, before in previous.items():
        now = current.get(layer)
        if now is None:
            problems.append(f"layer '{layer}' disappeared (was {before})")
        elif before > 0 and (before - now) / before > max_drop:
            problems.append(
                f"layer '{layer}' dropped from {before} to {now} (more than {max_drop:.0%}); "
                "rerun with --allow-drop if this is intended"
            )
    return problems


def check_bounds(
    layers: Mapping[str, Iterable[Placed]],
    distance: DistanceToCountry,
    *,
    tolerance_deg: float,
    bbox: tuple[float, float, float, float],
    examples: int = 5,
) -> list[str]:
    """Return one problem per layer that has records out of bounds; an empty list means none.

    A point is out of bounds when it lies farther than ``tolerance_deg`` from its own country (or the
    country is unknown); a line when any coordinate lies outside ``bbox``. Swapped or mistyped
    coordinates land far from both, which is the error this catches (L-068)."""
    west, south, east, north = bbox
    problems: list[str] = []
    for layer, records in layers.items():
        found: list[str] = []
        total = 0
        for record in records:
            reason = _out_of_bounds(record, distance, tolerance_deg, west, south, east, north)
            if reason is not None:
                total += 1
                if len(found) < examples:
                    found.append(f"{record.id} {reason}")
        if total:
            problems.append(f"layer '{layer}' has {total} record(s) out of bounds: {'; '.join(found)}")
    return problems


def _out_of_bounds(
    record: Placed,
    distance: DistanceToCountry,
    tolerance_deg: float,
    west: float,
    south: float,
    east: float,
    north: float,
) -> str | None:
    if record.country is not None:
        lon, lat = record.coordinates[0]
        away = distance(record.country, lon, lat)
        if away is None:
            return f"at ({lon}, {lat}) names unknown country {record.country}"
        if away > tolerance_deg:
            return f"at ({lon}, {lat}) is {away:.2f}° from {record.country}"
        return None
    for lon, lat in record.coordinates:
        if not (west <= lon <= east and south <= lat <= north):
            return f"has ({lon}, {lat}) outside the map"
    return None
