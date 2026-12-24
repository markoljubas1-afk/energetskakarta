"""Installed generation capacity per production type (ENTSO-E A68), by country and year, for the site.

The survey (``capacity.py``, 2026-11-27) showed what the platform has: every country of the map from 2015
(Bosnia and Herzegovina from 2017), published for the year ahead (process type A33), so a December run
already finds the next year for some countries and not yet for others. Italy publishes on the country's
area only (its bidding zones came back empty), so each country's own area is asked, every year from 2015
to the next.

A year's figure is the capacity at the start of that year. The production types are joined into the map's
technologies (``PSR_TECHNOLOGY``: run-of-river and reservoir are both hydro); a type reported with 0 MW is
not a source the country has and is left out. Slovenia's nuclear line is the whole of Krško (700 MW); half
of it is Croatia's by treaty, which the pages say where they show it.

The document is published only when it is whole: any failed request fails the fetch, every country has at
least one year, a country's latest total is not less than half of the year before, and against the published
document no country lost a year (``--allow-drop`` accepts that). A year whose wind or solar falls steeply is
kept out and listed in ``withheld`` (``without_broken_years``). Licence: the platform's terms of use, source
acknowledged (as for the generation data).

Albania and Kosovo (Faza AX, step AX-2; surveys of 2026-12-08):

* Kosovo publishes A68 only for 2021 to 2023. As for solar per inhabitant (the owner's decision of
  2026-12-08, "zadnja godina"), a country whose last year is ``LAG_YEARS`` or more before the newest
  country's is listed in ``behind`` with its own years and does not hold the year of comparison back.
* Serbia's lignite includes TE Kosovo A (610 MW) and B (678 MW) in every year (5.6-6.0 GW; its A71 lists
  both units), and Kosovo lists the same units. The figures stay as each country publishes them (decision
  3 (a) of 2026-12-08); ``overlaps`` names the units counted in both, for the years both list them, so that a
  sum over the region counts them once and the pages can say so.
"""

from __future__ import annotations

import hashlib
import json
import logging
from collections.abc import Iterable
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel

from energymap.entsoe.capacity import FIRST_YEAR, PER_TYPE, YEAR_AHEAD, parse_capacity, year_window
from energymap.entsoe.client import AREAS, EntsoeClient, NoData
from energymap.entsoe.energy import PSR_TECHNOLOGY
from energymap.publish import ObjectMeta, ObjectStore
from energymap.schema import Technology

log = logging.getLogger(__name__)

VERSION = 1
KEY = "energy/capacity.json"
# changes about once a year; an hour in caches is nothing
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")
SOURCE = "ENTSO-E Transparency Platform"
SOURCE_URL = "https://transparency.entsoe.eu/"
LICENSE = "ENTSO-E Transparency Platform terms of use"
#: a country's latest total below this share of the year before is a broken answer, not a closure
MIN_KEPT = 0.5
#: wind and solar only grow; a year that has less than this share of the year before, and this many MW less,
#: is a broken figure. Of every country and year from 2015 this finds one: Italy 2027 (measured 2026-12-24).
MIN_KEPT_GROWING = 0.75
MIN_FALL_MW = 200.0
_GROWING = (Technology.WIND, Technology.SOLAR)
#: a country whose last year is this much older than the newest country's is shown with its own years
LAG_YEARS = 2

_CONFIG = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True)


class InstalledDataError(ValueError):
    """The installed capacity document is not publishable."""


class Year(BaseModel):
    """One country's year: MW per technology at its start, and their sum."""

    model_config = _CONFIG

    year: int
    total: float = Field(gt=0)
    mw: dict[Technology, float]

    @model_validator(mode="after")
    def _total_is_the_sum(self) -> Year:
        if any(value <= 0 for value in self.mw.values()):
            raise ValueError(f"{self.year}: every technology listed must have capacity")
        if abs(self.total - round(sum(self.mw.values()), 1)) > 0.05:
            raise ValueError(f"{self.year}: total {self.total} is not the sum of the technologies")
        return self


class Withheld(BaseModel):
    """A year the platform lists that is not shown, and why."""

    model_config = _CONFIG

    country: str
    year: int
    reason: str


def without_broken_years(country: str, years: list[Year]) -> tuple[list[Year], list[Withheld]]:
    """The years without those whose wind or solar fell steeply from the last year kept.

    For 2027 Italy's list has half of its wind and solar and 10 GW more of "other": the total grew, so
    ``MIN_KEPT`` could not see it. Other sources are not looked at: coal plants do close, and countries do
    move capacity between types."""
    kept: list[Year] = []
    withheld: list[Withheld] = []
    for each in years:
        fallen = [
            f"{tech.value} {before:g} MW in {kept[-1].year}, {now:g} MW in {each.year}"
            for tech in _GROWING
            if kept
            and (before := kept[-1].mw.get(tech, 0.0)) - (now := each.mw.get(tech, 0.0)) > MIN_FALL_MW
            and now < MIN_KEPT_GROWING * before
        ]
        if fallen:
            withheld.append(Withheld(country=country, year=each.year, reason="; ".join(fallen)))
        else:
            kept.append(each)
    return kept, withheld


