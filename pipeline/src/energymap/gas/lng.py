"""LNG terminals per gas day, from GIE's ALSI platform (plan "LNG", step LNG-2).

Per terminal of the map's countries and per gas day: LNG in the tanks at the end of the day, what was sent
out into the grid, and the two declared capacities the day is measured against: the maximum inventory (DTMI)
and the reference send-out (DTRS). Units as alsi.gie.eu/data-definition gives them: inventory and DTMI in
10^3 m^3 of LNG (with the same amounts in GWh, GCV, beside them), send-out and DTRS in GWh/d.

The document keeps the last ``WINDOW_DAYS`` days, so that a day can be set against the same day a year
earlier. The platform corrects a day the morning after (E becomes C), so a freshly read day replaces the
published one and the rest are kept; a normal run reads two weeks, a run that finds the window's start
missing from what is published reads the whole window once. A terminal that cannot be read keeps its
published days (L-058). A figure no terminal can have reported (negative, a send-out above twice the
reference send-out, an inventory above 120 % of the maximum) is dropped when read and logged; the model
refuses such a figure, so it is never published. GIE is named as the source wherever the figures are shown.
The key comes from ``ALSI_API_KEY`` and is never written anywhere.
"""

from __future__ import annotations

import json
import logging
from datetime import date, datetime, timedelta
from typing import Any

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from energymap.gas.agsi import (
    FRESH_DAYS,
    LNG_OPERATORS,
    AgsiError,
    _day,
    _get,
    _number,
    _position,
    api_key,
    datasets,
)
from energymap.gas.alsi import ATTRIBUTION, BASE_URL, KEY_ENV, LISTING_URL, SOURCE
from energymap.gas.storage_months import history_rows
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger("energymap")

VERSION = 1
KEY = "gas/lng.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")
SOURCE_URL = "https://alsi.gie.eu/"
#: free use on condition that GIE is named as the source (alsi.gie.eu/account, "API data usage")
LICENSE = "GIE-ALSI-attribution"
#: a year and a little: the same day a year earlier stays in the document
WINDOW_DAYS = 400
#: what a normal run reads: the days the platform may still correct, with room for a missed run
RECENT_DAYS = 14
#: a send-out above this many times the declared reference send-out is not a figure but an error
SEND_OUT_LIMIT = 2.0
#: an inventory above this share of the declared maximum inventory is not a figure but an error
INVENTORY_LIMIT = 1.2


class LngDataError(ValueError):
    """The document is not publishable."""


def window_start(today: date) -> date:
    return today - timedelta(days=WINDOW_DAYS - 1)


class TerminalDay(BaseModel):
    """One terminal's figures for one gas day, as far as it reported them."""

    model_config = ConfigDict(frozen=True)

    inventory_lng: float | None
    inventory_gwh: float | None
    send_out_gwh: float | None
    dtmi_lng: float | None
    dtmi_gwh: float | None
    dtrs_gwh: float | None
    estimated: bool


class Terminal(BaseModel):
    """What the map needs to place and name a terminal."""

    model_config = ConfigDict(frozen=True, populate_by_name=True)

    id: str = Field(min_length=1)
    name: str
    operator: str
    operator_id: str = Field(alias="operatorId")
    country: str = Field(min_length=2, max_length=2)
    #: the platform's own word: FSRU (floating) or LAND
    kind: str
    lon: float | None
    lat: float | None


def _inner(row: dict[str, Any], field: str, unit: str) -> float | None:
    value = row.get(field)
    return _number(value.get(unit)) if isinstance(value, dict) else None


def _within(value: float | None, limit: float | None, share: float) -> bool:
    """No figure, or one not negative and not above ``share`` of its declared limit (when there is one)."""
    if value is None:
        return True
    if value < 0:
        return False
    return limit is None or limit <= 0 or value <= share * limit


def _plausible(value: float | None, limit: float | None, share: float, what: str, where: str) -> float | None:
    if _within(value, limit, share):
        return value
    log.warning("implausible ALSI figure dropped", extra={"figure": what, "value": value, "where": where})
    return None


