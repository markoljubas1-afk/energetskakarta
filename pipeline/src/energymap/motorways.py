"""Where electric cars can charge along Croatia's motorways, by direction (``motorwaychargers.json``).

A driver can use only the rest areas on their own side, so the side is what must never be wrong. It is read
from one thing: the carriageway nearest to the station, over all motorways, must have the station on its right
(``side_of``). A station that fails this is left out and logged, never guessed.

The kilometres are worked out apart from the side: the pieces of one direction are joined into the
motorway's line, and both directions are measured along it (``axis_of``). A fault there can move a
kilometre figure, not put a station on the wrong side. A motorway whose line is not about as long as
``MOTORWAYS`` says is left out with a warning, since a changed tag in OpenStreetMap may have cut it short.

What counts as a stop: a rest area beside the road (``highway=services`` or ``rest_area``) with a station in
operation that is not private. Toll plazas carry the same tag and are not stops; stations in towns by an exit
are not either.

Read by a pass of its own over the Croatian extract only (``config.MOTORWAY_FILTER``). Neighbours use the
same numbers (Serbia's A3 goes on where Croatia's ends), and the country borders we have are drawn too roughly
to tell them apart: they put 2.8 km of Croatia's A10 in Bosnia. So the ways near Croatia are read, and each
motorway's line is cut at the places where the table says it starts and ends.
"""

from __future__ import annotations

import logging
import math
import re
from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from itertools import pairwise
from pathlib import Path
from typing import Any, Literal

import osmium
from shapely.geometry import LineString, Point, Polygon, box
from shapely.strtree import STRtree

from energymap.geo.countries import CountryIndex
from energymap.routes import distance_km
from energymap.schema import ChargingStation, Status

log = logging.getLogger(__name__)

MOTORWAY_CHARGERS_FILE = "motorwaychargers.json"
MOTORWAY_CHARGERS_VERSION = 1
COUNTRY = "HR"

type Place = tuple[float, float]
type Direction = Literal["end", "start"]
type Speed = Literal["fast", "slower", "unknown"]


@dataclass(frozen=True, slots=True)
class Motorway:
    """``start`` and ``end`` are how a driver names the two directions; ``start_at`` is where km 0 is."""

    ref: str
    start: str
    end: str
    start_at: Place
    end_at: Place
    km: float  # measured on OpenStreetMap's line on 2026-12-28, including the parts tagged as trunk


MOTORWAYS: tuple[Motorway, ...] = (
    Motorway("A1", "Zagreb", "Ploče", (15.9041, 45.7605), (17.4870, 43.1005), 484),
    Motorway("A2", "Macelj", "Zagreb", (15.8672, 46.2706), (15.8493, 45.7890), 60.6),
    # Serbia's motorway of the same number goes on from the crossing at Lipovac
    Motorway("A3", "Bregana", "Lipovac", (15.6949, 45.8450), (19.0939, 45.0485), 305.4),
    Motorway("A4", "Goričan", "Zagreb", (16.7009, 46.4120), (16.1310, 45.7999), 96.4),
    Motorway("A5", "Beli Manastir", "Svilaj", (18.5772, 45.8149), (18.3146, 45.1057), 88.7),
    Motorway("A6", "Bosiljevo", "Rijeka", (15.2670, 45.4088), (14.4694, 45.3400), 79.6),
    Motorway("A7", "Rupa", "Rijeka", (14.2800, 45.4871), (14.5903, 45.2659), 43.7),
    Motorway("A8", "Kanfanar", "Matulji", (13.8127, 45.1117), (14.3303, 45.3617), 64.3),
    Motorway("A9", "Umag", "Pula", (13.6204, 45.4532), (13.8920, 44.8866), 77.2),
    Motorway("A10", "Metković", "Ploče", (17.5664, 43.1230), (17.4810, 43.1530), 8.8),
    Motorway("A11", "Zagreb", "Sisak", (16.0059, 45.7536), (16.3172, 45.4993), 40.9),
)