class Overlap(BaseModel):
    """Units the platform lists in two countries' capacity, and the years both list them."""

    model_config = _CONFIG

    countries: tuple[str, str]
    technology: Technology
    mw: float = Field(gt=0)
    units: list[str] = Field(min_length=1)
    #: the units' list (A71) the overlap was read from
    evidence: str
    years: list[int]


#: TE Kosovo A and B: in Serbia's A71 for 2027 and in Kosovo's, both lignite (capacity survey 2026-12-08)
OVERLAPS: tuple[tuple[tuple[str, str], Technology, float, tuple[str, ...], str], ...] = (
    (
        ("RS", "XK"),
        Technology.LIGNITE,
        1288.0,
        ("TE Kosovo A (610 MW)", "TE Kosovo B (678 MW)"),
        "ENTSO-E A71, Serbia and Kosovo, survey of 2026-12-08",
    ),
)


def overlaps_in(countries: dict[str, list[Year]]) -> list[Overlap]:
    """Each known overlap, with the years in which both of its countries list at least its capacity."""
    found: list[Overlap] = []
    for pair, technology, mw, units, evidence in OVERLAPS:
        if not all(code in countries for code in pair):
            continue
        by_year = [{each.year: each.mw.get(technology, 0.0) for each in countries[code]} for code in pair]
        years = sorted(
            y for y in by_year[0].keys() & by_year[1].keys() if min(by_year[0][y], by_year[1][y]) >= mw
        )
        if years:
            found.append(
                Overlap(
                    countries=pair,
                    technology=technology,
                    mw=mw,
                    units=list(units),
                    evidence=evidence,
                    years=years,
                )
            )
    return found


def behind_of(countries: dict[str, list[Year]]) -> list[str]:
    newest = max(years[-1].year for years in countries.values())
    return [code for code, years in countries.items() if years[-1].year <= newest - LAG_YEARS]


class Installed(BaseModel):
    model_config = _CONFIG

    version: Literal[1]
    source: str
    source_url: str
    license: str
    document_type: Literal["A68"]
    retrieved_at: str
    #: the latest year every country not ``behind`` has: the year the countries are compared in
    year: int
    #: per country, its years ascending
    countries: dict[str, list[Year]]
    #: countries whose last year is LAG_YEARS or more before the newest country's, shown with their own years
    behind: list[str] = Field(default_factory=list)
    #: units counted in two countries' figures, for the years both list them
    overlaps: list[Overlap] = Field(default_factory=list)
    #: years the platform lists that are left out as broken
    withheld: list[Withheld] = Field(default_factory=list)
    #: of the countries and their years only, so a run that found the same figures changes nothing
    content_hash: str

    @model_validator(mode="after")
    def _whole(self) -> Installed:
        if not self.countries:
            raise ValueError("no country")
        for code, years in self.countries.items():
            if code not in AREAS:
                raise ValueError(f"{code} is not a country of the map")
            listed = [each.year for each in years]
            if not listed:
                raise ValueError(f"{code} has no year")
            if listed != sorted(set(listed)):
                raise ValueError(f"{code}: years must ascend")
            if len(years) > 1 and years[-1].total < MIN_KEPT * years[-2].total:
                raise ValueError(
                    f"{code}: the total fell from {years[-2].total:g} MW in {years[-2].year} "
                    f"to {years[-1].total:g} MW in {years[-1].year}"
                )
        if self.behind != behind_of(self.countries) or len(self.behind) >= len(self.countries) / 2:
            raise ValueError(f"behind must be the countries far behind, fewer than half: {self.behind}")
        shared = set.intersection(
            *(
                {each.year for each in years}
                for code, years in self.countries.items()
                if code not in self.behind
            )
        )
        if not shared or self.year != max(shared):
            raise ValueError(f"year {self.year} is not the latest year every country has")
        if self.overlaps != overlaps_in(self.countries):
            raise ValueError("overlaps do not match the countries' figures")
        if self.content_hash != content_hash(self.countries):
            raise ValueError("contentHash does not match the content")
        return self


def content_hash(countries: dict[str, list[Year]]) -> str:
    canonical = json.dumps(
        {code: [each.model_dump(mode="json") for each in years] for code, years in countries.items()},
        sort_keys=True,
    )
    return hashlib.sha256(canonical.encode()).hexdigest()