def terminal_day(row: dict[str, Any], where: str) -> TerminalDay | None:
    """A row as a day; None when it carries no figure at all."""
    dtmi_lng, dtmi_gwh = _inner(row, "dtmi", "lng"), _inner(row, "dtmi", "gwh")
    dtrs = _number(row.get("dtrs"))
    dtmi_lng, dtmi_gwh, dtrs = (
        _plausible(dtmi_lng, None, 1, "dtmiLng", where),
        _plausible(dtmi_gwh, None, 1, "dtmiGwh", where),
        _plausible(dtrs, None, 1, "dtrsGwh", where),
    )
    day = TerminalDay(
        inventory_lng=_plausible(
            _inner(row, "inventory", "lng"), dtmi_lng, INVENTORY_LIMIT, "inventoryLng", where
        ),
        inventory_gwh=_plausible(
            _inner(row, "inventory", "gwh"), dtmi_gwh, INVENTORY_LIMIT, "inventoryGwh", where
        ),
        send_out_gwh=_plausible(_number(row.get("sendOut")), dtrs, SEND_OUT_LIMIT, "sendOutGwh", where),
        dtmi_lng=dtmi_lng,
        dtmi_gwh=dtmi_gwh,
        dtrs_gwh=dtrs,
        estimated=row.get("status") == "E",
    )
    figures = day.model_dump(exclude={"estimated"}).values()
    return None if all(value is None for value in figures) else day


def collect(
    client: httpx.Client, scope: frozenset[str], days: int, start: date
) -> dict[str, tuple[Terminal, dict[str, TerminalDay]]]:
    """Terminal id → what it is and its days from ``start`` on, for every terminal of ``scope`` that answered.

    Datasets that share a terminal's id (Panigaglia under two operators) are one terminal: their days are
    laid together and the newest row names it.
    """
    key = api_key(KEY_ENV, "alsi.gie.eu")
    listing = _get(client, LISTING_URL, key, {"show": "listing"})
    wanted = [dataset for dataset in datasets(listing, scope, LNG_OPERATORS) if dataset.facility_eic]
    if not wanted:
        raise AgsiError(f"the listing has no LNG terminal for {', '.join(sorted(scope))}")
    found: dict[str, tuple[Terminal, dict[str, TerminalDay], date]] = {}
    for dataset in wanted:
        try:
            if not dataset.url:
                raise AgsiError("the listing gives no address for this terminal")
            rows = history_rows(client, key, dataset.url, days, BASE_URL)
        except AgsiError as exc:
            log.warning(
                "ALSI terminal unavailable: its published days stay",
                extra={"terminal": dataset.facility_eic, "error": str(exc)},
            )
            continue
        by_day: dict[str, TerminalDay] = {}
        newest: tuple[date, dict[str, Any]] | None = None
        for row in rows:
            day = _day(row.get("gasDayStart"))
            if day is None or day < start:
                continue
            figures = terminal_day(row, f"{dataset.facility_eic} {day}")
            if figures is None:
                continue
            by_day[day.isoformat()] = figures
            if newest is None or day > newest[0]:
                newest = (day, row)
        if newest is None:
            continue  # nothing inside the window: a terminal's history that ended (GNL Italia's Panigaglia)
        position = _position(newest[1])
        terminal = Terminal(
            id=dataset.facility_eic,
            name=str(newest[1].get("name") or dataset.facility),
            operator=dataset.company,
            operator_id=dataset.company_eic,
            country=dataset.country,
            kind=str(newest[1].get("type") or dataset.kind),
            lon=position[0] if position else None,
            lat=position[1] if position else None,
        )
        before = found.get(terminal.id)
        if before is not None:
            merged = {**before[1], **by_day} if newest[0] >= before[2] else {**by_day, **before[1]}
            terminal = terminal if newest[0] >= before[2] else before[0]
            found[terminal.id] = (terminal, merged, max(newest[0], before[2]))
        else:
            found[terminal.id] = (terminal, by_day, newest[0])
    return {terminal_id: (terminal, days_) for terminal_id, (terminal, days_, _) in sorted(found.items())}


