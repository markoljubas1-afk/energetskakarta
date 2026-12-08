"""Electricity across each border, month by month (ENTSO-E A11 physical flows): the published document (R-2b).

The survey (``exchange.py``, R-2a, run of 2026-12-03) settled which pair of area codes measures each border:
one code per country, the same for every month the border existed. Italy answers under its country code
(the zones give the same or less), Germany under ``10Y1001A1001A83F`` (which, unlike DE-LU, also covers the
time before October 2018), Ukraine under its country code (from 2018), Kosovo under its own (from 2021). So
there is no fallback at run time: a border is asked under its pair, and a month it has no answer for stays
empty. Serbia-Albania answered nothing in any window and is left out.

The document ``energy/exchange.json`` holds, for every local month since January 2015, per border and
direction, the energy that physically crossed (GWh) and the share of the month's hours the platform reported
(coverage). Physical flow is not trade: a contract between two countries may be delivered across a third, and
Eurostat's trade by partner differs from these figures on some borders (Slovenia-Croatia, Italy-France…).

Daily, the current and the previous month are fetched again and laid over what is published; a month whose new
answer covers less of it than the published one keeps the published (the platform losing history for a while
must not undo it), and a border whose request fails keeps its months. Nothing is estimated or filled in.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Mapping, Sequence
from datetime import date, datetime
from typing import Any

from energymap.entsoe.client import AREAS, EntsoeError, NoData
from energymap.entsoe.energy import TIMEZONE
from energymap.entsoe.exchange import (
    ALL_BORDERS,
    MAX_COVERAGE,
    OUTSIDE,
    FlowSource,
    Month,
    month_bounds,
    monthly,
)
from energymap.entsoe.parse import EntsoeParseError
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

VERSION = 1
KEY = "energy/exchange.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")
SOURCE = "ENTSO-E Transparency Platform"
SOURCE_URL = "https://transparency.entsoe.eu/"
LICENSE = "ENTSO-E Transparency Platform terms of use"
#: the first month of the document: the platform's flows start in 2015
FIRST_MONTH = "2015-01"
#: at most this many months in one request (the platform answers a year at a time)
MONTHS_PER_REQUEST = 12
#: the newest month with a figure may be at most this many days old, or nothing is published
MAX_AGE_DAYS = 45

#: the one code each country's side of a border is asked under (the survey of 2026-12-03)
CODES: dict[str, str] = {
    **AREAS,
    **OUTSIDE,
    "DE": "10Y1001A1001A83F",
    "UA": "10Y1001C--00003F",
}
#: borders left out. Serbia-Albania answered nothing in the survey of 2026-12-03 and, in that of 2026-12-08,
#: only from 2016 to 2018, before Kosovo had its own area (the lines are Kosovo's to Albania, listed under
#: Serbia). Albania-North Macedonia answered nothing in any window (2026-12-08).
SILENT: frozenset[tuple[str, str]] = frozenset({("RS", "AL"), ("AL", "MK")})
BORDERS: tuple[tuple[str, str], ...] = tuple(border for border in ALL_BORDERS if border not in SILENT)
DIRECTIONS = ("forward", "backward")


class ExchangeDataError(ValueError):
    """The document is not publishable."""


def months_between(first: str, last: str) -> list[str]:
    """Every month from ``first`` to ``last`` ("2015-01", "2026-12"), both included."""
    year, number = int(first[:4]), int(first[5:])
    result: list[str] = []
    while f"{year:04d}-{number:02d}" <= last:
        result.append(f"{year:04d}-{number:02d}")
        year, number = (year + 1, 1) if number == 12 else (year, number + 1)
    return result


def months_back(today: date, count: int) -> list[str]:
    """The ``count`` months ending with the one ``today`` is in, oldest first, from ``FIRST_MONTH`` on."""
    year, number = today.year, today.month
    result: list[str] = []
    for _ in range(count):
        month = f"{year:04d}-{number:02d}"
        if month < FIRST_MONTH:
            break
        result.append(month)
        year, number = (year - 1, 12) if number == 1 else (year, number - 1)
    return result[::-1]


def spans(months: Sequence[str]) -> list[list[str]]:
    """``months`` (ascending) cut into runs of consecutive months, at most ``MONTHS_PER_REQUEST`` each."""
    runs: list[list[str]] = []
    for month in months:
        last = runs[-1] if runs else None
        if last and len(last) < MONTHS_PER_REQUEST and months_between(last[-1], month)[1:] == [month]:
            last.append(month)
        else:
            runs.append([month])
    return runs


Direction = dict[str, Month]
"""A border's months in one direction."""


def _direction(source: FlowSource, sender: str, receiver: str, months: Sequence[str]) -> Direction:
    """The asked months with a figure, from ``sender`` to ``receiver``. A failed request raises."""
    found: Direction = {}
    for run in spans(months):
        start, _ = month_bounds(run[0])
        _, end = month_bounds(run[-1])
        try:
            series = source.flows(CODES[sender], CODES[receiver], start, end)
        except NoData:
            continue
        found.update(
            {
                month: figure
                for month, figure in monthly(iv for each in series for iv in each.intervals).items()
                if month in run
            }
        )
    return found


