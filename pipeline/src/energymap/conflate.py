"""Merge Global Energy Monitor plants into OpenStreetMap plants.

Rules (tasks/todo.md, Faza 2):
* a pair is a candidate when the technology families agree, the plants are close enough and their
  statuses are compatible;
* a candidate is accepted when the names agree, or when the points are practically identical and one
  side has no name to compare, or (whatever the names) when the points are practically identical and the
  plants have the same status and capacity: the same plant under two names (Paks / Paksi Atomerőmű);
* a match by capacity alone ranks below every match by name, and is left for review when another plant
  on the other side fits it as well (two neighbouring solar parks of the same size);
* accepted pairs are matched one-to-one, best score first;
* OSM keeps the id and position, GEM provides capacity, status, year and operator;
* a solar record of GEM that found no match, has a generic name ("Pest solar project IV") and stands inside
  the outline of a farm in OpenStreetMap is that farm (``merge_outlined``): OSM's own capacity stays;
* near misses are reported for review and never merged automatically;
* manual overrides (force / never) are applied first and survive every update;
* a plant mapped as an OSM site relation that GEM did not match is left out when another plant of its
  family already stands within the matching radius (``leave_out_crowded_sites``): GEM's point for the
  same farm, a separately mapped area, or the parts of a site that groups several farms. The map is then
  never worse than without site relations; the cases are reported for a manual ``force`` decision. The
  check runs before matching too, so a site never takes the GEM match of a plant mapped apart beside it.
"""

from __future__ import annotations

import difflib
import logging
import re
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import yaml
from pydantic import ValidationError
from shapely.geometry import Point
from shapely.geometry.base import BaseGeometry
from shapely.strtree import STRtree

from energymap.added_plants import AddedPlant
from energymap.gem.normalize import GemPlant
from energymap.gem.towns import Town, town_of
from energymap.geo.countries import CountryIndex, haversine_m
from energymap.schema import LocationAccuracy, PowerPlant, Provenance, Status, Technology

log = logging.getLogger(__name__)

GEM_ID_PREFIX = "gem:"
#: added after the matching with GEM, so the decisions about it are applied later (``merge_same``)
EMODNET_ID_PREFIX = "emodnet:"

FAMILIES: dict[Technology, str] = {
    Technology.HYDRO: "hydro",
    Technology.PUMPED_STORAGE: "hydro",
    Technology.COAL: "coal",
    Technology.LIGNITE: "coal",
    Technology.GAS: "fossil",
    Technology.OIL: "fossil",
}

# Search radius in km. Wind and solar farms are large areas: the OSM point on their surface can be far
# from GEM's reference point. Approximate GEM locations get twice the radius.
RADIUS_KM: dict[Technology, float] = {Technology.WIND: 5.0, Technology.SOLAR: 3.0}
DEFAULT_RADIUS_KM = 2.0
SAME_SPOT_KM = 0.5
NAME_MATCH = 0.6
NAME_MATCH_UNKNOWN_TECH = 0.75
REVIEW_NAME_MIN = 0.3
#: two capacities are the same plant's when they differ by at most this share of the larger
CAPACITY_MATCH = 0.10

# A GEM plant's country (tasks/todo.md, "Zemlja GEM elektrane uz granicu"). Natural Earth 10m borders are
# generalised, so a plant on the border can fall a few hundred metres across it (Andau wind farm, Austria,
# into Hungary). Within this distance of the country GEM names, GEM's country stands. The farthest case
# where GEM was right measured 1.10 km, the nearest where the position was (HE Dubrovnik, Vas) 2.09 km.
BORDER_TOLERANCE_KM = 1.5
#: farther than this from the country GEM names, GEM's own point is wrong (Sindia, Sardinia, at a point
#: in Croatia) and the plant stays off the map
FAR_FROM_COUNTRY_KM = 25.0
#: (GEM's country, the position's) pairs where the position stands at any distance: GEM lists Kosovo's
#: plants under Serbia, the map shows Kosovo as its own (Faza AX)
POSITION_STANDS: frozenset[tuple[str, str]] = frozenset({("RS", "XK")})
#: below any match by name (whose score is never under -0.6)
_BY_CAPACITY_SCORE = -1.0

# Words that describe the kind of plant rather than name it, grouped by language.
_STOPWORD_GROUPS = (
    "he rhe hidroelektrana te termoelektrana to toplana te-to elektrana ve vjetroelektrana se suncana fne",
    "hidroelektrarna termoelektrarna elektrarna nek ne nuklearna vetrna solarna fotonaponska",
    "power plant station stations wind farm park solar pv photovoltaic hydro hydroelectric thermal",
    "nuclear gas coal pumped storage project phase unit hpp tpp npp chp ccgt",
    "centrale elettrica idroelettrica termoelettrica impianto parco eolico fotovoltaico",
    "kraftwerk windpark solarpark wasserkraftwerk pumpspeicherkraftwerk",
    "eromu naperomu szelpark vizeromu hoeromu",
    "i ii iii iv v doo d.o.o. spa s.p.a. srl ag gmbh kft zrt nyrt jsc ad",
)
STOPWORDS = frozenset(word for group in _STOPWORD_GROUPS for word in group.split(" "))


def normalize_name(name: str | None) -> list[str]:
    if not name:
        return []
    text = unicodedata.normalize("NFD", name.replace("đ", "d").replace("Đ", "D"))
    text = "".join(ch for ch in text if not unicodedata.combining(ch)).casefold()
    tokens = re.findall(r"[a-z0-9]+(?:[.-][a-z0-9]+)*\.?", text)
    return [t for t in tokens if t not in STOPWORDS and t.rstrip(".") not in STOPWORDS]


def name_similarity(a: str | None, b: str | None) -> float:
    """0..1; the better of token overlap and character similarity of the distinctive words."""
    left, right = normalize_name(a), normalize_name(b)
    if not left or not right:
        return 0.0
    overlap = len(set(left) & set(right)) / min(len(set(left)), len(set(right)))
    ratio = difflib.SequenceMatcher(None, " ".join(sorted(left)), " ".join(sorted(right))).ratio()
    return round(max(overlap, ratio), 3)


def _family(tech: Technology) -> str:
    return FAMILIES.get(tech, tech.value)


def compatible_status(osm: Status, gem: Status) -> bool:
    """An operating OSM plant only takes operating GEM data; OSM planned data is weak and yields to GEM."""
    return gem is Status.OPERATING if osm is Status.OPERATING else True


def radius_km(gem: GemPlant) -> float:
    base = RADIUS_KM.get(gem.technology, DEFAULT_RADIUS_KM)
    return base * 2 if gem.approximate else base


def same_capacity(a: float | None, b: float | None) -> bool:
    if a is None or b is None or a <= 0 or b <= 0:
        return False
    return abs(a - b) <= CAPACITY_MATCH * max(a, b)