#: Rest areas that both directions can turn off to. The motorway company's table says so ("oba smjera", read
#: on 2026-12-28); nothing on the map does. One that is not listed counts for its own side only.
#: https://www.hac.hr/hr/servisne-informacije/informacije-o-odmoristima?rests=1
#: Kvarner is another company's; the builder of its chargers says that both directions share it:
#: https://www.koncar.hr/en/references/ultra-fast-ev-charging-station-commissioned-kvarner-rest-area
BOTH_WAYS: Mapping[str, str] = {
    "way/168434869": "Vukova Gorica",
    "way/169699357": "Rašćane Gornje",
    "way/340747865": "Spačvanska šuma",
    "way/1473230821": "Kupjak",
    "way/1341358134": "Kvarner",
}

#: how far a line's length may be from the table's before the motorway is left out
LENGTH_TOLERANCE = 0.05
#: how far outside our simplified border a Croatian motorway may lie; 2.8 km was the most on 2026-12-28
_BORDER_KM = 4.0
#: a station further than this from every carriageway is not at a motorway's rest area
_REACH_KM = 0.45
#: a rest area begins beside the road; Rašćane Gornje is the furthest, 176 m. The petrol station by the exit
#: for Otočac carries the same tag 254 m away, and is reached only by leaving the motorway
_BESIDE_KM = 0.2
#: a station may stand just outside the outline of its rest area
_EDGE_KM = 0.06
#: some rest areas are only a point on the map
_POINT_KM = 0.35
#: stations this close on the same side are one stop
_SAME_STOP_KM = 0.8
#: a way that turns back this sharply is the other carriageway, not the continuation
_SHARPEST_TURN = math.radians(100)
_TOLL = re.compile(r"naplatn|cestarin|\btoll\b", re.IGNORECASE)
_SIDE_NAME = re.compile(r"\b(sjever|jug|istok|zapad)\b", re.IGNORECASE)
_COMPASS: Mapping[str, Place] = {"sjever": (0, 1), "jug": (0, -1), "istok": (1, 0), "zapad": (-1, 0)}


@dataclass(frozen=True, slots=True)
class Carriageway:
    """One OpenStreetMap way in the direction of travel; a two-way road is two of these."""

    refs: tuple[str, ...]
    nodes: tuple[int, ...]
    points: tuple[Place, ...]


@dataclass(frozen=True, slots=True)
class RestArea:
    id: str
    name: str | None
    outline: Polygon | Point  # in degrees
    toll: bool = False


@dataclass(frozen=True, slots=True)
class Roads:
    carriageways: tuple[Carriageway, ...]
    rest_areas: tuple[RestArea, ...]


@dataclass(slots=True)
class Stop:
    towards: Direction
    km: float
    name: str | None
    place: Place
    stations: list[ChargingStation] = field(default_factory=list)

    @property
    def speed(self) -> Speed:
        if any(s.fast for s in self.stations):
            return "fast"
        return "unknown" if any(s.fast is None for s in self.stations) else "slower"


# ---- reading


def _refs(tags: Mapping[str, str], known: frozenset[str]) -> tuple[str, ...]:
    return tuple(ref for part in tags.get("ref", "").split(";") if (ref := part.strip()) in known)


def _directions(tags: Mapping[str, str]) -> tuple[bool, bool]:
    """Whether the way may be driven as drawn, and backwards. A motorway without the tag is one-way."""
    oneway = tags.get("oneway", "yes" if tags.get("highway") == "motorway" else "no")
    return oneway != "-1", oneway in ("no", "-1")


