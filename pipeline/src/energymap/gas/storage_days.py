"""Gas in storage per country and gas day, this gas year and the one before (S-1), from GIE AGSI.

The map's storage document (``agsi``) holds each facility's last 30 days; the month-ends (``storage_months``)
one figure a month. Neither answers "how full is it today against the same day last year" or "how fast is
it being drawn down against last winter". This keeps a country's daily totals from the start of the previous
gas year (1 October) to the latest gas day: the previous season whole and the current one so far.

A country's day is the sum of its facilities: gas in storage over working volume for the fill, injection and
withdrawal added up. A day counts only when every facility of the country reported it with volumes; one that
is missing makes the day empty (null), never a smaller total that would look like a drop. A day is marked
estimated when any facility reported it as estimated (E).

The platform corrects a day the morning after (E becomes C), so a freshly read day replaces the published
one; the rest of the published days are kept. A normal run reads two weeks; a run that finds the window's
first day missing from what is published reads the whole window once. GIE is named as the source wherever
the figures are shown.
"""

from __future__ import annotations

import json
import logging
from datetime import date, datetime, timedelta
from typing import Any

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from energymap.gas.agsi import (
    ATTRIBUTION,
    FRESH_DAYS,
    LICENSE,
    LISTING_URL,
    MAX_FULL,
    SOURCE,
    SOURCE_URL,
    AgsiError,
    _day,
    _get,
    _number,
    api_key,
    datasets,
)
from energymap.gas.storage_months import history_rows
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger("energymap")

VERSION = 1
KEY = "gas/storage-days.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")
#: what a normal run reads: the days the platform may still correct, with room for a missed run
RECENT_DAYS = 14
#: a gas year starts on 1 October (gas day 06:00 CET; the date is what the platform reports)
GAS_YEAR_MONTH = 10
#: upper bound for ``--days``: two gas years and a little
MAX_DAYS = 800


class StorageDaysError(ValueError):
    """The document is not publishable."""


def window_start(today: date) -> date:
    """The first day kept: 1 October of the gas year before the current one."""
    year = today.year if today.month >= GAS_YEAR_MONTH else today.year - 1
    return date(year - 1, GAS_YEAR_MONTH, 1)


class FacilityDay(BaseModel):
    """One facility's figures for one gas day, as far as it reported them."""

    model_config = ConfigDict(frozen=True)

    stored_twh: float | None
    capacity_twh: float | None
    injection_gwh: float | None
    withdrawal_gwh: float | None
    estimated: bool


def facility_days(rows: list[dict[str, Any]], start: date) -> dict[str, FacilityDay]:
    """A facility's rows by gas day, from ``start`` on; rows without a date are dropped."""
    days: dict[str, FacilityDay] = {}
    for row in rows:
        day = _day(row.get("gasDayStart"))
        if day is None or day < start:
            continue
        days[day.isoformat()] = FacilityDay(
            stored_twh=_number(row.get("gasInStorage")),
            capacity_twh=_number(row.get("workingGasVolume")),
            injection_gwh=_number(row.get("injection")),
            withdrawal_gwh=_number(row.get("withdrawal")),
            estimated=row.get("status") == "E",
        )
    return days


class CountryDay(BaseModel):
    """A country's total for one gas day."""

    model_config = ConfigDict(frozen=True)

    full: float = Field(ge=0, le=MAX_FULL)
    stored_twh: float = Field(ge=0)
    injection_gwh: float | None = Field(ge=0)
    withdrawal_gwh: float | None = Field(ge=0)
    estimated: bool