@dataclass(frozen=True, slots=True)
class Candidate:
    osm_id: str
    gem_key: str
    distance_km: float
    name_similarity: float
    accepted: bool
    score: float
    #: accepted on position, status and capacity only: the names do not agree
    by_capacity: bool = False


#: GEM names these after the nearest town, so an incinerator or a substation of the same town agrees by name
_NAMED_BY_TOWN = frozenset({Technology.SOLAR, Technology.WIND})


def evaluate(osm: PowerPlant, gem: GemPlant) -> Candidate | None:
    """None when the pair is not even worth reporting."""
    unknown_tech = Technology.OTHER in (osm.technology, gem.technology)
    if not unknown_tech and _family(osm.technology) != _family(gem.technology):
        return None
    if not compatible_status(osm.status, gem.status):
        return None
    distance = haversine_m(osm.location[0], osm.location[1], gem.longitude, gem.latitude) / 1000
    limit = radius_km(gem)
    if distance > 2 * limit:
        return None
    similarity = name_similarity(osm.name, gem.name)
    threshold = NAME_MATCH_UNKNOWN_TECH if unknown_tech else NAME_MATCH
    same_spot_unnamed = distance <= SAME_SPOT_KM and not unknown_tech and not normalize_name(osm.name)
    accepted = distance <= limit and (similarity >= threshold or same_spot_unnamed)
    if osm.technology is Technology.OTHER and gem.technology in _NAMED_BY_TOWN:
        accepted = False  # a person decides: all three such joins of December 2026 were wrong
    if (
        not accepted
        and not unknown_tech
        and distance <= SAME_SPOT_KM
        and osm.status == gem.status
        and same_capacity(osm.capacity_mw, gem.capacity_mw)
    ):
        score = _BY_CAPACITY_SCORE - 0.1 * distance / SAME_SPOT_KM
        return Candidate(osm.id, gem.key, round(distance, 3), similarity, True, round(score, 3), True)
    if not accepted and similarity < REVIEW_NAME_MIN and distance > SAME_SPOT_KM:
        return None
    score = similarity - 0.3 * min(distance / limit, 2.0) + (0.2 if osm.status == gem.status else 0.0)
    return Candidate(osm.id, gem.key, round(distance, 3), similarity, accepted, round(score, 3))


#: Plants that may be mapped in pieces under one name: their pieces are not doubles of one another.
_IN_PIECES = frozenset({Technology.SOLAR, Technology.WIND, Technology.BATTERY})
#: two records of one plant in OpenStreetMap measured at most 0.15 km apart (December 2026)
DOUBLE_KM = 0.2
#: what GEM calls a solar farm it found on satellite pictures and knows no name of
_GENERIC_SOLAR = re.compile(r" solar project( [IVXLC]+)?$")
_ROMAN = frozenset({"i", "ii", "iii", "iv", "v"})


def _full_name(name: str | None) -> frozenset[str]:
    """The distinctive words with the numerals ``normalize_name`` drops: Ozalj I and II are two plants."""
    words = normalize_name(name)
    if not words:
        return frozenset()
    return frozenset(words) | (_ROMAN & set(re.findall(r"[a-z]+", (name or "").casefold())))


def _is_double(a: PowerPlant, b: PowerPlant) -> bool:
    if a.technology in _IN_PIECES or _family(a.technology) != _family(b.technology) or a.status != b.status:
        return False
    both_known = a.capacity_mw is not None and b.capacity_mw is not None
    if both_known and not same_capacity(a.capacity_mw, b.capacity_mw):
        return False
    name = _full_name(a.name)
    return (
        bool(name)
        and name == _full_name(b.name)
        and haversine_m(*a.location, *b.location) <= DOUBLE_KM * 1000
    )


def _has_gem(plant: PowerPlant) -> bool:
    return any(source.source == "gem" for source in plant.provenance)


def _absorb(kept: PowerPlant, double: PowerPlant) -> PowerPlant:
    """``kept`` with what only ``double`` knew, and with its source: its old page is sent on by it."""
    missing = {
        field_name: getattr(double, field_name)
        for field_name in ("capacity_mw", "commissioning_year", "operator", "wikidata", "wikipedia")
        if getattr(kept, field_name) is None
    }
    if kept.status is Status.PLANNED and kept.planned_phase is None:
        missing["planned_phase"] = double.planned_phase
    return PowerPlant.model_validate(
        {**dict(kept), **missing, "provenance": (*kept.provenance, *double.provenance)}
    )


def _merge(plants: dict[str, PowerPlant], kept: PowerPlant, double: PowerPlant) -> dict[str, Any]:
    plants[kept.id] = _absorb(plants[kept.id], double)
    del plants[double.id]
    for part in [p for p in plants.values() if p.expansion_of == double.id]:
        plants[part.id] = part.model_copy(update={"expansion_of": kept.id})
    return {"kept": kept.id, "keptName": kept.name, "double": double.id, "doubleName": double.name}


def merge_same(
    plants: dict[str, PowerPlant], same: Iterable[tuple[str, str]]
) -> tuple[list[dict[str, Any]], list[dict[str, str]]]:
    """Merge (in place) the pairs decided by hand, (kept, double). Returns a report row per merged record, and
    one per pair that no longer applies."""
    rows: list[dict[str, Any]] = []
    unused: list[dict[str, str]] = []
    for kept_id, double_id in sorted(same):
        # an OpenStreetMap record that found its GEM plant is no double; one that is only GEM's can be
        if (
            kept_id in plants
            and double_id in plants
            and (double_id.startswith(GEM_ID_PREFIX) or not _has_gem(plants[double_id]))
        ):
            rows.append(_merge(plants, plants[kept_id], plants[double_id]))
        else:
            unused.append({"kind": "same", "keep": kept_id, "double": double_id})
    return rows, unused


