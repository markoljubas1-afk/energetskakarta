"""Day-ahead prices by month: how many hours and days the price was zero or below (Faza 40-3).

The live layer holds three days of prices and forgets them. The monthly reports want to say "in October
the exchange price was zero or below on 6 days", so this keeps, per month, a handful of totals of the
day-ahead auction in each country's price zone: the hours and days at or below zero, the lowest hour and the
average. Hourly values are the mean of what the auction reported for the hour (15-minute products since
2025), the same way the live layer makes its hours, so "an hour at or below zero" means the same in both.

Totals only, never hours: the document stays a few kilobytes however many years it covers. A month is
used by the report only when every one of its hours has a price (``reported == hours``); the current
month is stored as far as it has gone and refreshed daily. Nothing is estimated or filled in.

Croatia's prices must arrive, since the monthly reports rest on them. Another country's failure is logged and
its published months stay, so one silent zone does not hold back the rest; so do totals of its that contradict
one another.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from typing import Any, Protocol

from energymap.entsoe.client import EntsoeError, NoData
from energymap.entsoe.energy import TIMEZONE
from energymap.entsoe.live import PRICE_ZONES, _first_sequence, hourly, local_hours
from energymap.entsoe.parse import EntsoeParseError, Series
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger("energymap")

VERSION = 1
KEY = "energy/prices.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")
HOME = "HR"
# The price zone that stands for each country, as on the map (web/src/data/live.ts COUNTRY_PRICE_ZONE): Italy
# has seven, and its northern one borders the region. Bosnia and Herzegovina has no day-ahead price there.
COUNTRY_ZONES: dict[str, str] = {
    country: PRICE_ZONES[name]
    for country, name in (
        ("HR", "HR"),
        ("SI", "SI"),
        ("HU", "HU"),
        ("RS", "RS"),
        ("ME", "ME"),
        ("AT", "AT"),
        ("IT", "IT_NORD"),
        ("AL", "AL"),
        ("XK", "XK"),
    )
}

# Countries asked side by side. A month takes the platform about 20 seconds, so 27 months of nine countries one
# after another did not fit in an hour (30 December 2026); the client keeps to the request rate for all of them.
WORKERS = 4

# a country's months, by "2026-10"
Months = dict[str, dict[str, Any]]


class PriceSource(Protocol):
    def prices(self, zone: str, start: datetime, end: datetime) -> list[Series]: ...


class PriceDataError(ValueError):
    """The document is not publishable."""


def month_bounds(month: str) -> tuple[datetime, datetime]:
    """Local midnight at the start of ``month`` ("2026-10") and of the month after it."""
    year, number = (int(part) for part in month.split("-"))
    start = datetime(year, number, 1, tzinfo=TIMEZONE)
    end = datetime(year + (number == 12), number % 12 + 1, 1, tzinfo=TIMEZONE)
    return start, end


def months_back(today: date, count: int) -> list[str]:
    """The ``count`` months ending with the one ``today`` is in, oldest first."""
    result = []
    year, number = today.year, today.month
    for _ in range(count):
        result.append(f"{year:04d}-{number:02d}")
        year, number = (year - 1, 12) if number == 1 else (year, number - 1)
    return result[::-1]


def month_stats(series: list[Series], month: str) -> dict[str, Any] | None:
    """A month's totals from the auction's series; None when no hour of the month has a price."""
    start, end = month_bounds(month)
    hours = local_hours(start, end)
    values = hourly(_first_sequence(series), hours, complete=False)
    priced = [(hour, value) for hour, value in zip(hours, values, strict=True) if value is not None]
    if not priced:
        return None
    free = [(hour, value) for hour, value in priced if value <= 0]
    # the earliest hour wins a tie, so the answer does not depend on the order of the series
    lowest_hour, lowest = min(priced, key=lambda item: (item[1], item[0]))
    return {
        "hours": len(hours),
        "reported": len(priced),
        "freeHours": len(free),
        "freeDays": len({hour.date() for hour, _ in free}),
        "min": lowest,
        "minAt": lowest_hour.isoformat(),
        "average": round(sum(value for _, value in priced) / len(priced), 2),
    }


def gaps(series: list[Series], month: str) -> dict[str, dict[str, int]]:
    """The days with hours without a price before the month's last priced hour: how many, and how many
    of them another sequence of the answer does price: whether the platform lacks them or the choice does."""
    hours = local_hours(*month_bounds(month))
    values = hourly(_first_sequence(series), hours, complete=False)
    anywhere = hourly([interval for each in series for interval in each.intervals], hours, complete=False)
    last = max((index for index, value in enumerate(values) if value is not None), default=0)
    found: dict[str, dict[str, int]] = {}
    for hour, value, other in zip(hours[:last], values[:last], anywhere[:last], strict=True):
        if value is None:
            day = found.setdefault(hour.date().isoformat(), {"missing": 0, "elsewhere": 0})
            day["missing"] += 1
            day["elsewhere"] += other is not None
    return found


def collect(source: PriceSource, months: Sequence[str], country: str = HOME) -> Months:
    """The totals of each of ``months`` that the platform has prices for."""
    zone = COUNTRY_ZONES[country]
    found: Months = {}
    for month in months:
        start, end = month_bounds(month)
        try:
            series = source.prices(zone, start, end)
        except NoData:
            series = []
        stats = month_stats(series, month)
        if stats is None:
            log.warning("no day-ahead prices for the month", extra={"country": country, "month": month})
            continue
        if without := gaps(series, month):
            log.warning(
                "hours without a day-ahead price",
                extra={"country": country, "month": month, "days": without},
            )
        found[month] = stats
    return found


def collect_all(source: PriceSource, months: Sequence[str]) -> dict[str, Months]:
    """Every country's totals. Croatia's failure stops the run before the others are asked."""
    found = {HOME: collect(source, months, HOME)}
    others = [country for country in COUNTRY_ZONES if country != HOME]
    with ThreadPoolExecutor(max_workers=WORKERS, thread_name_prefix="entsoe-prices") as pool:
        answers = pool.map(lambda country: _collect_other(source, months, country), others)
        found.update(zip(others, answers, strict=True))
    return found


def _collect_other(source: PriceSource, months: Sequence[str], country: str) -> Months:
    """Another country's totals; none when it does not answer, and without those that cannot be true."""
    try:
        answer = collect(source, months, country)
    except (EntsoeError, EntsoeParseError) as error:
        log.warning(
            "no answer for a country's prices; keeping its published months",
            extra={"country": country, "error": str(error)},
        )
        return {}
    kept = {month: stats for month, stats in answer.items() if consistent(stats)}
    if dropped := sorted(answer.keys() - kept.keys()):
        log.warning("price totals contradict one another", extra={"country": country, "months": dropped})
    return kept


