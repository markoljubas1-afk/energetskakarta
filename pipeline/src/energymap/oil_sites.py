"""Larger oil terminals and refineries, kept by hand (plan 2026-12-28, "Naftni terminali i rafinerije").

OpenStreetMap has the sites as areas, but no way to pick them out: over half of the larger areas with an oil
tag or name are tagged ``depot``, often for buses or trams, and none states a capacity (measured 2026-12-28).
So ``overrides/oil_sites.yaml`` names the sites, each with the public pages it was taken from; the location
is the middle of the area OpenStreetMap draws, whose id is kept in ``osm``.

A capacity is given only with ``capacitySource``: the operator, a public body or an industry association.
Where only the press has a figure the site has none, and the website says it is not known. A terminal has
cubic metres, a refinery what it can process, and the two are never added up. Some operators publish one
figure for several terminals together: it belongs to the group, not to any of them.

Not a tile layer: a few dozen points go out as one small file, ``oilsites.json``, like springs.json.
"""

from __future__ import annotations

import logging
from datetime import date, timedelta
from pathlib import Path
from typing import Annotated, Any, Literal

import osmium
import osmium.filter
import yaml
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError, model_validator
from pydantic.alias_generators import to_camel

from energymap.schema import Coordinate, CountryCode
from energymap.validate import DistanceToCountry

log = logging.getLogger(__name__)

OIL_SITES_VERSION = 1
OIL_SITES_FILE = "oilsites.json"
CHECK_EVERY = timedelta(days=365)

_Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
_Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]
_Url = Annotated[str, StringConstraints(pattern=r"^https://\S+$")]
_CubicMetres = Annotated[int, Field(ge=1_000, le=20_000_000)]


class OilSitesError(ValueError):
    """The hand-kept list cannot be read or breaks a rule. It is never partly used."""