def read_roads(path: Path, index: CountryIndex, motorways: Sequence[Motorway] = MOTORWAYS) -> Roads:
    """The carriageways in and next to Croatia and all rest areas of a prefiltered extract."""
    known = frozenset(m.ref for m in motorways)
    ways: list[Carriageway] = []
    areas: dict[str, RestArea] = {}

    def rest_area(kind: str, osm_id: int, tags: Mapping[str, str], outline: Polygon | Point) -> None:
        if not outline.is_empty:
            name = tags.get("name")
            toll = bool(_TOLL.search(name or "")) or tags.get("barrier") == "toll_booth"
            areas[f"{kind}/{osm_id}"] = RestArea(f"{kind}/{osm_id}", name, outline, toll)

    for obj in osmium.FileProcessor(str(path)).with_locations().with_areas():
        tags = dict(obj.tags)
        highway = tags.get("highway")
        if isinstance(obj, osmium.osm.Way) and highway in ("motorway", "trunk"):
            refs = _refs(tags, known)
            nodes = [(n.ref, (n.lon, n.lat)) for n in obj.nodes if n.location.valid()]
            if not refs or len(nodes) < 2:
                continue
            middle = nodes[len(nodes) // 2][1]
            from_croatia = index.distance_km(COUNTRY, *middle)
            if from_croatia is None or from_croatia > _BORDER_KM:
                continue
            as_drawn, backwards = _directions(tags)
            for wanted, order in ((as_drawn, nodes), (backwards, nodes[::-1])):
                if wanted:
                    ways.append(Carriageway(refs, tuple(n for n, _ in order), tuple(p for _, p in order)))
        elif highway in ("services", "rest_area"):
            if isinstance(obj, osmium.osm.Node):
                rest_area("node", obj.id, tags, Point(obj.lon, obj.lat))
            elif isinstance(obj, osmium.osm.Area):
                kind = "way" if obj.from_way() else "relation"
                # the outer rings are enough: nobody charges in a hole of a rest area
                rings = [[(n.lon, n.lat) for n in ring] for ring in obj.outer_rings()]
                largest = max((Polygon(ring) for ring in rings if len(ring) >= 4), key=lambda p: p.area)
                rest_area(kind, obj.orig_id(), tags, largest)
    return Roads(tuple(ways), tuple(areas.values()))


# ---- geometry; a flat map around one point is exact enough within a kilometre


def _offset(origin: Place, point: Place) -> Place:
    """``point`` in kilometres east and north of ``origin``."""
    east = distance_km((origin[0], origin[1]), (point[0], origin[1]))
    north = distance_km(origin, (origin[0], point[1]))
    return math.copysign(east, point[0] - origin[0]), math.copysign(north, point[1] - origin[1])


@dataclass(frozen=True, slots=True)
class _Foot:
    """The nearest point of a line: how far, how far along, which way it heads and what lies to the right."""

    away: float
    along: float
    heading: Place
    right: bool


def _foot(points: Sequence[Place], place: Place) -> _Foot | None:
    best: _Foot | None = None
    along = 0.0
    for a, b in pairwise(points):
        step = distance_km(a, b)
        if step == 0:
            continue
        (ax, ay), (bx, by) = _offset(place, a), _offset(place, b)
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
        away = math.hypot(ax + t * dx, ay + t * dy)
        if best is None or away < best.away:
            # the cross product of the heading and the way to the place: negative is to the right
            best = _Foot(away, along + t * step, (dx / step, dy / step), dx * -ay - dy * -ax < 0)
        along += step
    return best


def _heading(a: Place, b: Place) -> float:
    dx, dy = _offset(a, b)
    return math.atan2(dy, dx)


def _turn(before: Carriageway, after: Carriageway) -> float:
    change = _heading(*after.points[:2]) - _heading(*before.points[-2:])
    return abs(math.remainder(change, math.tau))


def _joined(ways: Sequence[Carriageway]) -> list[list[Place]]:
    """The ways joined end to end where they share a node, each to the straightest continuation."""
    starting = defaultdict(list)
    for i, way in enumerate(ways):
        starting[way.nodes[0]].append(i)
    joints = sorted(
        (turn, i, j)
        for i, way in enumerate(ways)
        for j in starting[way.nodes[-1]]
        if i != j and (turn := _turn(way, ways[j])) < _SHARPEST_TURN
    )
    following: dict[int, int] = {}
    followed: set[int] = set()
    for _, i, j in joints:
        if i not in following and j not in followed:
            following[i] = j
            followed.add(j)
    lines = []
    for first in (i for i in range(len(ways)) if i not in followed):
        line = list(ways[first].points)
        at = first
        while at in following:
            at = following[at]
            line += ways[at].points[1:]
        lines.append(line)
    return lines


def _length(points: Sequence[Place]) -> float:
    return sum(distance_km(a, b) for a, b in pairwise(points))


def axis_of(motorway: Motorway, ways: Sequence[Carriageway]) -> list[Place]:
    """The motorway's line from its start to its end, along the carriageways that lead there.

    Where OpenStreetMap leaves a gap (a stretch with another tag), the line goes straight across it. What lies
    beyond the start and the end is a neighbour's road with the same number, or a junction's."""
    toward = _offset(motorway.start_at, motorway.end_at)

    def progress(point: Place) -> float:
        x, y = _offset(motorway.start_at, point)
        return (x * toward[0] + y * toward[1]) / math.hypot(*toward)

    pieces = [p for p in _joined(ways) if progress(p[-1]) > progress(p[0])]
    kept: list[list[Place]] = []
    for piece in sorted(pieces, key=_length, reverse=True):
        middle = piece[len(piece) // 2]
        # a short piece beside a longer one is a second lane at a junction, not more motorway
        beside = any(
            other[0] == piece[0] or progress(other[0]) < progress(middle) < progress(other[-1])
            for other in kept
        )
        if not beside:
            kept.append(piece)
    kept.sort(key=lambda piece: progress(piece[0]))
    line = [point for piece in kept for point in piece]
    first, last = _foot(line, motorway.start_at), _foot(line, motorway.end_at)
    return _between(line, first.along, last.along) if first and last else []


def _between(points: Sequence[Place], from_km: float, to_km: float) -> list[Place]:
    """The part of a line between two distances along it."""
    part: list[Place] = []
    along = 0.0
    for a, b in pairwise(points):
        step = distance_km(a, b)
        if step and along + step >= from_km and along <= to_km:
            low, high = max(0.0, (from_km - along) / step), min(1.0, (to_km - along) / step)
            ends = [(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])) for t in (low, high)]
            part += ends if not part else ends[1:]
        along += step
    return part