def _year_of(client: EntsoeClient, country: str, year: int) -> Year | None:
    """The country's capacity at the start of the year, per technology; None when the platform has none."""
    start, end = year_window(year)
    try:
        body = client.raw(
            {"documentType": PER_TYPE, "processType": YEAR_AHEAD, "in_Domain": AREAS[country]}, start, end
        )
    except NoData:
        return None
    by_tech: dict[Technology, float] = {}
    for row in parse_capacity(body):
        if row.year != year or row.mw <= 0:
            continue
        tech = PSR_TECHNOLOGY.get(row.psr_type or "")
        if tech is None:
            raise InstalledDataError(f"{country} {year}: unknown production type {row.psr_type}")
        by_tech[tech] = by_tech.get(tech, 0.0) + row.mw
    if not by_tech:
        return None
    mw = {tech: round(value, 1) for tech, value in sorted(by_tech.items())}
    return Year(year=year, total=round(sum(mw.values()), 1), mw=mw)


def collect(client: EntsoeClient, now: datetime, countries: Iterable[str]) -> Installed:
    """Every country's years from FIRST_YEAR to the next one. A failed request raises: nothing is half
    fetched."""
    found: dict[str, list[Year]] = {}
    withheld: list[Withheld] = []
    for country in countries:
        years = [
            each
            for year in range(FIRST_YEAR, now.year + 2)
            if (each := _year_of(client, country, year)) is not None
        ]
        if not years:
            raise InstalledDataError(f"{country} has no year of installed capacity")
        years, broken = without_broken_years(country, years)
        for item in broken:
            log.warning(
                "installed capacity year withheld",
                extra={"country": country, "year": item.year, "reason": item.reason},
            )
        withheld += broken
        found[country] = years
        log.info(
            "installed capacity", extra={"country": country, "first": years[0].year, "last": years[-1].year}
        )
    behind = behind_of(found)
    shared = set.intersection(
        *({each.year for each in years} for code, years in found.items() if code not in behind)
    )
    if not shared:
        raise InstalledDataError("no year is published for every country")
    try:
        return Installed(
            version=VERSION,
            source=SOURCE,
            source_url=SOURCE_URL,
            license=LICENSE,
            document_type=PER_TYPE,
            retrieved_at=now.isoformat(),
            year=max(shared),
            countries=found,
            behind=behind,
            overlaps=overlaps_in(found),
            withheld=withheld,
            content_hash=content_hash(found),
        )
    except ValueError as exc:
        raise InstalledDataError(str(exc)) from exc


def parse(raw: Any) -> Installed:
    """A document read back from disk or the bucket, checked as strictly as one just collected."""
    try:
        return Installed.model_validate(raw)
    except ValueError as exc:
        raise InstalledDataError(f"not an installed capacity document: {exc}") from exc


def dump(document: Installed) -> dict[str, Any]:
    return document.model_dump(mode="json", by_alias=True)


def losses(published: Installed, document: Installed) -> list[str]:
    """Every published country and year the new document neither has nor names as withheld."""
    lost: list[str] = []
    withheld = {(each.country, each.year) for each in document.withheld}
    for code, years in published.countries.items():
        have = {each.year for each in document.countries.get(code, [])}
        lost += [
            f"{code} {each.year}"
            for each in years
            if each.year not in have | {y for c, y in withheld if c == code}
        ]
    return lost


def publish_installed(store: ObjectStore, document: Installed, *, allow_drop: bool = False) -> bool:
    """Replace the published document; ``False`` when its content is unchanged.

    A document that lost a published country or year (a truncated answer, not a revision) is refused unless
    ``allow_drop``, and the published one stays. The bucket decides (L-015).
    """
    raw = store.get_bytes(KEY)
    if raw is not None:
        try:
            published = parse(json.loads(raw))
        except json.JSONDecodeError as exc:
            raise InstalledDataError(f"the published {KEY} is not JSON ({exc})") from exc
        lost = losses(published, document)
        if lost and not allow_drop:
            shown = ", ".join(lost[:6]) + ("…" if len(lost) > 6 else "")
            raise InstalledDataError(
                f"{len(lost)} published years are missing ({shown}); use --allow-drop if that is right"
            )
        if published.content_hash == document.content_hash:
            log.info("installed capacity unchanged", extra={"year": document.year})
            return False
    store.put_bytes(KEY, json.dumps(dump(document), separators=(",", ":")).encode(), META)
    log.info(
        "published installed capacity",
        extra={"year": document.year, "countries": {c: y[-1].year for c, y in document.countries.items()}},
    )
    return True