class TerminalSeries(Terminal):
    """One terminal and its figures, a value per day of the document's ``days`` (null: not reported)."""

    inventory_lng: list[float | None] = Field(alias="inventoryLng")
    inventory_gwh: list[float | None] = Field(alias="inventoryGwh")
    send_out_gwh: list[float | None] = Field(alias="sendOutGwh")
    dtmi_lng: list[float | None] = Field(alias="dtmiLng")
    dtmi_gwh: list[float | None] = Field(alias="dtmiGwh")
    dtrs_gwh: list[float | None] = Field(alias="dtrsGwh")
    estimated: list[bool]

    def day(self, index: int) -> TerminalDay:
        return TerminalDay(
            inventory_lng=self.inventory_lng[index],
            inventory_gwh=self.inventory_gwh[index],
            send_out_gwh=self.send_out_gwh[index],
            dtmi_lng=self.dtmi_lng[index],
            dtmi_gwh=self.dtmi_gwh[index],
            dtrs_gwh=self.dtrs_gwh[index],
            estimated=self.estimated[index],
        )


SERIES = ("inventory_lng", "inventory_gwh", "send_out_gwh", "dtmi_lng", "dtmi_gwh", "dtrs_gwh")


class LngDays(BaseModel):
    """The published document: days ascending without gaps, and every terminal's series over them."""

    model_config = ConfigDict(populate_by_name=True)

    version: int = VERSION
    generated_at: str = Field(alias="generatedAt")
    source: str = SOURCE
    source_url: str = Field(default=SOURCE_URL, alias="sourceUrl")
    attribution: str = Field(default=ATTRIBUTION, min_length=1)
    license: str = LICENSE
    units: dict[str, str] = Field(
        default={
            "inventoryLng": "1000 m3 LNG",
            "dtmiLng": "1000 m3 LNG",
            "inventoryGwh": "GWh",
            "dtmiGwh": "GWh",
            "sendOutGwh": "GWh/d",
            "dtrsGwh": "GWh/d",
        }
    )
    #: the first day the document can hold
    start: str
    days: list[str] = Field(min_length=1)
    terminals: list[TerminalSeries] = Field(min_length=1)

    @model_validator(mode="after")
    def _aligned(self) -> LngDays:
        if self.days != sorted(set(self.days)) or self.days[0] < self.start:
            raise ValueError("days must be ascending, unique and within the window")
        first, last = date.fromisoformat(self.days[0]), date.fromisoformat(self.days[-1])
        if len(self.days) != (last - first).days + 1:
            raise ValueError("days must run without gaps")
        if len({terminal.id for terminal in self.terminals}) != len(self.terminals):
            raise ValueError("a terminal is listed twice")
        for terminal in self.terminals:
            columns = [getattr(terminal, name) for name in SERIES]
            if any(len(column) != len(self.days) for column in (*columns, terminal.estimated)):
                raise ValueError(f"{terminal.id}: a series does not match the days")
            for index in range(len(self.days)):
                day = terminal.day(index)
                if not (
                    _within(day.dtmi_lng, None, 1)
                    and _within(day.dtmi_gwh, None, 1)
                    and _within(day.dtrs_gwh, None, 1)
                    and _within(day.inventory_lng, day.dtmi_lng, INVENTORY_LIMIT)
                    and _within(day.inventory_gwh, day.dtmi_gwh, INVENTORY_LIMIT)
                    and _within(day.send_out_gwh, day.dtrs_gwh, SEND_OUT_LIMIT)
                ):
                    raise ValueError(f"{terminal.id} {self.days[index]}: an implausible figure")
        return self


def published(document: Any) -> dict[str, tuple[Terminal, dict[str, TerminalDay]]]:
    """The published document as terminal → (what it is, its days); an unreadable one counts as nothing."""
    try:
        parsed = LngDays.model_validate(document)
    except ValidationError:
        return {}
    found: dict[str, tuple[Terminal, dict[str, TerminalDay]]] = {}
    for terminal in parsed.terminals:
        days = {
            day: terminal.day(index)
            for index, day in enumerate(parsed.days)
            if any(getattr(terminal, name)[index] is not None for name in SERIES)
        }
        found[terminal.id] = (
            Terminal.model_validate(terminal.model_dump(include=set(Terminal.model_fields))),
            days,
        )
    return found


