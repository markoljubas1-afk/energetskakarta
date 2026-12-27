"""Pure functions that turn raw OpenStreetMap tags into typed values. No I/O, no global state.

OSM tagging in the region is inconsistent, so every parser here is defensive: anything ambiguous
returns ``None`` (or is skipped) instead of guessing, and callers count those cases.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum
from typing import Literal, NamedTuple

from energymap.names import has_cyrillic, latin
from energymap.schema import (
    ENERGY_SUBSTANCES,
    ExtractionKind,
    Medium,
    Socket,
    SocketKind,
    Status,
    Substance,
    Technology,
)

Tags = Mapping[str, str]

MIN_VOLTAGE_KV = 60.0
MAX_VOLTAGE_KV = 1200.0


class Kind(StrEnum):
    LINE = "line"
    MINOR_LINE = "minor_line"
    CABLE = "cable"
    SUBSTATION = "substation"
    PLANT = "plant"


class Role(StrEnum):
    """Which map layer an asset belongs to.

    The two roles hold the same kind of record and differ only in where they are published: the
    transmission grid is the map's backbone, distribution is an opt-in layer that appears from z10.
    """

    TRANSMISSION = "transmission"
    DISTRIBUTION = "distribution"


_KIND_VALUES = frozenset(k.value for k in Kind)

# OSM lifecycle prefixes (https://wiki.openstreetmap.org/wiki/Lifecycle_prefix).
# disused/abandoned/demolished are intentionally absent: those assets are not part of the grid.
_LIFECYCLE: tuple[tuple[str, Status], ...] = (
    ("construction", Status.CONSTRUCTION),
    ("proposed", Status.PLANNED),
    ("planned", Status.PLANNED),
)

# A data centre is not tagged under power=*; these are the keys and values that identify one.
_DATA_CENTER_TAGS: tuple[tuple[str, str], ...] = (("telecom", "data_center"), ("building", "data_center"))

_CHARGING_STATION_TAGS: tuple[tuple[str, str], ...] = (("amenity", "charging_station"),)

# Extraction sites, in the order they are tried: a quarry that is also tagged as a mine is a mine.
_EXTRACTION_TAGS: tuple[tuple[ExtractionKind, tuple[str, str]], ...] = (
    (ExtractionKind.PLATFORM, ("man_made", "offshore_platform")),
    (ExtractionKind.WELL, ("man_made", "petroleum_well")),
    (ExtractionKind.MINE, ("industrial", "mine")),
    (ExtractionKind.SHAFT, ("man_made", "mineshaft")),
    (ExtractionKind.ADIT, ("man_made", "adit")),
    (ExtractionKind.QUARRY, ("landuse", "quarry")),
)
# What the tag itself says is dug when resource=* is silent: an offshore platform and a petroleum well
# are hydrocarbon structures by definition; a mine, shaft or adit can dig anything.
_DEFAULT_SUBSTANCE: dict[ExtractionKind, Substance] = {
    ExtractionKind.PLATFORM: Substance.OIL_GAS,
    ExtractionKind.WELL: Substance.OIL_GAS,
    ExtractionKind.MINE: Substance.UNKNOWN,
    ExtractionKind.SHAFT: Substance.UNKNOWN,
    ExtractionKind.ADIT: Substance.UNKNOWN,
    ExtractionKind.QUARRY: Substance.UNKNOWN,
}
_RESOURCE_TO_SUBSTANCE: dict[str, Substance] = {
    "oil": Substance.OIL,
    "petroleum": Substance.OIL,
    "crude_oil": Substance.OIL,
    "gas": Substance.GAS,
    "natural_gas": Substance.GAS,
    "coal": Substance.COAL,
    "hard_coal": Substance.COAL,
    "anthracite": Substance.COAL,
    "lignite": Substance.LIGNITE,
    "brown_coal": Substance.LIGNITE,
    "peat": Substance.PEAT,
    "uranium": Substance.URANIUM,
}

_EXCLUDED_LINE_TYPES = frozenset({"busbar", "bay"})
_DISTRIBUTION_SUBSTATION_TYPES = frozenset({"minor_distribution"})

_SOURCE_TO_TECHNOLOGY: dict[str, Technology] = {
    "hydro": Technology.HYDRO,
    "solar": Technology.SOLAR,
    "wind": Technology.WIND,
    "gas": Technology.GAS,
    "coal": Technology.COAL,
    "lignite": Technology.LIGNITE,
    "nuclear": Technology.NUCLEAR,
    "biomass": Technology.BIOMASS,
    "biogas": Technology.BIOMASS,
    "biofuel": Technology.BIOMASS,
    "biomethane": Technology.BIOMASS,
    "biowaste": Technology.BIOMASS,
    "wood": Technology.BIOMASS,
    "geothermal": Technology.GEOTHERMAL,
    "battery": Technology.BATTERY,
    "oil": Technology.OIL,
    "diesel": Technology.OIL,
}
_PUMPED_STORAGE_METHODS = frozenset({"water-pumped-storage"})

_DIGIT_GROUP_SPACE = re.compile(r"(?<=\d)[\s\u00a0\u202f](?=\d{3}\b)")
# a group of thousands never starts with a zero: "0,777" and "0.777" are decimals
_THOUSANDS_COMMA = re.compile(r"^[1-9]\d{0,2}(,\d{3})+$")
_THOUSANDS_DOT = re.compile(r"^[1-9]\d{0,2}(\.\d{3})+$")
_NUMBER = re.compile(r"^\d+(?:[.,]\d+)?$")
_VOLTAGE = re.compile(r"^(?P<num>[\d.,]+)\s*(?P<unit>kv|v)?$", re.IGNORECASE)
_POWER = re.compile(r"^(?P<num>[\d.,]+)\s*(?P<unit>gw|mw|kw|w)p?$", re.IGNORECASE)
_YEAR = re.compile(r"^(\d{4})")
_POWER_FACTOR_TO_MW = {"w": 1e-6, "kw": 1e-3, "mw": 1.0, "gw": 1000.0}


@dataclass(frozen=True, slots=True)
class Lifecycle:
    kind: Kind
    status: Status


def lifecycle(tags: Tags) -> Lifecycle | None:
    """Return what the object is and its lifecycle status, or ``None`` if it is not a grid asset we map."""
    power = tags.get("power")
    if power in _KIND_VALUES:
        return Lifecycle(Kind(power), Status.OPERATING)
    for prefix, status in _LIFECYCLE:
        # Current style: construction:power=line
        prefixed = tags.get(f"{prefix}:power")
        if prefixed in _KIND_VALUES:
            return Lifecycle(Kind(prefixed), status)
        # Legacy style: power=construction + construction=line
        legacy = tags.get(prefix)
        if power == prefix and legacy in _KIND_VALUES:
            return Lifecycle(Kind(legacy), status)
    return None


def _tagged(tags: Tags, wanted: tuple[tuple[str, str], ...]) -> Status | None:
    """Status of an object carrying one of ``wanted`` key=value pairs, with lifecycle prefixes."""
    for key, value in wanted:
        if tags.get(key) == value:
            return Status.OPERATING
        for prefix, status in _LIFECYCLE:
            if tags.get(f"{prefix}:{key}") == value:
                return status
            if tags.get(key) == prefix and tags.get(prefix) == value:
                return status
    return None


def data_center(tags: Tags) -> Status | None:
    """The lifecycle status of a data centre, or ``None`` when the object is not one.

    ``telecom=data_center`` is the documented tag; ``building=data_center`` also occurs. Lifecycle
    prefixes carry the planned and under-construction ones, which are the most interesting of all.
    """
    return _tagged(tags, _DATA_CENTER_TAGS)


def charging_station(tags: Tags) -> Status | None:
    """A station for cars. One that says cars cannot charge there (``motorcar=no``) is for bicycles."""
    if tags.get("motorcar", "").strip().lower() == "no":
        return None
    return _tagged(tags, _CHARGING_STATION_TAGS)


@dataclass(frozen=True, slots=True)
class Extraction:
    kind: ExtractionKind
    status: Status
    substance: Substance


def substance(tags: Tags, kind: ExtractionKind) -> Substance:
    """What a site digs, from ``resource=*`` (the documented key, ``a;b`` lists) or ``substance=*``.

    Oil and gas together are one value, because a hydrocarbon field yields both. A value we do not know
    (stone, salt, bauxite ...) is ``OTHER``: it says the site digs something that is not energy. Nothing
    at all falls back on what the object's own tag implies.
    """
    raw = tags.get("resource", "").strip() or tags.get("substance", "").strip()
    if not raw:
        return _DEFAULT_SUBSTANCE[kind]
    found = {
        _RESOURCE_TO_SUBSTANCE.get(part.strip().lower(), Substance.OTHER)
        for part in raw.split(";")
        if part.strip()
    }
    hydrocarbons = found & {Substance.OIL, Substance.GAS, Substance.OIL_GAS}
    if hydrocarbons:
        return hydrocarbons.pop() if len(hydrocarbons) == 1 else Substance.OIL_GAS
    energy = found & ENERGY_SUBSTANCES
    if energy:
        return sorted(energy)[0]
    return Substance.OTHER


_PIPELINE_TAGS: tuple[tuple[str, str], ...] = (("man_made", "pipeline"),)
# What a pipeline carries, from substance=* (and the older type=*). Only energy carriers are named here:
# water, sewage, district heat and anything else are not part of this map.
_PIPELINE_MEDIUM: dict[str, Medium] = {
    "gas": Medium.GAS,
    "natural_gas": Medium.GAS,
    "naturalgas": Medium.GAS,
    "cng": Medium.GAS,
    "lng": Medium.GAS,
    "oil": Medium.OIL,
    "crude_oil": Medium.OIL,
    "crude": Medium.OIL,
    "petroleum": Medium.OIL,
}
#: a transmission pipe is between a few centimetres and a couple of metres across
_PIPE_DIAMETER_MM = (25.0, 2500.0)
_DIAMETER = re.compile(r"^(\d+(?:[.,]\d+)?)\s*(mm)?$", re.IGNORECASE)


class PipelineTags(NamedTuple):
    status: Status
    medium: Medium


def pipeline(tags: Tags) -> PipelineTags | None:
    """A gas or oil pipeline's lifecycle status and what it carries, or ``None`` when the object is not one.

    A pipeline that names no substance is left out, not guessed: most untagged pipes in OSM are water
    mains. One tagged with several substances is a gas pipeline if gas is among them, else an oil one.
    """
    status = _tagged(tags, _PIPELINE_TAGS)
    if status is None:
        return None
    raw = tags.get("substance", "").strip() or tags.get("type", "").strip()
    found = {_PIPELINE_MEDIUM.get(part.strip().lower()) for part in raw.split(";")}
    for medium in (Medium.GAS, Medium.OIL):
        if medium in found:
            return PipelineTags(status, medium)
    return None


def parse_diameter_in(raw: str | None) -> float | None:
    """``diameter`` is in millimetres in OSM (``"1200"``, ``"1200 mm"``); the record keeps inches, as
    the offshore pipelines do. A value in another unit or outside what a pipe can be is dropped."""
    match = _DIAMETER.match(raw.strip()) if raw else None
    if match is None:
        return None
    mm = float(match.group(1).replace(",", "."))
    low, high = _PIPE_DIAMETER_MM
    return round(mm / 25.4, 1) if low <= mm <= high else None


def extraction_site(tags: Tags) -> Extraction | None:
    """An extraction site's kind, lifecycle status and substance, or ``None`` when the object is not one.

    Quarries are the one kind that is kept only when tagged with an energy resource: open-pit lignite
    mines in the region are usually ``landuse=quarry``, while a stone quarry is not an energy object.
    """
    for kind, pair in _EXTRACTION_TAGS:
        status = _tagged(tags, (pair,))
        if status is None:
            continue
        what = substance(tags, kind)
        if kind is ExtractionKind.QUARRY and what not in ENERGY_SUBSTANCES:
            return None
        return Extraction(kind, status, what)
    return None


def parse_points(raw: str | None) -> int | None:
    """``capacity``: how many vehicles can charge at once. Anything that is not a plain count is dropped
    rather than guessed (``"2;4"``, ``"many"``)."""
    if not raw or not raw.strip().isdigit():
        return None
    points = int(raw.strip())
    return points if 1 <= points <= 1000 else None


_OUTPUT = re.compile(r"^(\d+(?:[.,]\d+)?)\s*(kw|w)$", re.IGNORECASE)
#: a charging point below this is a socket for a bicycle; above it, a typing mistake
_OUTPUT_RANGE_KW = (1.0, 1000.0)


def parse_output_kw(tags: Tags) -> float | None:
    """The highest charging power a station states, in kW: ``charging_station:output`` and every
    ``socket:*:output``.

    Only values written with their unit count (``"50 kW"``, ``"22kW"``, ``"11000 W"``; a tag may list
    several, ``"161 kW;50 kW"``). A bare ``"50"`` could be kilowatts or amperes and ``"220V"`` is not a
    power at all: such values are left out rather than read as kilowatts. In Croatia a third of the
    stations state a power this way (2026-11-17), so most stations have none.
    """
    best: float | None = None
    for key, raw in tags.items():
        if key != "charging_station:output" and not (key.startswith("socket:") and key.endswith(":output")):
            continue
        for part in raw.split(";"):
            match = _OUTPUT.match(part.strip())
            if match is None:
                continue
            value = float(match.group(1).replace(",", "."))
            kw = value / 1000 if match.group(2).lower() == "w" else value
            if _OUTPUT_RANGE_KW[0] <= kw <= _OUTPUT_RANGE_KW[1] and (best is None or kw > best):
                best = kw
    return None if best is None else round(best, 1)


_SOCKET_KEY = re.compile(r"^socket:([^:]+)$")
#: ``socket:<this>``; any other plug is OTHER
_SOCKET_KINDS: dict[str, SocketKind] = {
    "type2_combo": SocketKind.CCS,
    "tesla_supercharger_ccs": SocketKind.CCS,
    "chademo": SocketKind.CHADEMO,
    "tesla_supercharger": SocketKind.TESLA,
    "type2": SocketKind.TYPE2,
    "type2_cable": SocketKind.TYPE2,
    "type1": SocketKind.TYPE1,
    "type1_cable": SocketKind.TYPE1,
    "schuko": SocketKind.HOUSEHOLD,
    "typee": SocketKind.HOUSEHOLD,
}
#: the plugs that feed the battery directly
_DIRECT_CURRENT = frozenset({SocketKind.CCS, SocketKind.CHADEMO, SocketKind.TESLA})
FAST_KW = 50.0


def _socket_tags(tags: Tags) -> list[tuple[str, SocketKind, int | None]]:
    """Every plug the station has: its OSM name, its kind, and how many (None when that is not a count)."""
    found: list[tuple[str, SocketKind, int | None]] = []
    for key, raw in tags.items():
        match = _SOCKET_KEY.match(key)
        if match is None or raw.strip().lower() in {"", "no", "0"}:
            continue
        name = match.group(1).lower()
        found.append((name, _SOCKET_KINDS.get(name, SocketKind.OTHER), parse_points(raw)))
    return found


def sockets(tags: Tags) -> tuple[Socket, ...]:
    """The plugs at a station by kind, in ``SocketKind``'s order.

    Type 2 sockets and Type 2 cables are different places to charge, so they add up; one count that cannot
    be read leaves the sum unknown. A Supercharger's CCS plugs are often tagged twice, under Tesla's name and
    the general one, so for CCS the larger count stands.
    """
    counts: dict[SocketKind, list[int | None]] = {}
    for _, kind, count in _socket_tags(tags):
        counts.setdefault(kind, []).append(count)
    result: list[Socket] = []
    for kind in SocketKind:
        if kind not in counts:
            continue
        known = [count for count in counts[kind] if count is not None]
        if kind is SocketKind.CCS:
            total = max(known, default=None)
        else:
            total = sum(known) if len(known) == len(counts[kind]) else None
        result.append(Socket(kind=kind, count=total))
    return tuple(result)


def is_fast(tags: Tags) -> bool | None:
    """Whether a car charges fast here: at ``FAST_KW`` or more or, where no power is stated, by a
    direct-current plug. A stated power wins: a CCS plug of 25 kW is not fast. None when the tags name
    neither a power nor a plug we know."""
    power = parse_output_kw(tags)
    if power is not None and power >= FAST_KW:
        return True
    plugs = _socket_tags(tags)
    station_states_power = parse_output_kw(
        {key: raw for key, raw in tags.items() if key == "charging_station:output"}
    )
    for name, kind, _ in plugs:
        own = {key: raw for key, raw in tags.items() if key.lower() == f"socket:{name}:output"}
        if kind in _DIRECT_CURRENT and station_states_power is None and parse_output_kw(own) is None:
            return True
    if power is not None or any(kind is not SocketKind.OTHER for _, kind, _ in plugs):
        return False
    return None


def fee(tags: Tags) -> bool | None:
    return {"yes": True, "no": False}.get(tags.get("fee", "").strip().lower())


def always_open(tags: Tags) -> bool:
    return tags.get("opening_hours", "").strip() == "24/7"


def restricted_access(tags: Tags) -> Literal["customers", "private"] | None:
    """Who may charge, where that is not everybody."""
    value = tags.get("access", "").strip().lower()
    if value == "customers":
        return "customers"
    return "private" if value in {"private", "no", "permit"} else None


#: "Solar4Kosovo 1 PV - planned" is tagged as a plant that runs; the mapper said otherwise in the name
_NAMED_PLANNED = re.compile(r"[-\u2013\u2014(]\s*(planned|proposed)\)?\s*$", re.IGNORECASE)


def named_planned(name: str | None) -> bool:
    """Whether the name itself ends by saying that the plant is only planned."""
    return bool(name and _NAMED_PLANNED.search(name))


def parse_number(text: str) -> float | None:
    """Parse a decimal number written with either decimal separator. Ambiguous input returns ``None``.

    ``"1,200"`` is read as 1200 (thousands comma); ``"9,9"`` as 9.9; ``"1.200"`` is ambiguous
    (1.2 in English, 1200 in Croatian/Italian/German) and is rejected. ``"0,777"`` is 0.777.
    """
    compact = _DIGIT_GROUP_SPACE.sub("", text.strip())
    if _THOUSANDS_COMMA.match(compact):
        return float(compact.replace(",", ""))
    if _THOUSANDS_DOT.match(compact):
        return None
    if not _NUMBER.match(compact):
        return None
    return float(compact.replace(",", "."))


def parse_voltages(raw: str | None) -> tuple[float, ...]:
    """Parse ``voltage`` into unique kV values, highest first.

    Values are volts by OSM convention; a ``kV`` suffix is also accepted.
    """
    if not raw:
        return ()
    values: set[float] = set()
    for token in raw.split(";"):
        match = _VOLTAGE.match(_DIGIT_GROUP_SPACE.sub("", token.strip()))
        if not match:
            continue
        number = parse_number(match["num"])
        if number is None:
            continue
        unit = (match["unit"] or "v").lower()
        kv = number if unit == "kv" else number / 1000.0
        if 0 < kv <= MAX_VOLTAGE_KV:
            values.add(round(kv, 1))
    return tuple(sorted(values, reverse=True))


def parse_capacity_mw(raw: str | None) -> float | None:
    """Parse ``plant:output:electricity`` into MW.

    Values without a unit (or ``yes``) are ambiguous and return ``None``. So is one group after a comma
    (``"1,122 MW"``): the region writes decimals with a comma, so it is 1.122 at least as often as 1122.
    """
    if not raw:
        return None
    match = _POWER.match(_DIGIT_GROUP_SPACE.sub("", raw.strip()))
    if not match or (_THOUSANDS_COMMA.match(match["num"]) and match["num"].count(",") == 1):
        return None
    number = parse_number(match["num"])
    if number is None:
        return None
    return round(number * _POWER_FACTOR_TO_MW[match["unit"].lower()], 3)


#: The most a single plant of each kind can plausibly have, in MW: well above the largest one in Europe
#: (solar about 600 MW, an offshore wind project in planning about 3 GW, Bełchatów 5.1 GW, Zaporizhzhia
#: 5.7 GW). A tagged value above it is a unit mistake, typically kW entered as MW, never a plant: three
#: solar farms near Ravenna were tagged 10 935, 15 519 and 21 636 MW and alone added 48 GW to Italy.
MAX_PLAUSIBLE_MW: dict[Technology, float] = {
    Technology.SOLAR: 2_000,
    Technology.WIND: 5_000,
    Technology.HYDRO: 3_000,
    Technology.PUMPED_STORAGE: 3_000,
    Technology.GAS: 5_000,
    Technology.COAL: 6_000,
    Technology.LIGNITE: 6_000,
    Technology.NUCLEAR: 8_000,
    Technology.OIL: 4_000,
    Technology.BIOMASS: 1_000,
    Technology.GEOTHERMAL: 1_000,
    Technology.BATTERY: 2_000,
    Technology.OTHER: 2_000,
}


def is_plausible_mw(capacity_mw: float, technology: Technology) -> bool:
    """Whether a tagged capacity can be that of one plant of this kind (see ``MAX_PLAUSIBLE_MW``)."""
    return capacity_mw <= MAX_PLAUSIBLE_MW[technology]


def parse_circuits(raw: str | None) -> int | None:
    """Total circuits. Multi-voltage lines list circuits per voltage (``"2;1"``), which are summed."""
    if not raw:
        return None
    parts = [p.strip() for p in raw.split(";")]
    if not parts or not all(p.isdigit() for p in parts):
        return None
    total = sum(int(p) for p in parts)
    return total if total >= 1 else None


def parse_year(raw: str | None) -> int | None:
    if not raw:
        return None
    match = _YEAR.match(raw.strip())
    if not match:
        return None
    year = int(match.group(1))
    return year if 1850 <= year <= 2100 else None


def technology(tags: Tags) -> Technology:
    sources = [s.strip().lower() for s in tags.get("plant:source", "").split(";") if s.strip()]
    if not sources:
        return Technology.OTHER
    if sources[0] == "hydro" and tags.get("plant:method") in _PUMPED_STORAGE_METHODS:
        return Technology.PUMPED_STORAGE
    return _SOURCE_TO_TECHNOLOGY.get(sources[0], Technology.OTHER)


def hot_spring(tags: Tags) -> bool:
    """A thermal spring (Faza G, G-4): it rides on the extraction pass (config.EXTRACTION_FILTER)."""
    return tags.get("natural") == "hot_spring"


#: a temperature as mappers write it: "37", "52 °C", "29.5C"; a range or words are not read
_TEMPERATURE_C = re.compile(r"^(\d{1,3}(?:[.,]\d+)?)\s*(?:°\s*C|C)?$")


def parse_temperature_c(value: str | None) -> float | None:
    """A spring's temperature in °C, or None where it is missing, not a plain number or not plausible."""
    if value is None:
        return None
    match = _TEMPERATURE_C.match(value.strip())
    if match is None:
        return None
    celsius = float(match.group(1).replace(",", "."))
    return celsius if 0 <= celsius <= 150 else None


