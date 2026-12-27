"""The hand-kept list of charging stations at motorway rest areas, and how it meets OpenStreetMap's.

OpenStreetMap lacks some of these stations and has others as a bare point, without a power or a plug, so
"the nearest fast station" could send a driver past one. ``overrides/chargers.yaml`` fills that in, each entry
with the public page it was taken from. OpenStreetMap always comes first: what it states is never changed.

An entry either names the OpenStreetMap stations it completes or stands for a station OpenStreetMap lacks. The
two are never told apart by nearness: the two sides of a rest area are about a hundred metres apart.
"""

from __future__ import annotations

import logging
from collections.abc import Iterable, MutableMapping
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from typing import Annotated, Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, model_validator

from energymap.charger_operators import name_key
from energymap.geo.countries import CountryIndex, haversine_m
from energymap.osm.tags import FAST_KW
from energymap.schema import ChargingStation, Provenance, Status

log = logging.getLogger(__name__)

ID_PREFIX = "ev:"
#: an entry of its own gives way to a station OpenStreetMap has this close: less than to the other side
SAME_PLACE_M = 80.0
#: a rest area is up to 730 m long, so a station this close may still be the entry's: a person has to look
LOOK_M = 400.0
CHECK_EVERY = timedelta(days=365)

_Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ChargerListError(ValueError):
    """The hand-kept list is not valid. A broken list fails the build; it is never partly used."""


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
    name: _Text
    operator: _Text | None = None
    #: the OpenStreetMap stations the entry completes; without them it needs a place of its own
    completes: tuple[Annotated[str, StringConstraints(pattern=r"^osm:(node|way|relation)/\d+$")], ...] = ()
    location: (
        tuple[Annotated[float, Field(ge=-180, le=180)], Annotated[float, Field(ge=-90, le=90)]] | None
    ) = None
    fast: Literal[True] | None = None
    max_kw: Annotated[float | None, Field(gt=0, le=1000, alias="maxKw")] = None
    source: Annotated[str, StringConstraints(pattern=r"^https://\S+$")]
    checked: date

    @model_validator(mode="after")
    def _is_consistent(self) -> Entry:
        if bool(self.completes) == (self.location is not None):
            raise ValueError("an entry has either 'completes' or 'location'")
        if self.completes and self.operator is None and self.fast is None:
            raise ValueError("an entry with 'completes' must say something: 'operator' or 'fast'")
        if self.max_kw is not None and (self.max_kw >= FAST_KW) != (self.fast is True):
            raise ValueError(f"'fast' must be true exactly when 'maxKw' is {FAST_KW:g} or more")
        return self

    def provenance(self) -> Provenance:
        return Provenance(
            source="manual",
            source_id=self.id,
            license="manual-sourced",
            # the day a person read the source, not the day of the build
            retrieved_at=datetime.combine(self.checked, time(), UTC),
            url=self.source,
        )


def load_list(path: Path | None) -> tuple[Entry, ...]:
    """Read ``overrides/chargers.yaml``; no path means no list. A named file that is missing is an error."""
    if path is None:
        return ()
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise ChargerListError(f"{path}: cannot be read: {exc}") from exc
    if not isinstance(data, dict) or set(data) != {"chargers"} or not isinstance(data["chargers"], list):
        raise ChargerListError(f"{path}: expected a single list called 'chargers'")
    try:
        entries = tuple(Entry.model_validate(item) for item in data["chargers"])
    except ValidationError as exc:
        raise ChargerListError(f"{path}: {exc}") from exc
    slugs = [entry.id for entry in entries]
    if duplicates := sorted({slug for slug in slugs if slugs.count(slug) > 1}):
        raise ChargerListError(f"{path}: duplicate ids {duplicates}")
    claimed = [station for entry in entries for station in entry.completes]
    if twice := sorted({station for station in claimed if claimed.count(station) > 1}):
        raise ChargerListError(f"{path}: completed by more than one entry {twice}")
    return entries


def _same_operator(entry: Entry, station: ChargingStation) -> bool:
    """False only when both name one and the names differ: Tesla's station is not Petrol's."""
    if entry.operator is None or station.operator is None:
        return True
    return name_key(entry.operator) == name_key(station.operator)


def _completed(entry: Entry, station: ChargingStation) -> ChargingStation | None:
    """The station with what it leaves out; None when the entry adds nothing to it."""
    update: dict[str, Any] = {}
    if station.operator is None and entry.operator is not None:
        update["operator"] = entry.operator
    if station.fast is None and entry.fast is not None:
        update |= {"fast": entry.fast, "max_kw": entry.max_kw}
    if not update:
        return None
    return station.model_copy(update=update | {"provenance": (*station.provenance, entry.provenance())})


def _complete(chargers: MutableMapping[str, ChargingStation], entry: Entry) -> int:
    completed = 0
    for station_id in entry.completes:
        station = chargers.get(station_id)
        done = _completed(entry, station) if station is not None else None
        if done is None:
            reason = (
                "OpenStreetMap no longer has the station" if station is None else "nothing left to complete"
            )
            log.warning(
                "hand-kept charging station not used",
                extra={"entry": entry.id, "station": station_id, "reason": reason},
            )
            continue
        chargers[station_id] = done
        completed += 1
    return completed


def _add(
    chargers: MutableMapping[str, ChargingStation],
    entry: Entry,
    location: tuple[float, float],
    country: str,
    claimed: frozenset[str],
) -> bool:
    """The entry as a record of its own, unless OpenStreetMap has got the station in the meantime."""
    near = sorted(
        (metres, station.id)
        for station in chargers.values()
        if station.id not in claimed
        and station.id.startswith("osm:")
        and station.status is Status.OPERATING
        and _same_operator(entry, station)
        and (metres := haversine_m(*location, *station.location)) <= LOOK_M
    )
    there = bool(near) and near[0][0] <= SAME_PLACE_M
    if near:
        log.warning(
            "OpenStreetMap has the hand-kept charging station, which is left out"
            if there
            else "a station near a hand-kept one: check whether it is the same",
            extra={"entry": entry.id, "stations": [station_id for _, station_id in near]},
        )
    if there:
        return False
    station_id = f"{ID_PREFIX}{entry.id}"
    chargers[station_id] = ChargingStation(
        id=station_id,
        status=Status.OPERATING,
        operator=entry.operator,
        provenance=(entry.provenance(),),
        name=entry.name,
        points=None,
        country=country,
        location=location,
        max_kw=entry.max_kw,
        fast=entry.fast,
    )
    return True


def apply_list(
    chargers: MutableMapping[str, ChargingStation],
    entries: Iterable[Entry],
    *,
    index: CountryIndex,
    scope: frozenset[str],
    today: date,
) -> dict[str, int]:
    """Merge the hand-kept entries into OpenStreetMap's stations, in place. Returns counters."""
    entries = tuple(sorted(entries, key=lambda entry: entry.id))
    claimed = frozenset(station for entry in entries for station in entry.completes)
    stats = {"entries": len(entries), "added": 0, "completed": 0, "to_check": 0}
    for entry in entries:
        if today - entry.checked > CHECK_EVERY:
            stats["to_check"] += 1
            log.warning(
                "hand-kept charging station not checked for a year",
                extra={"entry": entry.id, "checked": entry.checked.isoformat(), "url": entry.source},
            )
        if entry.location is None:
            stats["completed"] += _complete(chargers, entry)
            continue
        country = index.country_of_point(*entry.location)
        if country is not None and country in scope:
            stats["added"] += _add(chargers, entry, entry.location, country, claimed)
    return stats