def country_days(facilities: list[dict[str, FacilityDay]]) -> dict[str, CountryDay]:
    """A country's days from its facilities' days: only the days every facility reported with volumes."""
    totals: dict[str, CountryDay] = {}
    for day in sorted({day for days in facilities for day in days}):
        reported = [days.get(day) for days in facilities]
        if any(f is None or f.stored_twh is None or not f.capacity_twh for f in reported):
            continue
        present = [f for f in reported if f is not None]
        stored = sum(f.stored_twh or 0.0 for f in present)
        capacity = sum(f.capacity_twh or 0.0 for f in present)
        injections = [f.injection_gwh for f in present]
        withdrawals = [f.withdrawal_gwh for f in present]
        totals[day] = CountryDay(
            full=round(stored / capacity * 100, 2),
            stored_twh=round(stored, 4),
            # a flow the platform left out for one facility leaves the country's flow unknown that day
            injection_gwh=None if None in injections else round(sum(v or 0.0 for v in injections), 1),
            withdrawal_gwh=None if None in withdrawals else round(sum(v or 0.0 for v in withdrawals), 1),
            estimated=any(f.estimated for f in present),
        )
    return totals


def collect(
    client: httpx.Client, scope: frozenset[str], days: int, start: date
) -> dict[str, dict[str, CountryDay]]:
    """Country → gas day → its total, for the countries of ``scope`` whose facilities all answered.

    A facility that cannot be read leaves its country out of this run (its published days stay): a total
    without it would be a smaller country, not a true one (L-058: the other countries are still read).
    """
    key = api_key()
    listing = _get(client, LISTING_URL, key, {"show": "listing"})
    wanted = [dataset for dataset in datasets(listing, scope) if dataset.facility_eic]
    if not wanted:
        raise AgsiError(f"the listing has no storage facility for {', '.join(sorted(scope))}")
    by_country: dict[str, list[dict[str, FacilityDay]]] = {}
    failed: set[str] = set()
    for dataset in wanted:
        if dataset.country in failed:
            continue
        try:
            if not dataset.url:
                raise AgsiError("the listing gives no address for this facility")
            found = facility_days(history_rows(client, key, dataset.url, days), start)
        except AgsiError as exc:
            log.warning(
                "AGSI facility unavailable: its country is left as published",
                extra={"facility": dataset.facility_eic, "country": dataset.country, "error": str(exc)},
            )
            failed.add(dataset.country)
            continue
        by_country.setdefault(dataset.country, []).append(found)
    return {
        country: country_days(facilities)
        for country, facilities in sorted(by_country.items())
        if country not in failed
    }


class CountrySeries(BaseModel):
    """One country's figures, a value per day of the document's ``days`` (null: no total that day)."""

    model_config = ConfigDict(populate_by_name=True)

    full: list[float | None]
    stored_twh: list[float | None] = Field(alias="storedTwh")
    injection_gwh: list[float | None] = Field(alias="injectionGwh")
    withdrawal_gwh: list[float | None] = Field(alias="withdrawalGwh")
    estimated: list[bool]


class StorageDays(BaseModel):
    """The published document: days ascending, and for each country its series over those days."""

    model_config = ConfigDict(populate_by_name=True)

    version: int = VERSION
    generated_at: str = Field(alias="generatedAt")
    source: str = SOURCE
    source_url: str = Field(default=SOURCE_URL, alias="sourceUrl")
    attribution: str = Field(default=ATTRIBUTION, min_length=1)
    license: str = LICENSE
    #: 1 October of the previous gas year: the first day the document can hold
    start: str
    days: list[str] = Field(min_length=1)
    countries: dict[str, CountrySeries] = Field(min_length=1)

    @model_validator(mode="after")
    def _aligned(self) -> StorageDays:
        if self.days != sorted(set(self.days)) or self.days[0] < self.start:
            raise ValueError("days must be ascending, unique and within the window")
        for country, series in self.countries.items():
            columns = (series.full, series.stored_twh, series.injection_gwh, series.withdrawal_gwh)
            if any(len(column) != len(self.days) for column in (*columns, series.estimated)):
                raise ValueError(f"{country}: a series does not match the days")
            if any(v is not None and not 0 <= v <= MAX_FULL for v in series.full):
                raise ValueError(f"{country}: a fill outside 0 to {MAX_FULL:g} %")
        return self