def text(tags: Tags, *keys: str) -> str | None:
    """First non-empty value among ``keys``; multi-values (``a;b``) are joined for display."""
    for key in keys:
        value = tags.get(key, "").strip()
        if value:
            return "; ".join(part.strip() for part in value.split(";") if part.strip())
    return None


def name(tags: Tags) -> str | None:
    """The object's name in Latin letters: a Cyrillic one as OSM writes it in Latin (``name:sr-Latn``), else
    transliterated (names.py)."""
    value = text(tags, "name", "name:en")
    if value is None or not has_cyrillic(value):
        return value
    written = text(tags, "name:sr-Latn")
    return written if written is not None and not has_cyrillic(written) else latin(value)


#: the languages of a country's own names, the first one found wins
_LANGUAGES: dict[str, tuple[str, ...]] = {
    "HR": ("hr",), "SI": ("sl",), "HU": ("hu",), "RS": ("sr-Latn", "sr"), "BA": ("bs", "hr", "sr-Latn", "sr"),
    "ME": ("cnr", "sr-Latn", "sr"), "IT": ("it",), "AT": ("de",), "AL": ("sq",), "XK": ("sq", "sr-Latn"),
}  # fmt: skip


def name_in(tags: Tags, country: str | None) -> str | None:
    """The name in the country's own language, for an object that stands in two countries and has ``name``
    in the other one's: Iron Gate II is "Porțile de Fier II" there and "Đerdap II" in Serbia."""
    own = text(tags, *(f"name:{language}" for language in _LANGUAGES.get(country or "", ())))
    return name(tags) if own is None else latin(own)


