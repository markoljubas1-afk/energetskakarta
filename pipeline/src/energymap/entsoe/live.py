"""Cross-border flows and day-ahead prices for the map's live layer.

Window: yesterday 00:00 to the day after tomorrow 00:00 (local time), because day-ahead prices for
tomorrow are published around midday. Everything is reduced to local hours:

* net flow X→Y per hour = flow X→Y - flow Y→X, only for hours both directions report completely
* price per hour = mean of the reported values (15-minute products since 2025)
* no market (BA, ME) or no data is recorded in ``missing``; it is not an error
* actual generation per technology (MW, hourly mean) for the countries around Croatia, so the map can say
  what the electricity in the grid is made of in an hour (Faza 19). An hour counts only when every series
  of that country reports it in full; otherwise the hour is ``null`` for all technologies of the country,
  so a late series can never skew the shares. Pumping (consumption) is not generation and is left out.
"""

from __future__ import annotations

import json
import logging
from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from concurrent.futures import Future, ThreadPoolExecutor
from datetime import datetime, timedelta
from typing import Any, Protocol

from energymap.entsoe.client import AREAS, EntsoeError, NoData
from energymap.entsoe.energy import PSR_TECHNOLOGY
from energymap.entsoe.energy import TIMEZONE as TIMEZONE
from energymap.entsoe.parse import EntsoeParseError, Interval, Series
from energymap.publish import ObjectMeta, ObjectStore
from energymap.schema import Technology

log = logging.getLogger(__name__)

VERSION = 1

# Queries in flight at once. One run sends some 60; in December 2026 the platform took 15 to 20 seconds for
# each, so one after another they ran past the job's 30 minutes. The client's rate limit holds for all.
WORKERS = 4

# Borders inside the scope (verified against entsoe-py NEIGHBOURS; Croatia and Montenegro are not
# directly connected). Italy is addressed as a country for flows.
BORDERS: tuple[tuple[str, str], ...] = (
    ("AT", "HU"),
    ("AT", "IT"),
    ("AT", "SI"),
    ("HU", "HR"),
    ("HU", "RS"),
    ("HU", "SI"),
    ("SI", "HR"),
    ("SI", "IT"),
    ("RS", "BA"),
    ("RS", "HR"),
    ("RS", "ME"),
    ("ME", "BA"),
    ("ME", "IT"),
    ("BA", "HR"),
    # Faza AX, step AX-2: Kosovo answers under its own area from 2021 (exchange survey of 2026-12-03)
    ("RS", "XK"),
    ("ME", "AL"),
    ("ME", "XK"),
    ("AL", "XK"),
)

# Day-ahead price zones. Italy has several; the northern zone borders Slovenia and Austria.
PRICE_ZONES: dict[str, str] = {
    "HR": AREAS["HR"],
    "SI": AREAS["SI"],
    "HU": AREAS["HU"],
    "RS": AREAS["RS"],
    "BA": AREAS["BA"],
    "ME": AREAS["ME"],
    "AT": AREAS["AT"],
    # one market (ALPEX): Albania from 2023, Kosovo from 2024 (series survey of 2026-12-08)
    "AL": AREAS["AL"],
    "XK": AREAS["XK"],
    "IT_NORD": "10Y1001A1001A73I",
    "IT_CNOR": "10Y1001A1001A70O",
    "IT_CSUD": "10Y1001A1001A71M",
    "IT_SUD": "10Y1001A1001A788",
    "IT_CALA": "10Y1001C--00096J",
    "IT_SICI": "10Y1001A1001A75E",
    "IT_SARD": "10Y1001A1001A74G",
}


# Countries whose generation mix the map shows: Croatia and every country it trades with directly, plus
# Austria for the region. Italy is left out: it reports per bidding zone, and it does not border Croatia.
# Albania reports from 2026 (an hour without every series is null, as for all). Kosovo is left out: since
# 2024 it reports only lignite, so its mix would read 100 % coal beside wind and hydro it has (AX-2).
GENERATION_COUNTRIES: tuple[str, ...] = ("HR", "SI", "HU", "RS", "BA", "ME", "AT", "AL")