def published_days(document: Any) -> dict[str, dict[str, CountryDay]]:
    """The published document back as country → day → total; an unreadable one counts as nothing."""
    try:
        parsed = StorageDays.model_validate(document)
    except ValidationError:
        return {}
    found: dict[str, dict[str, CountryDay]] = {}
    for country, series in parsed.countries.items():
        days: dict[str, CountryDay] = {}
        for index, day in enumerate(parsed.days):
            full, stored = series.full[index], series.stored_twh[index]
            if full is None or stored is None:
                continue
            days[day] = CountryDay(
                full=full,
                stored_twh=stored,
                injection_gwh=series.injection_gwh[index],
                withdrawal_gwh=series.withdrawal_gwh[index],
                estimated=series.estimated[index],
            )
        found[country] = days
    return found


def merge(
    published: dict[str, dict[str, CountryDay]],
    fresh: dict[str, dict[str, CountryDay]],
    now: datetime,
) -> StorageDays:
    """The published days with the fresh ones laid over them (a correction replaces the day), trimmed to
    the window. Days run without gaps from the first to the last day any country has."""
    start = window_start(now.date())
    countries: dict[str, dict[str, CountryDay]] = {c: dict(days) for c, days in published.items()}
    for country, days in fresh.items():
        countries.setdefault(country, {}).update(days)
    kept = {
        country: {day: total for day, total in days.items() if day >= start.isoformat()}
        for country, days in countries.items()
    }
    kept = {country: days for country, days in sorted(kept.items()) if days}
    every = sorted({day for days in kept.values() for day in days})
    if not every:
        raise StorageDaysError("no country has a day of storage; keeping what is published")
    first, last = date.fromisoformat(every[0]), date.fromisoformat(every[-1])
    span = [(first + timedelta(days=n)).isoformat() for n in range((last - first).days + 1)]

    def column(days: dict[str, CountryDay], read: str) -> list[Any]:
        return [getattr(days[day], read) if day in days else None for day in span]

    return StorageDays(
        generated_at=now.isoformat(),
        start=start.isoformat(),
        days=span,
        countries={
            country: CountrySeries(
                full=column(days, "full"),
                stored_twh=column(days, "stored_twh"),
                injection_gwh=column(days, "injection_gwh"),
                withdrawal_gwh=column(days, "withdrawal_gwh"),
                estimated=[days[day].estimated if day in days else False for day in span],
            )
            for country, days in kept.items()
        },
    )


def validate(document: StorageDays, today: date) -> None:
    """What the model cannot check alone: no day after today, and the latest day still fresh."""
    last = date.fromisoformat(document.days[-1])
    if last > today:
        raise StorageDaysError(f"a gas day after today ({last}); keeping what is published")
    if (today - last).days > FRESH_DAYS:
        raise StorageDaysError(f"the latest gas day is {last}, too old to publish; keeping what is published")


def days_to_read(published: dict[str, dict[str, CountryDay]], today: date, asked: int | None) -> int:
    """How many days back to ask for: what the caller asked; else the whole window when the published
    document does not reach its first day (a first run, or a new gas year), else the recent days."""
    if asked is not None:
        return asked
    start = window_start(today)
    reaches = bool(published) and all(
        min(days) <= (start + timedelta(days=FRESH_DAYS)).isoformat() for days in published.values() if days
    )
    return RECENT_DAYS if reaches else min(MAX_DAYS, (today - start).days + 1)


def publish_days(
    store: ObjectStore,
    client: httpx.Client,
    scope: frozenset[str],
    now: datetime,
    days: int | None = None,
) -> StorageDays:
    """Read, lay over what is published, validate and publish. A failed validation leaves the published
    document as it was."""
    stored = store.get_bytes(KEY)
    try:
        previous = published_days(json.loads(stored)) if stored is not None else {}
    except ValueError:
        previous = {}
    start = window_start(now.date())
    asked = days_to_read(previous, now.date(), days)
    document = merge(previous, collect(client, scope, asked, start), now)
    validate(document, now.date())
    payload = document.model_dump(mode="json", by_alias=True)
    store.put_bytes(KEY, json.dumps(payload, separators=(",", ":")).encode(), META)
    log.info(
        "published daily gas storage",
        extra={"countries": sorted(document.countries), "days": len(document.days), "read": asked},
    )
    return document