def _corners(outline: Polygon | Point) -> list[Place]:
    line = outline.exterior if isinstance(outline, Polygon) else outline
    return [(c[0], c[1]) for c in line.coords]


class _Carriageways:
    """Finds the carriageway a place belongs to."""

    def __init__(self, ways: Sequence[Carriageway]) -> None:
        self._ways = ways
        self._tree = STRtree([LineString(way.points) for way in ways])

    def side_of(self, place: Place) -> tuple[Carriageway, _Foot] | None:
        """The nearest carriageway, if the place is on its right; of a two-way road, the right direction.

        None when nothing is near. ``ValueError`` when the place is to the left of its nearest carriageway."""
        lat = _REACH_KM / 111
        lon = lat / math.cos(math.radians(place[1]))
        near = [
            (way, foot)
            for i in self._tree.query(box(place[0] - lon, place[1] - lat, place[0] + lon, place[1] + lat))
            if (foot := _foot((way := self._ways[int(i)]).points, place)) and foot.away <= _REACH_KM
        ]
        if not near:
            return None
        closest = min(foot.away for _, foot in near)
        # both directions of a two-way road are equally near; a metre covers rounding
        for way, foot in near:
            if foot.away <= closest + 0.001 and foot.right:
                return way, foot
        raise ValueError("the station is on the left of the nearest carriageway")

    def beside(self, outline: Polygon | Point) -> bool:
        """Whether a rest area's outline comes up to a motorway."""
        corners = _corners(outline)
        reach = 2 * _BESIDE_KM / 111
        return any(
            (foot := _foot(self._ways[int(i)].points, corner)) and foot.away <= _BESIDE_KM
            for i in self._tree.query(outline.buffer(reach))
            for corner in corners
        )