def merge_doubles(plants: dict[str, PowerPlant]) -> list[dict[str, Any]]:
    """Merge (in place) plants OpenStreetMap has twice, typically the building and the whole site. Returns a
    report row per merged record. The record with a GEM source stays, then one with a capacity."""
    rows: list[dict[str, Any]] = []
    candidates = sorted(
        (p for p in plants.values() if p.id.startswith("osm:") and p.name and p.technology not in _IN_PIECES),
        key=lambda p: (not _has_gem(p), p.capacity_mw is None, p.id),
    )
    # a cell of 0.01 degrees is several times DOUBLE_KM wide in this region
    grid: defaultdict[tuple[int, int], list[PowerPlant]] = defaultdict(list)
    for plant in candidates:
        x, y = int(plant.location[0] // 0.01), int(plant.location[1] // 0.01)
        near = (p for dx in (-1, 0, 1) for dy in (-1, 0, 1) for p in grid.get((x + dx, y + dy), ()))
        kept = next((p for p in near if _is_double(p, plant)), None)
        if kept is None or _has_gem(plant):
            grid[x, y].append(plant)
        else:
            rows.append(_merge(plants, kept, plant))
    return rows


def merge_outlined(
    plants: dict[str, PowerPlant], outlines: Mapping[str, BaseGeometry], never: frozenset[tuple[str, str]]
) -> list[dict[str, Any]]:
    """Merge (in place) GEM's nameless solar farms into the OpenStreetMap farm whose outline they stand in.
    Returns a report row per merged record. GEM estimates their capacity from pictures, on the high side, so
    OpenStreetMap's stays where it has one. The outline must hold no other record of GEM's; a farm that
    already has its GEM record takes a second one only when the capacity is the same."""
    ids = [key for key in outlines if key in plants]
    tree = STRtree([outlines[key] for key in ids])
    inside: defaultdict[str, list[PowerPlant]] = defaultdict(list)
    for plant in plants.values():
        if (
            plant.id.startswith(GEM_ID_PREFIX)
            and plant.technology is Technology.SOLAR
            and plant.location_accuracy is LocationAccuracy.EXACT
        ):
            for i in tree.query(Point(plant.location), predicate="intersects"):
                inside[ids[int(i)]].append(plant)
    rows: list[dict[str, Any]] = []
    for key, found in sorted(inside.items()):
        farm, record = plants[key], found[0]
        if (
            len(found) == 1
            and record.id in plants  # outlines that overlap: the first one took it
            and record.operator is None
            and _GENERIC_SOLAR.search(record.name or "")
            and record.status == farm.status
            and (key, record.id.removeprefix(GEM_ID_PREFIX)) not in never
            and (not _has_gem(farm) or same_capacity(farm.capacity_mw, record.capacity_mw))
        ):
            rows.append(_merge(plants, farm, record))
    return rows


def _at_sea(pair: tuple[str, str]) -> bool:
    return any(record.startswith(EMODNET_ID_PREFIX) for record in pair)


class OverridesError(ValueError):
    """The overrides file is not valid."""


@dataclass(frozen=True, slots=True)
class KnownCapacity:
    """The capacity of a plant on the map as its owner gives it, where the sources have it wrong; or its
    technology, status, name or place, when that is what is wrong."""

    plant: str
    source: str
    mw: float | None = None
    #: the year it started, when the one of the sources is another phase's
    year: int | None = None
    #: ``year: null``: the year of the sources has been overtaken, and no other is known
    no_year: bool = False
    technology: Technology | None = None
    #: ``operating`` or ``construction``: GEM still has the plant one step or more behind
    status: Status | None = None
    #: the plant's own name, where GEM has only its county ("Osijek-Baranja County solar project III")
    name: str | None = None
    #: [longitude, latitude], where GEM has only the region
    location: tuple[float, float] | None = None
    #: the OpenStreetMap object the place was read from (one of the turbines, say); always with ``location``
    osm: str | None = None


@dataclass(frozen=True, slots=True)
class PlantPart:
    id: str
    name: str
    country: str
    mw: float
    location: tuple[float, float]


@dataclass(frozen=True, slots=True)
class SplitPlant:
    """One plant whose units work for two countries, each connected to its own grid: a record per unit. The
    first part keeps the plant's id and page."""

    #: the id of GEM's record; the plant is found by it also when it was matched to one of OpenStreetMap
    plant: str
    source: str
    #: the OpenStreetMap object the parts' positions are read from
    osm: str
    parts: tuple[PlantPart, ...]


@dataclass(frozen=True, slots=True)
class Overrides:
    force: frozenset[tuple[str, str]] = frozenset()
    never: frozenset[tuple[str, str]] = frozenset()
    #: (kept, double): two records of one plant in OpenStreetMap ("osm:way/1") or in GEM ("gem:L1…:operating")
    same: frozenset[tuple[str, str]] = frozenset()
    #: the same with a record of EMODnet, from the same list
    same_at_sea: frozenset[tuple[str, str]] = frozenset()
    #: (OpenStreetMap id, public source): plants still tagged as running that do not run
    closed: frozenset[tuple[str, str]] = frozenset()
    #: (GEM plant key, public source): the same, for plants GEM lists as running
    closed_gem: frozenset[tuple[str, str]] = frozenset()
    #: (lat, lon) that GEM gives to plants it knows only the country of: the middle of the country
    nowhere: frozenset[tuple[float, float]] = frozenset()
    capacity: tuple[KnownCapacity, ...] = ()
    split: tuple[SplitPlant, ...] = ()
    #: plants no source has yet, added after everything else (``add_plants``)
    added: tuple[AddedPlant, ...] = ()

    @classmethod
    def load(cls, path: Path | None) -> Overrides:
        """YAML with ``force`` and ``never`` lists of ``{osm: <osm id>, gem: <GEM location>:<status>}`` and a
        ``same`` list of ``{keep: <record id>, double: <record id>}``, a ``closed`` list of
        ``{osm: <osm id>, source: <https link>}`` (or ``gem`` in place of ``osm``), a ``nowhere`` list of
        ``{lat, lon}`` and a ``capacity``
        list of ``{plant: <record id>, mw, source: <https link>}``, with a ``year`` or ``technology`` if that
        is wrong too; an entry may also have only the ``technology``, ``status: operating``, the
        ``name`` or the ``location: [lon, lat]``, which needs the ``osm`` id it was read from. A ``split``
        list has ``{plant: <GEM record id>, source: <https link>, osm: <osm id>,
        parts: [{id, name, country, mw, lon, lat}, …]}``. The ``added`` list is described by
        ``added_plants.AddedPlant``."""
        if path is None or not path.exists():
            return cls()
        try:
            data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        except yaml.YAMLError as exc:
            raise OverridesError(f"{path}: not valid YAML: {exc}") from exc
        if not isinstance(data, dict):
            raise OverridesError(
                f"{path}: expected a mapping with 'force', 'never', 'same', 'closed', 'nowhere', "
                "'capacity', 'split' and/or 'added'"
            )

        def pairs(name: str, first: str = "osm", second: str = "gem") -> frozenset[tuple[str, str]]:
            items = data.get(name) or []
            if not isinstance(items, list):
                raise OverridesError(f"{path}: '{name}' must be a list")
            result = set()
            for item in items:
                if not (
                    isinstance(item, dict)
                    and isinstance(item.get(first), str)
                    and isinstance(item.get(second), str)
                ):
                    raise OverridesError(
                        f"{path}: every '{name}' entry needs string '{first}' and '{second}' keys: {item!r}"
                    )
                result.add((item[first], item[second]))
            return frozenset(result)

        def shut(name: str) -> tuple[frozenset[tuple[str, str]], frozenset[tuple[str, str]]]:
            """(OpenStreetMap, GEM): each entry names its plant in one of the two."""
            items = data.get(name) or []
            if not isinstance(items, list):
                raise OverridesError(f"{path}: '{name}' must be a list")
            found: dict[str, set[tuple[str, str]]] = {"osm": set(), "gem": set()}
            for item in items:
                kinds = [kind for kind in found if isinstance(item, dict) and kind in item]
                if (
                    len(kinds) != 1
                    or not isinstance(item[kinds[0]], str)
                    or not isinstance(item.get("source"), str)
                ):
                    raise OverridesError(
                        f"{path}: every '{name}' entry needs a string 'source' and "
                        f"either 'osm' or 'gem': {item!r}"
                    )
                found[kinds[0]].add((item[kinds[0]], item["source"]))
            return frozenset(found["osm"]), frozenset(found["gem"])

        def points(name: str) -> frozenset[tuple[float, float]]:
            items = data.get(name) or []
            if not isinstance(items, list):
                raise OverridesError(f"{path}: '{name}' must be a list")
            result = set()
            for item in items:
                if not (
                    isinstance(item, dict)
                    and isinstance(item.get("lat"), float)
                    and isinstance(item.get("lon"), float)
                ):
                    raise OverridesError(
                        f"{path}: every '{name}' entry needs decimal 'lat' and 'lon': {item!r}"
                    )
                result.add((item["lat"], item["lon"]))
            return frozenset(result)

        def capacities(name: str) -> tuple[KnownCapacity, ...]:
            items = data.get(name) or []
            if not isinstance(items, list):
                raise OverridesError(f"{path}: '{name}' must be a list")
            result: dict[str, KnownCapacity] = {}
            for item in items:
                entry = item if isinstance(item, dict) else {}
                plant, mw, source, year = (entry.get(key) for key in ("plant", "mw", "source", "year"))
                kind, status, own_name = (entry.get(key) for key in ("technology", "status", "name"))
                no_year = "year" in entry and year is None
                place, read_from = entry.get("location"), entry.get("osm")
                location = (
                    (place[0], place[1])
                    if isinstance(place, list)
                    and len(place) == 2
                    and all(type(x) is float for x in place)
                    and abs(place[0]) <= 180
                    and abs(place[1]) <= 90
                    and isinstance(read_from, str)
                    and read_from.startswith("osm:")
                    else None
                )
                if (
                    not isinstance(plant, str)
                    or (location is None and (place is not None or read_from is not None))
                    or (
                        mw is None
                        and kind is None
                        and status is None
                        and own_name is None
                        and not no_year
                        and location is None
                    )
                    or isinstance(mw, bool)
                    or not isinstance(mw, (int, float, type(None)))
                    or not (mw is None or 0 < mw < float("inf"))
                    or not (kind is None or kind in list(Technology))
                    or status not in (None, Status.OPERATING.value, Status.CONSTRUCTION.value)
                    or not isinstance(source, str)
                    or not source.startswith("https://")
                    or not (year is None or type(year) is int)
                    or not (own_name is None or (isinstance(own_name, str) and own_name.strip()))
                    or not entry.keys()
                    <= {"plant", "mw", "source", "year", "technology", "status", "name", "location", "osm"}
                ):
                    raise OverridesError(
                        f"{path}: every '{name}' entry needs a 'plant', its 'mw' above 0 or a known "
                        f"'technology' or the 'status' operating or construction or its 'name' or "
                        f"'year: null' or its 'location' [lon, lat] with the 'osm' id it is from, "
                        f"an https link as its 'source' and at most a 'year': {item!r}"
                    )
                if plant in result:
                    raise OverridesError(f"{path}: '{name}' has {plant} twice")
                result[plant] = KnownCapacity(
                    plant,
                    source,
                    None if mw is None else float(mw),
                    year,
                    no_year,
                    None if kind is None else Technology(kind),
                    None if status is None else Status(status),
                    None if own_name is None else own_name.strip(),
                    location,
                    read_from,
                )
            return tuple(result.values())

        def splits(name: str) -> tuple[SplitPlant, ...]:
            items = data.get(name) or []
            if not isinstance(items, list):
                raise OverridesError(f"{path}: '{name}' must be a list")
            result: list[SplitPlant] = []
            for item in items:
                try:
                    split = SplitPlant(
                        plant=item["plant"],
                        source=item["source"],
                        osm=item["osm"],
                        parts=tuple(
                            PlantPart(
                                id=part["id"],
                                name=part["name"],
                                country=part["country"],
                                mw=float(part["mw"]),
                                location=(float(part["lon"]), float(part["lat"])),
                            )
                            for part in item["parts"]
                        ),
                    )
                    ids = [part.id for part in split.parts]
                    valid = (
                        split.source.startswith("https://")
                        and split.osm.startswith("osm:")
                        and len(ids) > 1
                        and len(set(ids)) == len(ids)
                        and ids[0] == split.plant
                        and all(each.startswith(GEM_ID_PREFIX) for each in ids)
                        and all(0 < part.mw < float("inf") for part in split.parts)
                    )
                except (KeyError, TypeError, ValueError, AttributeError) as exc:
                    raise OverridesError(f"{path}: '{name}' entry is not complete: {item!r}") from exc
                if not valid:
                    raise OverridesError(
                        f"{path}: every '{name}' entry needs an https 'source', an 'osm' id and two or more "
                        f"'parts' with ids of their own and 'mw' above 0, the plant's id first: {item!r}"
                    )
                result.append(split)
            return tuple(result)

        def additions(name: str) -> tuple[AddedPlant, ...]:
            items = data.get(name) or []
            if not isinstance(items, list):
                raise OverridesError(f"{path}: '{name}' must be a list")
            try:
                plants = tuple(AddedPlant.model_validate(item) for item in items)
            except ValidationError as exc:
                raise OverridesError(f"{path}: '{name}': {exc}") from exc
            if twice := sorted(slug for slug, n in Counter(plant.id for plant in plants).items() if n > 1):
                raise OverridesError(f"{path}: '{name}' has {twice} twice")
            return plants

        unknown = set(data) - {"force", "never", "same", "closed", "nowhere", "capacity", "split", "added"}
        if unknown:
            raise OverridesError(f"{path}: unknown keys {sorted(unknown)}")
        closed, closed_gem = shut("closed")
        for plant_id, source in closed | closed_gem:
            # a plant is taken off the map on someone else's word, so the word must be there to read
            if not source.startswith("https://"):
                raise OverridesError(
                    f"{path}: 'closed' {plant_id} needs an https link as its source: {source!r}"
                )
        same = pairs("same", "keep", "double")
        return cls(
            force=pairs("force"),
            never=pairs("never"),
            same=frozenset(pair for pair in same if not _at_sea(pair)),
            same_at_sea=frozenset(filter(_at_sea, same)),
            closed=closed,
            closed_gem=closed_gem,
            nowhere=points("nowhere"),
            capacity=capacities("capacity"),
            split=splits("split"),
            added=additions("added"),
        )


@dataclass(slots=True)
class ConflationResult:
    plants: dict[str, PowerPlant]
    matched: list[Candidate] = field(default_factory=list)
    review: list[Candidate] = field(default_factory=list)
    stats: Counter[str] = field(default_factory=Counter)
    unused_overrides: list[dict[str, str]] = field(default_factory=list)
    #: GEM plants left off the map: their point is far from the country GEM names, or only its middle
    misplaced: list[dict[str, Any]] = field(default_factory=list)
    #: records of plants OpenStreetMap has twice, merged into the other record
    doubles: list[dict[str, Any]] = field(default_factory=list)
    #: plants whose capacity was put right by hand, with the one the sources gave
    corrected: list[dict[str, Any]] = field(default_factory=list)
    #: plants shown as one record per country their units work for
    split: list[dict[str, Any]] = field(default_factory=list)

    def report(self, names: Mapping[str, str | None]) -> dict[str, Any]:
        def row(c: Candidate) -> dict[str, Any]:
            return {
                "osm": c.osm_id,
                "osmName": names.get(c.osm_id),
                "gem": c.gem_key,
                "gemName": names.get(c.gem_key),
                "distanceKm": c.distance_km,
                "nameSimilarity": c.name_similarity,
                "byCapacity": c.by_capacity,
            }

        return {
            "stats": dict(sorted(self.stats.items())),
            "review": [row(c) for c in self.review],
            "matched": [row(c) for c in self.matched],
            "unusedOverrides": self.unused_overrides,
            "gemMisplaced": self.misplaced,
            "doubles": self.doubles,
            "capacityCorrected": self.corrected,
            "split": self.split,
        }


def leave_out_crowded_sites(plants: dict[str, PowerPlant], site_ids: frozenset[str]) -> list[dict[str, Any]]:
    """Remove from ``plants`` (in place) every plant from a site relation that has no GEM source and has
    another plant of its family, not itself from a site relation, within the matching radius of its
    technology. Returns one report row per plant left out. Neighbouring site relations do not count: in a
    dense wind field each relation is its own farm."""
    # a plant shown at the seat of its municipality is not really there, so it stands next to nothing
    others = [p for p in plants.values() if p.id not in site_ids and p.municipality is None]
    left_out: list[dict[str, Any]] = []
    for plant_id in sorted(site_ids & plants.keys()):
        plant = plants[plant_id]
        if _has_gem(plant):
            continue
        limit = RADIUS_KM.get(plant.technology, DEFAULT_RADIUS_KM)
        nearest: tuple[float, PowerPlant] | None = None
        for other in others:
            if _family(other.technology) != _family(plant.technology):
                continue
            distance = haversine_m(*plant.location, *other.location) / 1000
            if distance <= limit and (nearest is None or distance < nearest[0]):
                nearest = (distance, other)
        if nearest is None:
            continue
        del plants[plant_id]
        left_out.append(
            {
                "osm": plant_id,
                "osmName": plant.name,
                "near": nearest[1].id,
                "nearName": nearest[1].name,
                "distanceKm": round(nearest[0], 3),
            }
        )
    return left_out


#: Below these a double hardly changes a country's sum, and small solar parks crowd (December 2026: 28 pairs
#: above them, 150 of any size).
SUSPECT_MIN_MW = 5.0
SUSPECT_MIN_MW_IN_PIECES = 10.0
#: of two plants of one name: the largest difference of their capacities, as a share of the larger, and
#: how far apart they may be when one has none (Monte Grighine, 21.5 km). Measured in December 2026
NAMESAKE_CAPACITY = 0.20
NAMESAKE_KM = 25.0

#: a plant of the sources this close to a hand-kept one may be the same project (``add_plants``)
ADDED_LOOK_KM = 5.0
ADDED_CHECK_EVERY = timedelta(days=365)


def _name_words(name: str | None) -> frozenset[str]:
    """``_full_name`` with "Pantaleon-Erla" as two words; empty when every word is too short for
    the name of a place ("St.")."""
    words = frozenset(part for word in _full_name(name) for part in word.split("-") if part)
    return words if any(len(word.rstrip(".")) > 2 for word in words) else frozenset()


def _same_plant_elsewhere(gem: PowerPlant, osm: PowerPlant, distance_km: float) -> bool:
    """The same name in the same country, wherever GEM's point is (Rosenau, 58 km from the plant)."""
    a, b = _name_words(gem.name), _name_words(osm.name)
    if gem.country != osm.country or not a or not b or not (a <= b or b <= a):
        return False
    if gem.capacity_mw is None or osm.capacity_mw is None:
        return distance_km <= NAMESAKE_KM
    return abs(gem.capacity_mw - osm.capacity_mw) <= NAMESAKE_CAPACITY * max(gem.capacity_mw, osm.capacity_mw)


def suspected_doubles(
    plants: Mapping[str, PowerPlant], never: frozenset[tuple[str, str]] = frozenset()
) -> list[dict[str, Any]]:
    """Pairs that may be one plant on the map twice, for a person to decide: a record only GEM has and one
    only OpenStreetMap or EMODnet has, of one family and status, that the matching left apart.
    Either they are on the same spot, whatever their names and capacities, or they have one name and GEM's
    point is elsewhere; of such namesakes only the nearest. Pairs of ``never`` are known to be two plants.
    Largest first, by the smaller capacity: that much is counted twice."""
    # a cell of 0.01 degrees is wider than SAME_SPOT_KM in this region
    grid: defaultdict[tuple[int, int], list[PowerPlant]] = defaultdict(list)
    by_word: defaultdict[str, list[PowerPlant]] = defaultdict(list)
    for plant in plants.values():
        if plant.id.startswith(("osm:", EMODNET_ID_PREFIX)) and not _has_gem(plant):
            grid[int(plant.location[0] // 0.01), int(plant.location[1] // 0.01)].append(plant)
            for word in _name_words(plant.name):
                by_word[word].append(plant)
    rows: list[dict[str, Any]] = []
    for gem in plants.values():
        if not gem.id.startswith(GEM_ID_PREFIX):
            continue
        key = gem.id.removeprefix(GEM_ID_PREFIX)
        exact = gem.location_accuracy is LocationAccuracy.EXACT
        least = SUSPECT_MIN_MW_IN_PIECES if gem.technology in _IN_PIECES else SUSPECT_MIN_MW
        x, y = int(gem.location[0] // 0.01), int(gem.location[1] // 0.01)
        nearby = (p for dx in (-1, 0, 1) for dy in (-1, 0, 1) for p in grid.get((x + dx, y + dy), ()))
        alike = (p for word in _name_words(gem.name) for p in by_word.get(word, ()))
        same_spot: list[tuple[float, PowerPlant]] = []
        namesakes: list[tuple[float, PowerPlant]] = []
        for osm in {p.id: p for p in (*nearby, *alike)}.values():
            if (
                _family(gem.technology) != _family(osm.technology)
                or gem.status != osm.status
                or max(gem.capacity_mw or 0.0, osm.capacity_mw or 0.0) < least
                or (osm.id, key) in never
            ):
                continue
            distance = haversine_m(*gem.location, *osm.location) / 1000
            if exact and distance <= SAME_SPOT_KM:
                same_spot.append((distance, osm))
            elif _same_plant_elsewhere(gem, osm, distance):
                namesakes.append((distance, osm))
        nearest = sorted(namesakes, key=lambda pair: (pair[0], pair[1].id))[:1]
        rows += [
            {
                "osm": osm.id,
                "osmName": osm.name,
                "osmMw": osm.capacity_mw,
                "gem": key,
                "gemName": gem.name,
                "gemMw": gem.capacity_mw,
                "country": gem.country,
                "technology": gem.technology.value,
                "distanceKm": round(distance, 3),
            }
            for distance, osm in same_spot or nearest
        ]
    return sorted(
        rows,
        key=lambda row: (
            -min(row["osmMw"] or 0.0, row["gemMw"] or 0.0),
            -max(row["osmMw"] or 0.0, row["gemMw"] or 0.0),
            row["osm"],
            row["gem"],
        ),
    )


def add_plants(
    plants: dict[str, PowerPlant],
    added: Iterable[AddedPlant],
    *,
    index: CountryIndex,
    scope: frozenset[str],
    today: date,
) -> list[dict[str, Any]]:
    """Put the hand-kept plants on the map, in place. Returns a row for each, with the plants of the sources
    that may be the same project by now: of one family, at a stage it can be at, and near or with a like name.
    A person decides then; nothing is merged or left out by itself."""
    of_sources = tuple(plants.values())
    rows: list[dict[str, Any]] = []
    for entry in added:
        country = index.country_of_point(*entry.location)
        if country is None or country not in scope:
            log.warning("hand-kept plant outside the region", extra={"entry": entry.id, "country": country})
            continue
        plant = entry.plant(country)
        # a source may be a step behind with a plant that runs, but one only planned nearby is another project
        other_stage = Status.PLANNED if plant.status is Status.OPERATING else Status.OPERATING
        alike = sorted(
            other.id
            for other in of_sources
            if other.status is not other_stage
            and other.country == country
            and _family(other.technology) == _family(plant.technology)
            and (
                haversine_m(*other.location, *plant.location) / 1000 <= ADDED_LOOK_KM
                or name_similarity(other.name, plant.name) >= NAME_MATCH
            )
        )
        if alike:
            log.warning(
                "a source may have the hand-kept plant by now", extra={"entry": entry.id, "plants": alike}
            )
        old = today - entry.checked > ADDED_CHECK_EVERY
        if old:
            log.warning(
                "hand-kept plant not checked for a year",
                extra={"entry": entry.id, "checked": entry.checked.isoformat(), "url": entry.source},
            )
        plants[plant.id] = plant
        rows.append(
            {
                "id": plant.id,
                "name": plant.name,
                "country": country,
                "mw": plant.capacity_mw,
                "source": entry.source,
                "maybeSameAs": alike,
                "toCheck": old,
            }
        )
    return rows


def _gem_provenance(gem: GemPlant, retrieved_at: datetime) -> Provenance:
    return Provenance(
        source="gem",
        source_id=gem.key,
        license="CC-BY-NC-4.0" if gem.non_commercial else "CC-BY-4.0",
        retrieved_at=retrieved_at,
        url=gem.wiki_url,
    )


def merged_country(osm: PowerPlant, gem: GemPlant, index: CountryIndex, scope: frozenset[str]) -> str:
    """The same rule as for a plant only GEM has (``gem_country``): across a generalised border GEM's country
    stands. HE Trebinje I, Bosnia and Herzegovina, lies just inside Montenegro on it."""
    if (
        gem.country == osm.country
        or gem.country not in scope
        or (gem.country, osm.country) in POSITION_STANDS
    ):
        return osm.country
    away = index.distance_km(gem.country, *osm.location)
    return gem.country if away is not None and away <= BORDER_TOLERANCE_KM else osm.country


def merged_plant(osm: PowerPlant, gem: GemPlant, retrieved_at: datetime, country: str) -> PowerPlant:
    # rebuilt through the constructor so the merged record is validated like any other
    return PowerPlant.model_validate(
        {
            **dict(osm),
            "status": gem.status,
            "planned_phase": gem.planned_phase,
            "country": country,
            "name": osm.name or gem.display_name,
            "technology": osm.technology if gem.technology is Technology.OTHER else gem.technology,
            "capacity_mw": gem.capacity_mw if gem.capacity_mw is not None else osm.capacity_mw,
            "commissioning_year": gem.commissioning_year or osm.commissioning_year,
            "operator": gem.operator or osm.operator,
            "provenance": (*osm.provenance, _gem_provenance(gem, retrieved_at)),
        }
    )


@dataclass(frozen=True, slots=True)
class GemCountry:
    """Where a GEM plant without an OSM counterpart belongs. ``how``: "position" (the borders file and GEM
    agree, or GEM is not trusted here), "border" (GEM's country, the point lies just across its border),
    "misplaced" (the point is far from GEM's country: neither can be trusted)."""

    country: str | None
    how: str
    away_km: float | None = None


def gem_country(gem: GemPlant, index: CountryIndex) -> GemCountry:
    position = index.country_of_point(gem.longitude, gem.latitude)
    if position is None or position == gem.country or (gem.country, position) in POSITION_STANDS:
        return GemCountry(position, "position")
    away = index.distance_km(gem.country, gem.longitude, gem.latitude)
    if away is None:
        # GEM names a country the borders file does not have: only the position is known
        return GemCountry(position, "position")
    if away <= BORDER_TOLERANCE_KM:
        return GemCountry(gem.country, "border", away)
    if away > FAR_FROM_COUNTRY_KM:
        return GemCountry(None, "misplaced", away)
    return GemCountry(position, "position", away)


def _town_provenance(town: Town) -> Provenance:
    return Provenance(
        source="geonames",
        source_id=town.geonames_id,
        license="CC-BY-4.0",
        retrieved_at=town.retrieved_at,
        url=f"https://www.geonames.org/{town.geonames_id}",
    )


def _is_gem_record(source: Provenance, record_id: str) -> bool:
    return source.source == "gem" and f"{GEM_ID_PREFIX}{source.source_id}" == record_id


def split_plant(whole: PowerPlant, split: SplitPlant) -> list[PowerPlant]:
    """A record per part. Everything but the name, country, capacity and position is the whole plant's; the
    positions are OpenStreetMap's, which therefore joins the sources."""
    gem = next(source for source in whole.provenance if _is_gem_record(source, split.plant))
    kept = [
        source
        for source in whole.provenance
        if source.source != "gem" and f"osm:{source.source_id}" != split.osm
    ]
    # the web sends the page of a record on to the plant that names it (moved.ts): only the first part does
    others = [source for source in kept if f"osm:{source.source_id}" != whole.id]
    building = Provenance(
        source="openstreetmap",
        source_id=split.osm.removeprefix("osm:"),
        license="ODbL-1.0",
        retrieved_at=gem.retrieved_at,
    )
    return [
        PowerPlant.model_validate(
            {
                **dict(whole),
                "id": part.id,
                "name": part.name,
                "country": part.country,
                "capacity_mw": part.mw,
                "location": part.location,
                "provenance": (
                    gem.model_copy(update={"source_id": part.id.removeprefix(GEM_ID_PREFIX)}),
                    *(kept if part.id == split.plant else others),
                    building,
                ),
            }
        )
        for part in split.parts
    ]


def gem_only_plant(gem: GemPlant, country: str, retrieved_at: datetime) -> PowerPlant:
    # after the matching: at the seat of a town the plant must not meet the solar roofs of that town
    town = town_of(gem)
    lon, lat = (gem.longitude, gem.latitude) if town is None else (town.lon, town.lat)
    return PowerPlant(
        id=f"{GEM_ID_PREFIX}{gem.key}",
        status=gem.status,
        operator=gem.operator,
        provenance=(
            _gem_provenance(gem, retrieved_at),
            *(() if town is None else (_town_provenance(town),)),
        ),
        name=gem.display_name,
        technology=gem.technology,
        capacity_mw=gem.capacity_mw,
        commissioning_year=gem.commissioning_year,
        country=country,
        location=(round(lon, 6), round(lat, 6)),
        municipality=None if town is None else town.name,
        location_accuracy=LocationAccuracy.APPROXIMATE if gem.approximate else LocationAccuracy.EXACT,
        planned_phase=gem.planned_phase,
    )


def conflate(
    osm_plants: Mapping[str, PowerPlant],
    gem_plants: Iterable[GemPlant],
    *,
    index: CountryIndex,
    scope: frozenset[str],
    retrieved_at: datetime,
    overrides: Overrides | None = None,
    outlines: Mapping[str, BaseGeometry] | None = None,
) -> ConflationResult:
    overrides = overrides or Overrides()
    gems = {gem.key: gem for gem in gem_plants}
    closed = {osm_id for osm_id, _ in overrides.closed}
    unused_closed = sorted(closed - osm_plants.keys())
    osm_plants = {osm_id: plant for osm_id, plant in osm_plants.items() if osm_id not in closed}
    closed_gem = {key for key, _ in overrides.closed_gem}
    unused_closed_gem = sorted(closed_gem - gems.keys())
    gems = {key: gem for key, gem in gems.items() if key not in closed_gem}
    result = ConflationResult(plants=dict(osm_plants))
    result.unused_overrides += [{"kind": "closed", "osm": osm_id} for osm_id in unused_closed]
    result.unused_overrides += [{"kind": "closed", "gem": key} for key in unused_closed_gem]
    result.stats["closed"] = len(closed) - len(unused_closed)
    result.stats["closed_gem"] = len(closed_gem) - len(unused_closed_gem)
    used_osm: set[str] = set()
    used_gem: set[str] = set()
    #: GEM plant key -> id of the record it ended up in
    record_of: dict[str, str] = {}

    def accept(candidate: Candidate) -> None:
        osm, gem = osm_plants[candidate.osm_id], gems[candidate.gem_key]
        country = merged_country(osm, gem, index, scope)
        if country != osm.country:
            result.stats["osm_country_from_gem_at_border"] += 1
        result.plants[osm.id] = merged_plant(osm, gem, retrieved_at, country)
        used_osm.add(osm.id)
        used_gem.add(gem.key)
        record_of[gem.key] = osm.id
        result.matched.append(candidate)

    # 1. manual decisions
    for osm_id, gem_key in sorted(overrides.force):
        if osm_id not in osm_plants or gem_key not in gems or osm_id in used_osm or gem_key in used_gem:
            result.unused_overrides.append({"kind": "force", "osm": osm_id, "gem": gem_key})
            continue
        osm, gem = osm_plants[osm_id], gems[gem_key]
        distance = haversine_m(osm.location[0], osm.location[1], gem.longitude, gem.latitude) / 1000
        accept(
            Candidate(osm_id, gem_key, round(distance, 3), name_similarity(osm.name, gem.name), True, 99.0)
        )
        result.stats["forced"] += 1
    for pair in sorted(overrides.never):
        # EMODnet's records are not here yet
        if not _at_sea(pair) and (pair[0] not in osm_plants or pair[1] not in gems):
            result.unused_overrides.append({"kind": "never", "osm": pair[0], "gem": pair[1]})

    # 2. candidates from a coarse grid, so the comparison stays linear in practice. A cell must be at least
    # as wide as the farthest pair `evaluate` still reports; 1° of longitude is ~74 km at 48° N.
    reach_km = 2 * 2 * max((*RADIUS_KM.values(), DEFAULT_RADIUS_KM))
    cell = reach_km / 74.0
    grid: dict[tuple[int, int], list[PowerPlant]] = {}
    for plant in osm_plants.values():
        if plant.id not in used_osm:
            grid.setdefault((int(plant.location[0] // cell), int(plant.location[1] // cell)), []).append(
                plant
            )

    candidates: list[Candidate] = []
    for gem in gems.values():
        if gem.key in used_gem:
            continue
        gx, gy = int(gem.longitude // cell), int(gem.latitude // cell)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for osm in grid.get((gx + dx, gy + dy), []):
                    if (osm.id, gem.key) in overrides.never:
                        continue
                    candidate = evaluate(osm, gem)
                    if candidate is not None:
                        candidates.append(candidate)

    # 3. best first, one-to-one
    # accepted pairs first, so near misses are only reported for plants that stayed unmatched; matches by
    # capacity alone come after every match by name (their score is lower), and only when nothing else
    # still free fits either side as well
    by_capacity = [c for c in candidates if c.by_capacity]

    def ambiguous(candidate: Candidate) -> bool:
        return any(
            other is not candidate
            and other.osm_id not in used_osm
            and other.gem_key not in used_gem
            and (other.osm_id == candidate.osm_id or other.gem_key == candidate.gem_key)
            for other in by_capacity
        )

    for candidate in sorted(candidates, key=lambda c: (not c.accepted, -c.score, c.osm_id, c.gem_key)):
        if candidate.osm_id in used_osm or candidate.gem_key in used_gem:
            continue
        if candidate.accepted and not (candidate.by_capacity and ambiguous(candidate)):
            accept(candidate)
            if candidate.by_capacity:
                result.stats["matched_by_capacity"] += 1
        else:
            result.review.append(candidate)

    # 4. GEM plants without an OSM counterpart become their own records
    nowhere_used: set[tuple[float, float]] = set()
    for gem in gems.values():
        if gem.key in used_gem:
            continue
        point = (gem.latitude, gem.longitude)
        if point in overrides.nowhere:
            nowhere_used.add(point)
            result.stats["gem_position_unknown"] += 1
            result.misplaced.append(
                {
                    "gem": gem.key,
                    "gemName": gem.name,
                    "country": gem.country,
                    "lon": gem.longitude,
                    "lat": gem.latitude,
                    "kmFromCountry": None,
                }
            )
            continue
        place = gem_country(gem, index)
        if place.how == "misplaced":
            result.stats["gem_position_far_from_country"] += 1
            result.misplaced.append(
                {
                    "gem": gem.key,
                    "gemName": gem.name,
                    "country": gem.country,
                    "lon": gem.longitude,
                    "lat": gem.latitude,
                    "kmFromCountry": round(place.away_km or 0.0, 1),
                }
            )
            continue
        country = place.country
        if country is None or country not in scope:
            result.stats["gem_outside_scope"] += 1
            continue
        if place.how == "border":
            result.stats["gem_country_from_source_at_border"] += 1
        elif country != gem.country:
            result.stats["gem_country_differs_from_position"] += 1
        plant = gem_only_plant(gem, country, retrieved_at)
        result.plants[plant.id] = plant
        if plant.municipality is not None:
            result.stats["gem_in_its_municipality"] += 1
        record_of[gem.key] = f"{GEM_ID_PREFIX}{gem.key}"
        result.stats["gem_only"] += 1

    for lat, lon in sorted(overrides.nowhere - nowhere_used):
        result.unused_overrides.append({"kind": "nowhere", "point": f"{lat}, {lon}"})

    # 5. GEM splits a location by status, under one name: the planned or under-construction part of a
    # plant that already runs is marked as its expansion, so the two do not read as duplicates
    operating: defaultdict[str, list[GemPlant]] = defaultdict(list)
    for gem in gems.values():
        if gem.status is Status.OPERATING and gem.key in record_of:
            operating[gem.location_id].append(gem)
    for gem in gems.values():
        # of a location with several sites, the nearest one is extended
        running = min(
            operating.get(gem.location_id, ()),
            key=lambda other, at=gem: haversine_m(at.longitude, at.latitude, other.longitude, other.latitude),
            default=None,
        )
        existing = None if running is None else record_of[running.key]
        record = record_of.get(gem.key)
        if gem.status is Status.OPERATING or existing is None or record is None or record == existing:
            continue
        result.plants[record] = result.plants[record].model_copy(update={"expansion_of": existing})
        result.stats["expansions"] += 1

    # 6. plants OpenStreetMap has twice, after the matching: the record that found its GEM plant stays
    result.doubles, unused = merge_same(result.plants, overrides.same)
    result.unused_overrides += unused
    result.doubles += merge_doubles(result.plants)
    outlined = merge_outlined(result.plants, outlines or {}, overrides.never)
    result.stats["merged_by_outline"] = len(outlined)
    result.doubles += outlined
    result.stats["doubles"] = len(result.doubles)

    # 7. last, so that a corrected capacity never decides which records are one plant
    for known in overrides.capacity:
        wrong = result.plants.get(known.plant)
        given = {
            "capacity_mw": known.mw,
            "commissioning_year": known.year,
            "technology": known.technology,
            "status": known.status,
            "name": known.name,
            "location": known.location,
        }
        right: dict[str, Any] = {field: value for field, value in given.items() if value is not None}
        if known.status not in (None, Status.PLANNED):
            right["planned_phase"] = None
        if known.no_year:
            right["commissioning_year"] = None
        if known.location is not None:
            right["location_accuracy"] = LocationAccuracy.EXACT
            right["municipality"] = None
        if wrong is None or all(getattr(wrong, field) == value for field, value in right.items()):
            result.unused_overrides.append({"kind": "capacity", "plant": known.plant})
            continue
        if known.osm is not None:
            seen_there = Provenance(
                source="openstreetmap",
                source_id=known.osm.removeprefix("osm:"),
                license="ODbL-1.0",
                retrieved_at=wrong.provenance[0].retrieved_at,
            )
            right["provenance"] = (*wrong.provenance, seen_there)
        fixed = PowerPlant.model_validate({**dict(wrong), **right})
        result.plants[wrong.id] = fixed
        result.corrected.append(
            {
                "plant": wrong.id,
                "name": wrong.name,
                "toName": fixed.name,
                "fromMw": wrong.capacity_mw,
                "toMw": fixed.capacity_mw,
                "fromTechnology": wrong.technology,
                "toTechnology": fixed.technology,
                "fromStatus": wrong.status,
                "toStatus": fixed.status,
                "source": known.source,
            }
        )
    result.stats["capacity_corrected"] = len(result.corrected)

    # 8. after the capacities, which are of whole plants
    for split in overrides.split:
        # by its source and not its id, which is OpenStreetMap's once that has the plant too (L-179)
        whole = next(
            (
                plant
                for plant in result.plants.values()
                if any(_is_gem_record(source, split.plant) for source in plant.provenance)
            ),
            None,
        )
        if whole is None or any(part.id in result.plants for part in split.parts[1:]):
            result.unused_overrides.append({"kind": "split", "plant": split.plant})
            continue
        parts = split_plant(whole, split)
        if whole.id != split.plant:
            del result.plants[whole.id]
            for later in [p for p in result.plants.values() if p.expansion_of == whole.id]:
                result.plants[later.id] = later.model_copy(update={"expansion_of": split.plant})
        result.plants.update({part.id: part for part in parts})
        result.split.append(
            {
                "plant": split.plant,
                "record": whole.id,
                "name": whole.name,
                "fromMw": whole.capacity_mw,
                "parts": [
                    {"id": part.id, "name": part.name, "country": part.country, "mw": part.capacity_mw}
                    for part in parts
                ],
                "source": split.source,
            }
        )
    result.stats["split"] = len(result.split)

    result.stats["matched"] = len(result.matched)
    result.stats["osm_only"] = len(osm_plants) - len(used_osm)
    result.stats["review"] = len(result.review)
    return result