def operator(tags: Tags, *others: str) -> str | None:
    """Who runs the object, in Latin letters: the first non-empty of ``operator`` and ``others``."""
    value = text(tags, "operator", *others)
    return None if value is None else latin(value)


_WIKIDATA = re.compile(r"^Q[1-9][0-9]*$")
_WIKIPEDIA = re.compile(r"^([a-z][a-z-]{1,11}):\s*(\S.{0,250})$")


def wikidata(tags: Tags) -> str | None:
    """The object's Wikidata id ("Q1234"); the first of several, nothing when the value is not an id."""
    for part in tags.get("wikidata", "").split(";"):
        value = part.strip()
        if _WIKIDATA.match(value):
            return value
    return None


def wikipedia(tags: Tags) -> str | None:
    """The Wikipedia article as OSM writes it, "hr:HE Zakučac"; a bare title without language is dropped."""
    match = _WIKIPEDIA.match(tags.get("wikipedia", "").split(";")[0].strip())
    return f"{match.group(1)}:{match.group(2).strip()}" if match else None


def line_role(kind: Kind, tags: Tags, voltages_kv: tuple[float, ...]) -> Role | None:
    """Which layer a line or cable belongs to, or ``None`` when it is not a grid asset at all.

    60 kV is the transmission threshold. ``power=minor_line`` is distribution by definition, whatever
    its voltage tag says. Without a voltage tag the OSM convention decides: ``power=line`` is reserved
    for high voltage, while a bare ``power=cable`` can be anything, so it goes to distribution rather
    than being thrown away. Substation internals (busbars, bays) are not lines of their own.
    """
    if tags.get("line") in _EXCLUDED_LINE_TYPES:
        return None
    if kind is Kind.MINOR_LINE:
        return Role.DISTRIBUTION
    if voltages_kv:
        return Role.TRANSMISSION if voltages_kv[0] >= MIN_VOLTAGE_KV else Role.DISTRIBUTION
    return Role.TRANSMISSION if kind is Kind.LINE else Role.DISTRIBUTION


def substation_role(tags: Tags, voltages_kv: tuple[float, ...]) -> Role:
    """``substation=minor_distribution`` and anything below 60 kV is distribution.

    A substation without a voltage tag stays with the transmission grid: those are usually the large,
    named stations whose voltage simply has not been mapped yet.
    """
    if tags.get("substation") in _DISTRIBUTION_SUBSTATION_TYPES:
        return Role.DISTRIBUTION
    if voltages_kv and voltages_kv[0] < MIN_VOLTAGE_KV:
        return Role.DISTRIBUTION
    return Role.TRANSMISSION