# ---- stops


def _km_from(area: RestArea, place: Place) -> float:
    if area.outline.contains(Point(place)):
        return 0.0
    if isinstance(area.outline, Point):
        return distance_km(place, (area.outline.x, area.outline.y))
    foot = _foot(_corners(area.outline), place)
    return foot.away if foot else math.inf


def _rest_area_at(areas: Iterable[RestArea], place: Place) -> RestArea | None:
    """The rest area a station stands in; the one with a name when two are drawn over each other."""
    near = []
    for area in areas:
        km = _km_from(area, place)
        if km <= (_POINT_KM if isinstance(area.outline, Point) else _EDGE_KM):
            near.append((area.name is None, isinstance(area.outline, Point), round(km, 3), area.id, area))
    return min(near, key=lambda found: found[:4])[4] if near else None


def _name_contradicts(name: str | None, heading: Place) -> bool:
    """Whether "jug" in a rest area's name is not on the right-hand side of the direction found for it."""
    match = _SIDE_NAME.search(name or "")
    if match is None:
        return False
    east, north = _COMPASS[match.group(1).lower()]
    right = (heading[1], -heading[0])
    return right[0] * east + right[1] * north < -0.3


def stops_on(
    motorway: Motorway, axis: Sequence[Place], found: Iterable[tuple[ChargingStation, _Foot, RestArea]]
) -> list[Stop]:
    """The motorway's stops in both directions, by kilometre."""
    stops: list[Stop] = []
    placed = []
    for station, foot, area in found:
        on_axis = _foot(axis, station.location)
        # a neighbour's road with this number, beside a station of ours
        if on_axis is None or on_axis.away > _REACH_KM:
            continue
        ahead = foot.heading[0] * on_axis.heading[0] + foot.heading[1] * on_axis.heading[1] > 0
        towards: Direction = "end" if ahead else "start"
        both: tuple[Direction, ...] = ("end", "start") if area.id in BOTH_WAYS else (towards,)
        placed += [(way, on_axis.along, station.id, station, area, foot) for way in both]
    for towards, km, _, station, area, foot in sorted(placed, key=lambda p: p[:3]):
        if area.id not in BOTH_WAYS and _name_contradicts(area.name, foot.heading):
            log.warning(
                "rest area's name does not fit the side found for it",
                extra={"motorway": motorway.ref, "restArea": area.id, "restAreaName": area.name},
            )
        last = stops[-1] if stops else None
        if last and last.towards == towards and km - last.km <= _SAME_STOP_KM:
            last.stations.append(station)
            last.name = last.name or area.name
        else:
            stops.append(Stop(towards, km, area.name, station.location, [station]))
    return stops


def longest_without_fast(stops: Sequence[Stop], towards: Direction, length: float) -> dict[str, Any]:
    """The longest stretch in one direction without a station known to be fast.

    ``after`` and ``before`` are the fast stops at its ends in the order they are driven past, None at an
    end of the motorway; ``unknown`` are the stops within it whose speed nobody wrote down."""
    mine = [i for i, stop in enumerate(stops) if stop.towards == towards]
    fast = [i for i in mine if stops[i].speed == "fast"]
    ends: list[tuple[float, int | None]] = [(0.0, None), *((stops[i].km, i) for i in fast), (length, None)]
    (from_km, low), (to_km, high) = max(pairwise(ends), key=lambda pair: pair[1][0] - pair[0][0])
    after, before = (low, high) if towards == "end" else (high, low)
    unknown = [i for i in mine if from_km < stops[i].km < to_km and stops[i].speed == "unknown"]
    return {"km": round(to_km - from_km), "after": after, "before": before, "unknown": unknown}