def collect(
    source: FlowSource, months: Sequence[str], borders: Sequence[tuple[str, str]] = BORDERS
) -> dict[str, dict[str, Direction]]:
    """Per border ("AT-HU") and direction, the asked months that have a figure. A border whose request fails
    is left out, so its published months stay as they are."""
    result: dict[str, dict[str, Direction]] = {}
    for a, b in borders:
        name = f"{a}-{b}"
        try:
            result[name] = {
                "forward": _direction(source, a, b, months),
                "backward": _direction(source, b, a, months),
            }
        except (EntsoeError, EntsoeParseError) as exc:
            log.warning(
                "border not fetched; keeping what is published", extra={"border": name, "error": str(exc)}
            )
            continue
        log.info("border fetched", extra={"border": name, "months": len(result[name]["forward"])})
    return result


def _published_months(published: Mapping[str, Any] | None) -> dict[str, dict[str, Direction]]:
    """The published document's figures, as ``collect`` gives them."""
    if not published or published.get("version") != VERSION:
        return {}
    months = published.get("months", [])
    result: dict[str, dict[str, Direction]] = {}
    for border in published.get("borders", []):
        sides: dict[str, Direction] = {}
        for key in DIRECTIONS:
            side = border.get(key, {})
            sides[key] = {
                month: Month(gwh=gwh, coverage=coverage)
                for month, gwh, coverage in zip(
                    months, side.get("gwh", []), side.get("coverage", []), strict=False
                )
                if gwh is not None
            }
        result[border["id"]] = sides
    return result


def merge(
    published: Mapping[str, Any] | None, fresh: Mapping[str, Mapping[str, Direction]], now: datetime
) -> dict[str, Any]:
    """The published months with the fresh ones laid over them, as the document. A fresh month that covers
    less than the published one does not replace it; one with overlapping series is dropped."""
    figures = _published_months(published)
    for name, sides in fresh.items():
        border = figures.setdefault(name, {key: {} for key in DIRECTIONS})
        for key in DIRECTIONS:
            for month, figure in sides.get(key, {}).items():
                if figure.coverage > MAX_COVERAGE:
                    log.warning(
                        "overlapping series; month dropped",
                        extra={"border": name, "direction": key, "month": month, "coverage": figure.coverage},
                    )
                    continue
                before = border[key].get(month)
                if before is not None and before.coverage > figure.coverage:
                    log.warning(
                        "less of the month than published; keeping the published",
                        extra={"border": name, "direction": key, "month": month},
                    )
                    continue
                border[key][month] = figure
    last = max(
        (month for sides in figures.values() for side in sides.values() for month in side),
        default=FIRST_MONTH,
    )
    months = months_between(FIRST_MONTH, last)
    borders = []
    for a, b in BORDERS:
        sides = figures.get(f"{a}-{b}", {key: {} for key in DIRECTIONS})
        entry: dict[str, Any] = {"id": f"{a}-{b}", "a": a, "b": b, "aEic": CODES[a], "bEic": CODES[b]}
        for key in DIRECTIONS:
            side = sides.get(key, {})
            entry[key] = {
                "gwh": [side[month].gwh if month in side else None for month in months],
                "coverage": [side[month].coverage if month in side else 0.0 for month in months],
            }
        borders.append(entry)
    return {
        "version": VERSION,
        "generatedAt": now.isoformat(),
        "source": SOURCE,
        "sourceUrl": SOURCE_URL,
        "license": LICENSE,
        "measure": "physical flow (A11)",
        "unit": "GWh",
        "timezone": str(TIMEZONE),
        "months": months,
        "borders": borders,
    }


def validate(document: Mapping[str, Any], now: datetime) -> None:
    """Refuses a document that must not replace the published one."""
    months = document.get("months")
    if document.get("version") != VERSION or not isinstance(months, list) or not months:
        raise ExchangeDataError("no months in the document; keeping what is published")
    if months != months_between(months[0], months[-1]) or months[0] != FIRST_MONTH:
        raise ExchangeDataError("the months have a gap; keeping what is published")
    newest = ""
    for border in document["borders"]:
        for key in DIRECTIONS:
            side = border[key]
            if len(side["gwh"]) != len(months) or len(side["coverage"]) != len(months):
                raise ExchangeDataError(f"{border['id']} {key}: not one value per month")
            for month, gwh, coverage in zip(months, side["gwh"], side["coverage"], strict=True):
                if gwh is None:
                    continue
                if gwh < 0 or not 0 < coverage <= MAX_COVERAGE:
                    raise ExchangeDataError(f"{border['id']} {key} {month}: impossible figure")
                newest = max(newest, month)
    if not newest:
        raise ExchangeDataError("no border has a figure; keeping what is published")
    start, _ = month_bounds(newest)
    if (now - start).days > MAX_AGE_DAYS:
        raise ExchangeDataError(f"the newest month ({newest}) is too old; keeping what is published")


def publish_exchange(
    store: ObjectStore,
    source: FlowSource,
    months: Sequence[str],
    now: datetime,
    borders: Sequence[tuple[str, str]] = BORDERS,
) -> dict[str, Any]:
    """Fetch ``months`` for ``borders``, lay them over what is published, validate and publish. A failed
    validation leaves the published document as it was."""
    stored = store.get_bytes(KEY)
    try:
        published = json.loads(stored) if stored is not None else None
    except ValueError:
        published = None
    fresh = collect(source, months, borders)
    if not fresh:
        raise ExchangeDataError("no border could be fetched; keeping what is published")
    document = merge(published if isinstance(published, dict) else None, fresh, now)
    validate(document, now)
    store.put_bytes(KEY, json.dumps(document, separators=(",", ":")).encode(), META)
    log.info(
        "published the monthly exchange", extra={"months": len(document["months"]), "borders": len(fresh)}
    )
    return document