def _laid_over(before: Months, fresh: Months, country: str) -> Months:
    """The published months with the freshly fetched ones laid over them. A month that was complete stays
    as it is when the new answer for it has fewer hours: the platform dropping history must not undo it."""
    months = dict(before)
    for month, stats in fresh.items():
        known = months.get(month)
        if known is not None and known.get("reported", 0) > stats["reported"]:
            log.warning(
                "fewer priced hours than published; keeping the published month",
                extra={"country": country, "month": month},
            )
            continue
        months[month] = stats
    return dict(sorted(months.items()))


def merge(published: dict[str, Any] | None, fresh: dict[str, Months], now: datetime) -> dict[str, Any]:
    """The published document with every country's fresh months laid over its own. A country that never had a
    price is left out; Croatia stays even when empty, so that ``validate`` refuses the document."""
    zones = published.get("zones", {}) if published and published.get("version") == VERSION else {}
    laid = {
        country: _laid_over(zones.get(country, {}).get("months", {}), fresh.get(country, {}), country)
        for country in COUNTRY_ZONES
    }
    return {
        "version": VERSION,
        "generatedAt": now.isoformat(),
        "source": "ENTSO-E Transparency Platform",
        "timezone": str(TIMEZONE),
        "zones": {
            country: {"zone": COUNTRY_ZONES[country], "months": months}
            for country, months in laid.items()
            if months or country == HOME
        },
    }


def consistent(stats: dict[str, Any]) -> bool:
    """Whether a month's totals can all be true at once."""
    ordered = 0 < stats["reported"] <= stats["hours"] and 0 <= stats["freeDays"] <= stats["freeHours"]
    return bool(
        ordered
        and stats["freeHours"] <= stats["reported"]
        and (stats["min"] <= 0) == (stats["freeHours"] > 0)
    )


def validate(document: dict[str, Any]) -> None:
    zones = document.get("zones")
    if document.get("version") != VERSION or not isinstance(zones, dict) or not zones:
        raise PriceDataError("no price zone in the document; keeping what is published")
    for name, zone in zones.items():
        months = zone.get("months")
        if not isinstance(months, dict) or not months:
            raise PriceDataError(f"{name}: no month has prices; keeping what is published")
        for month, stats in months.items():
            if not consistent(stats):
                raise PriceDataError(f"{name} {month}: the totals contradict one another")


def publish_prices(
    store: ObjectStore, source: PriceSource, months: Sequence[str], now: datetime
) -> dict[str, Any]:
    """Fetch ``months``, lay them over what is published, validate and publish. A failed validation leaves
    the published document as it was."""
    stored = store.get_bytes(KEY)
    try:
        published = json.loads(stored) if stored is not None else None
    except ValueError:
        published = None
    document = merge(published if isinstance(published, dict) else None, collect_all(source, months), now)
    validate(document)
    store.put_bytes(KEY, json.dumps(document, separators=(",", ":")).encode(), META)
    log.info(
        "published monthly day-ahead price totals",
        extra={"months": {country: len(zone["months"]) for country, zone in document["zones"].items()}},
    )
    return document