def _stop_document(stop: Stop) -> dict[str, Any]:
    powers = [s.max_kw for s in stop.stations if s.max_kw is not None]
    return {
        "towards": stop.towards,
        "km": round(stop.km),
        "name": stop.name,
        "lon": round(stop.place[0], 5),
        "lat": round(stop.place[1], 5),
        "speed": stop.speed,
        "maxKw": max(powers, default=None),
        "operators": sorted({s.operator for s in stop.stations if s.operator}),
        "stations": sorted(s.id for s in stop.stations),
    }


def motorway_chargers(
    roads: Roads, chargers: Iterable[ChargingStation], motorways: Sequence[Motorway] = MOTORWAYS
) -> dict[str, Any] | None:
    """The file's content; None when no motorway could be measured."""
    usable = [
        c for c in chargers if c.country == COUNTRY and c.status is Status.OPERATING and c.access != "private"
    ]
    if not roads.carriageways:
        log.warning("no motorway found in the extract; the list of chargers along them is left out")
        return None
    sides = _Carriageways(roads.carriageways)
    found: dict[str, list[tuple[ChargingStation, _Foot, RestArea]]] = defaultdict(list)
    left_out: dict[str, list[str]] = defaultdict(list)
    for station in usable:
        try:
            side = sides.side_of(station.location)
        except ValueError:
            left_out["wrong side"].append(station.id)
            continue
        if side is None:
            continue
        # after the road: most stations are nowhere near one, and there are 1,300 rest areas to go through
        area = _rest_area_at(roads.rest_areas, station.location)
        if area is None or area.toll or not sides.beside(area.outline):
            left_out["toll plaza" if area and area.toll else "not at a rest area"].append(station.id)
            continue
        way, foot = side
        for ref in way.refs:
            found[ref].append((station, foot, area))
    if gone := sorted(BOTH_WAYS[i] for i in BOTH_WAYS.keys() - {area.id for area in roads.rest_areas}):
        log.warning(
            "rest areas for both directions are gone from OpenStreetMap; they count for one side only",
            extra={"restAreas": gone},
        )
    if left_out:
        log.info("chargers near a motorway left out of the list along it", extra={"stations": dict(left_out)})

    documents: list[dict[str, Any]] = []
    for motorway in motorways:
        axis = axis_of(motorway, [w for w in roads.carriageways if motorway.ref in w.refs])
        length = _length(axis)
        if abs(length - motorway.km) > motorway.km * LENGTH_TOLERANCE:
            log.warning(
                "motorway left out: its length in OpenStreetMap is not the expected one",
                extra={"motorway": motorway.ref, "km": round(length, 1), "expected": motorway.km},
            )
            continue
        stops = stops_on(motorway, axis, found[motorway.ref])
        documents.append(
            {
                "ref": motorway.ref,
                "start": motorway.start,
                "end": motorway.end,
                "km": round(length),
                "stops": [_stop_document(stop) for stop in stops],
                "longest": {
                    "end": longest_without_fast(stops, "end", length),
                    "start": longest_without_fast(stops, "start", length),
                },
            }
        )
    if not documents:
        return None
    sources = [source for station in usable for source in station.provenance]
    read = max((s.retrieved_at for s in sources if s.source == "openstreetmap"), default=None)
    by_hand = any(s.source == "manual" for s in sources)
    log.info(
        "chargers along motorways",
        extra={"motorways": len(documents), "stops": sum(len(d["stops"]) for d in documents)},
    )
    return {
        "version": MOTORWAY_CHARGERS_VERSION,
        "source": "openstreetmap",
        "license": "ODbL-1.0",
        "attribution": "© OpenStreetMap contributors" + ("; hand-kept list" if by_hand else ""),
        "readAt": read.isoformat() if read else None,
        "country": COUNTRY,
        "motorways": documents,
    }