class _Model(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", alias_generator=to_camel, populate_by_name=True)


class _Stored(_Model):
    """What a terminal, or a group of them, can hold."""

    crude_m3: _CubicMetres | None = None
    products_m3: _CubicMetres | None = None
    #: the source says "more than" or "about"; without it the figure is stated as it is
    qualifier: Literal["at_least", "about"] | None = None
    capacity_source: _Url | None = None

    def figures(self) -> list[float]:
        return [f for f in (self.crude_m3, self.products_m3) if f is not None]

    @model_validator(mode="after")
    def _figures_have_a_source(self) -> _Stored:
        if bool(self.figures()) != (self.capacity_source is not None):
            raise ValueError("a capacity needs 'capacitySource', and 'capacitySource' a capacity")
        if self.qualifier is not None and not self.figures():
            raise ValueError("'qualifier' without a capacity")
        return self


class Group(_Stored):
    """Terminals whose operator publishes one capacity for all of them together."""

    id: _Slug
    name: _Text

    @model_validator(mode="after")
    def _has_a_capacity(self) -> Group:
        if not self.figures():
            raise ValueError("a group exists for its capacity")
        return self


class Site(_Stored):
    id: _Slug
    name: _Text
    kind: Literal["terminal", "refinery"]
    #: converting: the site is being turned to another use and no longer processes crude oil
    status: Literal["operating", "stopped", "converting"]
    operator: _Text | None = None
    country: CountryCode
    location: Coordinate
    osm: Annotated[str, StringConstraints(pattern=r"^(way|relation)/\d+$")]
    group: _Slug | None = None
    #: millions of tonnes of crude oil a year, or barrels a day where the source counts so; never converted
    processing_mt: Annotated[float | None, Field(gt=0, le=30)] = None
    processing_barrels_per_day: Annotated[int | None, Field(ge=1_000, le=600_000)] = None
    note_hr: _Text | None = None
    note_en: _Text | None = None
    #: where the site, its operator and its status were read
    source: _Url
    checked: date

    def figures(self) -> list[float]:
        processed = (self.processing_mt, self.processing_barrels_per_day)
        return super().figures() + [f for f in processed if f is not None]

    @model_validator(mode="after")
    def _is_consistent(self) -> Site:
        stored = self.crude_m3 is not None or self.products_m3 is not None
        processed = self.processing_mt is not None or self.processing_barrels_per_day is not None
        if self.kind == "refinery" and (stored or self.group is not None):
            raise ValueError("a refinery has what it processes, not cubic metres or a group")
        if self.kind == "terminal" and processed:
            raise ValueError("a terminal has cubic metres, not what it processes")
        if self.processing_mt is not None and self.processing_barrels_per_day is not None:
            raise ValueError("give the processing in the source's own unit, not in both")
        if stored and self.group is not None:
            raise ValueError("a terminal has a capacity of its own or its group's, not both")
        if (self.note_hr is None) != (self.note_en is None):
            raise ValueError("a note needs both 'noteHr' and 'noteEn'")
        if self.status != "operating" and self.note_hr is None:
            raise ValueError("a site that does not operate needs a note saying so")
        return self


class OilSites(_Model):
    version: Literal[1]
    groups: tuple[Group, ...] = ()
    sites: Annotated[tuple[Site, ...], Field(min_length=1)]

    @model_validator(mode="after")
    def _ids_are_unique_and_groups_known(self) -> OilSites:
        for what, ids in (
            ("site ids", [site.id for site in self.sites]),
            ("OpenStreetMap ids", [site.osm for site in self.sites]),
            ("group ids", [group.id for group in self.groups]),
        ):
            if twice := sorted({each for each in ids if ids.count(each) > 1}):
                raise ValueError(f"duplicate {what} {twice}")
        used = {site.group for site in self.sites if site.group is not None}
        if used != {group.id for group in self.groups}:
            raise ValueError("every group needs a terminal, and every terminal's group must be listed")
        return self


def load(path: Path) -> OilSites:
    """Read the hand-kept list. It is read only when named, so a missing file is an error."""
    try:
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        raise OilSitesError(f"{path}: cannot read: {exc}") from exc
    try:
        return OilSites.model_validate(data)
    except ValidationError as exc:
        raise OilSitesError(f"{path}: {exc}") from exc


def check(
    listed: OilSites, distance: DistanceToCountry, scope: frozenset[str], *, tolerance_deg: float
) -> list[str]:
    """Problems that need the borders: a site of this build's countries that stands outside its own."""
    problems: list[str] = []
    for site in listed.sites:
        if site.country not in scope:
            continue
        lon, lat = site.location
        away = distance(site.country, lon, lat)
        if away is None or away > tolerance_deg:
            where = "in an unknown country" if away is None else f"{away:.2f}° from {site.country}"
            problems.append(f"oil site {site.id} at ({lon}, {lat}) is {where}")
    return problems


def report_unchecked(listed: OilSites, today: date) -> int:
    """Log every entry nobody has read again for a year; its number goes into the build's counters."""
    old = [site for site in listed.sites if today - site.checked > CHECK_EVERY]
    for site in old:
        log.warning(
            "hand-kept oil site not checked for a year",
            extra={"site": site.id, "checked": site.checked.isoformat(), "url": site.source},
        )
    return len(old)


def missing_areas(listed: OilSites, country: str, extract: Path) -> list[str]:
    """The country's sites whose area its OpenStreetMap extract no longer has, by site id.

    Looked up by id in the whole extract rather than through the prefilter: two of the areas carry no tag that
    says oil, and a pass of its own cannot change what the other layers get. The site stays on the map, since
    a redrawn area does not move a refinery; the log says which reference to renew.
    """
    wanted = {site.osm: site for site in listed.sites if site.country == country}
    if not wanted:
        return []
    ids = [int(ref.partition("/")[2]) for ref in wanted]
    kinds = {"w": "way", "r": "relation"}
    found = {
        f"{kinds[obj.type_str()]}/{obj.id}"
        for obj in osmium.FileProcessor(str(extract), osmium.osm.WAY | osmium.osm.RELATION).with_filter(
            osmium.filter.IdFilter(ids)
        )
    }
    missing = [site for ref, site in wanted.items() if ref not in found]
    for site in missing:
        log.warning(
            "hand-kept oil site's area is gone from OpenStreetMap", extra={"site": site.id, "osm": site.osm}
        )
    log.info("oil site areas looked up", extra={"country": country, "sites": len(wanted)})
    return [site.id for site in missing]


def document(listed: OilSites, scope: frozenset[str]) -> dict[str, Any] | None:
    """The published product, ordered by id; None when the list has no site in this build's countries."""
    sites = sorted((site for site in listed.sites if site.country in scope), key=lambda site: site.id)
    if not sites:
        return None
    used = {site.group for site in sites}
    return {
        "version": OIL_SITES_VERSION,
        "source": "Hand-kept list; each site names its sources",
        # the locations are OpenStreetMap's
        "license": "ODbL-1.0",
        "checked": min(site.checked for site in sites).isoformat(),
        "groups": [_plain(group) for group in listed.groups if group.id in used],
        "sites": [_plain(site) for site in sites],
    }


def _plain(record: _Model) -> dict[str, Any]:
    return record.model_dump(mode="json", by_alias=True, exclude_none=True)