def merge(
    before: dict[str, tuple[Terminal, dict[str, TerminalDay]]],
    fresh: dict[str, tuple[Terminal, dict[str, TerminalDay]]],
    now: datetime,
) -> LngDays:
    """The published days with the fresh ones laid over them (a correction replaces the day), trimmed to the
    window. A terminal read afresh is named by the fresh read."""
    start = window_start(now.date()).isoformat()
    terminals: dict[str, tuple[Terminal, dict[str, TerminalDay]]] = {
        tid: (terminal, dict(days)) for tid, (terminal, days) in before.items()
    }
    for tid, (terminal, days) in fresh.items():
        kept = terminals.get(tid, (terminal, {}))[1]
        kept.update(days)
        terminals[tid] = (terminal, kept)
    trimmed = {
        tid: (terminal, {day: figures for day, figures in days.items() if day >= start})
        for tid, (terminal, days) in terminals.items()
    }
    trimmed = {tid: entry for tid, entry in sorted(trimmed.items()) if entry[1]}
    every = sorted({day for _, days in trimmed.values() for day in days})
    if not every:
        raise LngDataError("no terminal has a day; keeping what is published")
    first, last = date.fromisoformat(every[0]), date.fromisoformat(every[-1])
    span = [(first + timedelta(days=n)).isoformat() for n in range((last - first).days + 1)]

    def series(terminal: Terminal, days: dict[str, TerminalDay]) -> TerminalSeries:
        columns: dict[str, Any] = {
            name: [getattr(days[day], name) if day in days else None for day in span] for name in SERIES
        }
        columns["estimated"] = [days[day].estimated if day in days else False for day in span]
        return TerminalSeries(**terminal.model_dump(), **columns)

    return LngDays(
        generated_at=now.isoformat(),
        start=start,
        days=span,
        terminals=[series(terminal, days) for terminal, days in trimmed.values()],
    )


def validate(document: LngDays, today: date) -> None:
    """What the model cannot check alone: no day after today, and the latest day still fresh."""
    last = date.fromisoformat(document.days[-1])
    if last > today:
        raise LngDataError(f"a gas day after today ({last}); keeping what is published")
    if (today - last).days > FRESH_DAYS:
        raise LngDataError(f"the latest gas day is {last}, too old to publish; keeping what is published")


def days_to_read(
    before: dict[str, tuple[Terminal, dict[str, TerminalDay]]], today: date, asked: int | None
) -> int:
    """What the caller asked; else the whole window when the published document does not reach its first
    days (a first run), else the recent days."""
    if asked is not None:
        return asked
    reach = (window_start(today) + timedelta(days=FRESH_DAYS)).isoformat()
    reaches = bool(before) and all(min(days) <= reach for _, days in before.values() if days)
    return RECENT_DAYS if reaches else WINDOW_DAYS


def publish_lng(
    store: ObjectStore,
    client: httpx.Client,
    scope: frozenset[str],
    now: datetime,
    days: int | None = None,
) -> LngDays:
    """Read, lay over what is published, validate and publish. A failed validation leaves the published
    document as it was."""
    stored = store.get_bytes(KEY)
    try:
        before = published(json.loads(stored)) if stored is not None else {}
    except ValueError:
        before = {}
    asked = days_to_read(before, now.date(), days)
    try:
        document = merge(before, collect(client, scope, asked, window_start(now.date())), now)
    except ValidationError as exc:
        raise LngDataError(f"the document is not valid: {exc}; keeping what is published") from exc
    validate(document, now.date())
    payload = document.model_dump(mode="json", by_alias=True)
    store.put_bytes(KEY, json.dumps(payload, separators=(",", ":")).encode(), META)
    log.info(
        "published LNG terminals",
        extra={"terminals": [t.id for t in document.terminals], "days": len(document.days), "read": asked},
    )
    return document
