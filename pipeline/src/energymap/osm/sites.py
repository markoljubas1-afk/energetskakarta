"""Plants and substations mapped as a ``type=site`` relation: one place on the map for the whole site.

A site relation groups the parts of one installation (a wind farm's turbines, a hydro plant's dam and
powerhouse) without a geometry of its own. In OSM order relations come after the nodes and ways they
group, so the extract learns which members to look for in a first, relations-only pass
(:func:`collect_sites`), notes where those members are during its main pass (:meth:`SiteMembers.note`),
and places each relation when it reaches it (:meth:`SiteMembers.place`).

The place is the member nearest the middle of the members, counting only the generators when the site
has any: it always lies on a real part of the installation, never in the sea between turbines or on a
penstock in the mountains, as the plain middle of the members can.

A multipolygon with a part across the border is placed the same way (:meth:`SiteMembers.place_cut`): the
country's file does not hold that part, so the outline is never put together. Iron Gate II was lost so.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal

import osmium

from energymap.osm import tags as t

type MemberKey = tuple[Literal["n", "w", "r"], int]


@dataclass(frozen=True, slots=True)
class Placed:
    lon: float
    lat: float


@dataclass(frozen=True, slots=True)
class Skipped:
    """Why a site does not become a place of its own; the extract counts it under this name."""

    reason: Literal["member_is_same_kind", "without_members"]


@dataclass(slots=True)
class SiteMembers:
    """The members of a file's site relations, and what the main pass found out about them."""

    sites: dict[int, tuple[MemberKey, ...]] = field(default_factory=dict)
    # the outer ways of plants and substations mapped as a multipolygon
    outlines: dict[int, tuple[MemberKey, ...]] = field(default_factory=dict)
    # members that are an outline by themselves
    closed: set[MemberKey] = field(default_factory=set)
    # plants and substations mapped as a relation (multipolygon or site), for nested members
    relation_kinds: dict[int, t.Kind] = field(default_factory=dict)
    places: dict[MemberKey, tuple[float, float]] = field(default_factory=dict)
    kinds: dict[MemberKey, t.Kind] = field(default_factory=dict)
    generators: set[MemberKey] = field(default_factory=set)
    wanted: set[MemberKey] = field(default_factory=set)

    def note(self, obj: object) -> None:
        """Remember where a member is and what it is. Called for every node and way of the main pass,
        before anything looks at the tags: members the prefilter did not select arrive without them."""
        if isinstance(obj, osmium.osm.Node):
            key: MemberKey = ("n", obj.id)
            if key not in self.wanted or not obj.location.valid():
                return
            self.places[key] = (obj.location.lon, obj.location.lat)
        elif isinstance(obj, osmium.osm.Way):
            key = ("w", obj.id)
            if key not in self.wanted:
                return
            located = [(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
            if not located:
                return
            # a vertex, not the middle of the way: the place has to lie on the object
            self.places[key] = located[len(located) // 2]
            if obj.is_closed():
                self.closed.add(key)
        else:
            return
        tag_map = dict(obj.tags)
        if tag_map.get("power") == "generator":
            self.generators.add(key)
        cycle = t.lifecycle(tag_map)
        if cycle is not None:
            self.kinds[key] = cycle.kind

    def place(self, relation_id: int, kind: t.Kind) -> Placed | Skipped:
        members = self.sites.get(relation_id, ())
        same_kind = any(
            (self.relation_kinds.get(ref) if typ == "r" else self.kinds.get((typ, ref))) is kind
            for typ, ref in members
        )
        if same_kind:
            # the plant (or substation) is already on the map as that member; the site would repeat it
            return Skipped("member_is_same_kind")
        located = [key for key in members if key in self.places]
        generators = [key for key in located if key in self.generators]
        candidates = generators or located
        if not candidates:
            return Skipped("without_members")
        return self._nearest_the_middle(candidates)

    def place_cut(self, relation_id: int) -> Placed | None:
        """A place for a multipolygon that lost some of its parts to another country's file. None when all
        parts are here (it is drawn wrong); when no more than half are, for then it is the neighbour's (a
        Czech solar farm with a corner in Austria's file); and when those that are here are not whole
        outlines: a tunnel or a piece of a ring says little about where the plant is."""
        members = self.outlines.get(relation_id, ())
        here = [key for key in members if key in self.places]
        most = len(members) / 2 < len(here) < len(members)
        if not most or not self.closed.issuperset(here):
            return None
        return self._nearest_the_middle([key for key in here if key in self.generators] or here)

    def _nearest_the_middle(self, candidates: list[MemberKey]) -> Placed:
        points = [self.places[key] for key in candidates]
        mid_lon = sum(lon for lon, _ in points) / len(points)
        mid_lat = sum(lat for _, lat in points) / len(points)
        scale = math.cos(math.radians(mid_lat))
        lon, lat = min(points, key=lambda p: ((p[0] - mid_lon) * scale) ** 2 + (p[1] - mid_lat) ** 2)
        return Placed(lon=lon, lat=lat)


_POINT_KINDS = frozenset({t.Kind.PLANT, t.Kind.SUBSTATION})
_MEMBER_TYPES: dict[str, Literal["n", "w", "r"]] = {"n": "n", "w": "w", "r": "r"}


def collect_sites(path: Path) -> SiteMembers:
    """First pass, relations only: the site relations of plants and substations and their members."""
    found = SiteMembers()
    for rel in osmium.FileProcessor(str(path), osmium.osm.RELATION):
        if not isinstance(rel, osmium.osm.Relation):
            continue
        tag_map = dict(rel.tags)
        cycle = t.lifecycle(tag_map)
        if cycle is None or cycle.kind not in _POINT_KINDS:
            continue
        found.relation_kinds[rel.id] = cycle.kind
        if tag_map.get("type") == "multipolygon":
            outer: tuple[MemberKey, ...] = tuple(
                ("w", m.ref) for m in rel.members if m.type == "w" and m.role != "inner"
            )
            found.outlines[rel.id] = outer
            found.wanted.update(outer)
        if tag_map.get("type") != "site":
            continue
        members = tuple((_MEMBER_TYPES[m.type], m.ref) for m in rel.members if m.type in _MEMBER_TYPES)
        found.sites[rel.id] = members
        found.wanted.update(key for key in members if key[0] != "r")
    return found