class LiveSource(Protocol):
    def flows(self, sender: str, receiver: str, start: datetime, end: datetime) -> list[Series]: ...
    def prices(self, zone: str, start: datetime, end: datetime) -> list[Series]: ...
    def generation(self, area: str, start: datetime, end: datetime) -> list[Series]: ...


def hourly_generation(series: Iterable[Series], hours: Sequence[datetime]) -> dict[str, list[float | None]]:
    """A75 series of one country → MW per technology per hour, with an hour kept only if every series has it.

    Several production types map to one technology (run-of-river and reservoir hydro, say); their hourly
    means add up. Series that report nothing in the window are ignored rather than blanking every hour.
    """
    per_series: list[tuple[str, list[float | None]]] = []
    for item in series:
        if item.consumption:
            continue
        values = hourly(item.intervals, hours, complete=True)
        if all(v is None for v in values):
            continue
        mapped = PSR_TECHNOLOGY.get(item.psr_type or "")
        per_series.append(((mapped.value if mapped else "other"), values))
    if not per_series:
        return {}
    complete = [all(values[i] is not None for _, values in per_series) for i in range(len(hours))]
    totals: dict[str, list[float | None]] = {}
    for tech, values in per_series:
        row = totals.setdefault(tech, [0.0] * len(hours))
        for i, value in enumerate(values):
            current = row[i]
            row[i] = None if not complete[i] or value is None or current is None else current + value
    return {tech: [None if v is None else round(v, 1) for v in row] for tech, row in sorted(totals.items())}


#: Sources that are switched on and off by people. A country with two of them does not stop them all at once.
_DISPATCHABLE = frozenset(
    tech.value
    for tech in (
        Technology.HYDRO,
        Technology.PUMPED_STORAGE,
        Technology.NUCLEAR,
        Technology.LIGNITE,
        Technology.COAL,
        Technology.GAS,
        Technology.OIL,
        Technology.BIOMASS,
        Technology.GEOTHERMAL,
    )
)


def without_placeholder_zeros(
    mix: dict[str, list[float | None]],
) -> tuple[dict[str, list[float | None]], int]:
    """The mix with unreported hours as None, and how many there were.

    Montenegro's series can hold zeros until the real values arrive: on 2026-12-24 at 07:28 its hydro and
    lignite were 0 MW for all of 23 December, and by 09:13 they were some 400 and 200 MW. Beside its wind,
    which was reported, such hours read as 100 % renewable. So an hour in which every dispatchable source of a
    country that has at least two stands at exactly zero counts as not reported. One source at zero is an
    ordinary outage and stays. The cost: a real nationwide standstill shows as a gap, not as zero.
    """
    dispatchable = [values for tech, values in mix.items() if tech in _DISPATCHABLE]
    if len(dispatchable) < 2:
        return mix, 0
    empty = {i for i, values in enumerate(zip(*dispatchable, strict=True)) if all(v == 0 for v in values)}
    if not empty:
        return mix, 0
    return {
        tech: [None if i in empty else value for i, value in enumerate(values)]
        for tech, values in mix.items()
    }, len(empty)


def window(now: datetime) -> tuple[datetime, datetime]:
    today = now.astimezone(TIMEZONE).date()
    start = datetime.combine(today - timedelta(days=1), datetime.min.time(), TIMEZONE)
    end = datetime.combine(today + timedelta(days=2), datetime.min.time(), TIMEZONE)
    return start, end


def local_hours(start: datetime, end: datetime) -> list[datetime]:
    """Every hour in [start, end), stepping in real time so 23- and 25-hour days come out right."""
    hours = []
    current = start.timestamp()
    while current < end.timestamp():
        hours.append(datetime.fromtimestamp(current, TIMEZONE))
        current += 3600
    return hours


def hourly(intervals: Iterable[Interval], hours: Sequence[datetime], *, complete: bool) -> list[float | None]:
    """Time-weighted mean per hour. With ``complete`` an hour needs values for all of its 60 minutes.

    Hours are bucketed on epoch-hour boundaries, which are local hour boundaries for CET/CEST.
    """
    index = {hour.timestamp(): i for i, hour in enumerate(hours)}
    sums: defaultdict[int, float] = defaultdict(float)
    seconds: defaultdict[int, float] = defaultdict(float)
    for interval in intervals:
        cursor = interval.start.timestamp()
        end = interval.end.timestamp()
        while cursor < end:
            hour_start = cursor - (cursor % 3600)
            stop = min(end, hour_start + 3600)
            i = index.get(hour_start)
            if i is not None:
                sums[i] += interval.value * (stop - cursor)
                seconds[i] += stop - cursor
            cursor = stop
    result: list[float | None] = []
    for i in range(len(hours)):
        covered = seconds.get(i, 0.0)
        if covered == 0 or (complete and covered < 3600 - 1e-6):
            result.append(None)
        else:
            result.append(round(sums[i] / covered, 2))
    return result


def _first_sequence(series: list[Series]) -> list[Interval]:
    """Price documents may repeat the day in several sequences; position 1 (or unnumbered) is the auction."""
    chosen = [s for s in series if s.sequence in (None, 1)] or series[:1]
    return [iv for s in chosen for iv in s.intervals]


class _Queries:
    """Queries side by side. Once one fails for good, no other is started: the worker that met the failure
    notes it itself, before it can take the next query from the queue. A query dropped for that reason ends
    with the same failure, so whichever is read first, the run ends with the real error."""

    def __init__(self, workers: int) -> None:
        self._pool = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="entsoe-live")
        self._failure: BaseException | None = None

    def ask[**P, T](self, query: Callable[P, T], *args: P.args, **kwargs: P.kwargs) -> Future[T]:
        def run() -> T:
            if self._failure is not None:
                raise self._failure
            try:
                return query(*args, **kwargs)
            except NoData:
                raise  # an answer, not a failure
            except BaseException as exc:
                self._failure = exc
                raise

        return self._pool.submit(run)

    def __enter__(self) -> _Queries:
        return self

    def __exit__(self, *exc: object) -> None:
        self._pool.shutdown(wait=True, cancel_futures=True)


def _net_flow(
    source: LiveSource, a: str, b: str, start: datetime, end: datetime, hours: Sequence[datetime]
) -> list[float | None]:
    """a→b minus b→a per hour. The second direction is asked only when the first has data."""
    forward, backward = (
        hourly(
            [iv for s in source.flows(AREAS[sender], AREAS[receiver], start, end) for iv in s.intervals],
            hours,
            complete=True,
        )
        for sender, receiver in ((a, b), (b, a))
    )
    return [
        None if f is None or r is None else round(f - r, 1) for f, r in zip(forward, backward, strict=True)
    ]


def _price(
    source: LiveSource, zone: str, start: datetime, end: datetime, hours: Sequence[datetime]
) -> list[float | None]:
    return hourly(_first_sequence(source.prices(zone, start, end)), hours, complete=False)


def _mix(
    source: LiveSource, country: str, start: datetime, end: datetime, hours: Sequence[datetime]
) -> dict[str, list[float | None]]:
    """Generation is extra: if one country's query fails after the client's retries, flows and prices are
    still published this hour and the country is listed as missing (logged, never silent)."""
    try:
        mix, placeholders = without_placeholder_zeros(
            hourly_generation(source.generation(AREAS[country], start, end), hours)
        )
    except NoData:
        return {}
    except (EntsoeError, EntsoeParseError) as exc:
        log.warning("generation unavailable", extra={"country": country, "error": str(exc)})
        return {}
    if placeholders:
        log.warning("zeros taken as not reported", extra={"country": country, "hours": placeholders})
    # a country without one reported hour is missing, not present with nothing
    return mix if any(value is not None for values in mix.values() for value in values) else {}


def collect(source: LiveSource, now: datetime, workers: int = WORKERS) -> dict[str, Any]:
    """The live document. ``source`` is asked from several threads; the answers are read in a fixed order, so
    the document does not depend on which query finishes first."""
    start, end = window(now)
    hours = local_hours(start, end)
    flows = []
    missing_flows = []
    prices: dict[str, Any] = {}
    missing_prices = []
    generation: dict[str, dict[str, list[float | None]]] = {}
    missing_generation = []
    with _Queries(workers) as queries:
        asked_flows = [(a, b, queries.ask(_net_flow, source, a, b, start, end, hours)) for a, b in BORDERS]
        asked_prices = [
            (name, zone, queries.ask(_price, source, zone, start, end, hours))
            for name, zone in PRICE_ZONES.items()
        ]
        asked_generation = [
            (country, queries.ask(_mix, source, country, start, end, hours))
            for country in GENERATION_COUNTRIES
        ]

        for a, b, asked_flow in asked_flows:
            try:
                net = asked_flow.result()
            except NoData:
                net = []
            if all(v is None for v in net):
                missing_flows.append(f"{a}-{b}")
            else:
                flows.append({"from": a, "to": b, "mw": net})

        for name, zone, asked_price in asked_prices:
            try:
                values = asked_price.result()
            except NoData:
                values = []
            if all(v is None for v in values):
                missing_prices.append(name)
            else:
                prices[name] = {"zone": zone, "eurPerMwh": values}

        for country, asked_mix in asked_generation:
            by_tech = asked_mix.result()
            if by_tech:
                generation[country] = by_tech
            else:
                missing_generation.append(country)

    return {
        "version": VERSION,
        "generatedAt": now.isoformat(),
        "timezone": str(TIMEZONE),
        "hours": [hour.isoformat() for hour in hours],
        "flows": flows,
        "prices": prices,
        "generation": generation,
        "missing": {"flows": missing_flows, "prices": missing_prices, "generation": missing_generation},
    }


#: local hour from which tomorrow's day-ahead prices are due: SDAC results come out around 12:45-13:00 CET and
#: reach ENTSO-E soon after. Before it, tomorrow without prices is expected, not a gap.
TOMORROW_PRICES_DUE_HOUR = 14


def price_gaps(document: dict[str, Any], now: datetime) -> dict[str, list[str]]:
    """
    Per price zone, the local days that should have prices but lack some hours ("2026-12-19"). A zone with no
    price at all is already in ``missing``; this catches the day a single exchange's results never arrived,
    which ``missing`` cannot show. Tomorrow counts only once its auction results are due.
    """
    local_now = now.astimezone(TIMEZONE)
    last_due = local_now.date() + timedelta(days=int(local_now.hour >= TOMORROW_PRICES_DUE_HOUR))
    hours: list[str] = document["hours"]
    gaps: dict[str, list[str]] = {}
    for name, price in document["prices"].items():
        days = sorted(
            {
                hour[:10]
                for hour, value in zip(hours, price["eurPerMwh"], strict=True)
                if value is None and hour[:10] <= last_due.isoformat()
            }
        )
        if days:
            gaps[name] = days
    return gaps


def report_price_gaps(document: dict[str, Any], now: datetime) -> dict[str, list[str]]:
    """``price_gaps``, logged as a warning when there are any (the document is still published)."""
    gaps = price_gaps(document, now)
    if gaps:
        log.warning("day-ahead prices missing for some days", extra={"priceGaps": gaps})
    return gaps


class LiveDataError(ValueError):
    """The live document is not publishable."""


def validate(document: dict[str, Any]) -> None:
    n = len(document.get("hours", []))
    if not 46 <= n <= 74:
        raise LiveDataError(f"expected about 72 hours, got {n}")
    for flow in document["flows"]:
        if len(flow["mw"]) != n or flow["from"] not in AREAS or flow["to"] not in AREAS:
            raise LiveDataError(f"malformed flow {flow.get('from')}-{flow.get('to')}")
    for name, price in document["prices"].items():
        if len(price["eurPerMwh"]) != n:
            raise LiveDataError(f"malformed prices for {name}")
    for country, techs in document.get("generation", {}).items():
        if country not in AREAS or any(len(values) != n for values in techs.values()):
            raise LiveDataError(f"malformed generation for {country}")
    if not document["flows"] and not document["prices"]:
        raise LiveDataError("no flows and no prices at all; keeping the published live data")


LIVE_KEY = "live/current.json"
# Hourly updates: browsers and the edge may keep it for a few minutes.
LIVE_META = ObjectMeta("application/json; charset=utf-8", "public, max-age=300, must-revalidate")


def publish_live(store: ObjectStore, document: dict[str, Any]) -> None:
    """Validate, then replace the published live document. A failed validation leaves the old one."""
    validate(document)
    store.put_bytes(LIVE_KEY, json.dumps(document, separators=(",", ":")).encode(), LIVE_META)
    log.info(
        "published live data",
        extra={
            "flows": len(document["flows"]),
            "prices": len(document["prices"]),
            "missing": document["missing"],
        },
    )
