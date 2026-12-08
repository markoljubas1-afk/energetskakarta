"""Electricity across each border, month by month (ENTSO-E A11 physical flows): the survey first (R-2a).

The country pages show how much electricity crossed each of a country's borders, in each direction, per
month. For Croatia, Slovenia and Bosnia and Herzegovina every border is inside the map; for the other five
the borders to countries outside it count too (Austria-Germany, Italy-France …), or their totals would be
wrong.

Which pair of area codes (EIC) gives a border's flow is not the same everywhere, nor at all times:

* Germany and Austria shared one bidding zone (DE-AT-LU) until 1 October 2018; today Germany is DE-LU, and
  the country code (``10Y1001A1001A83F``) and the four German control areas exist as well;
* Italy publishes some borders for the country and others for the zone the line lands in (North for France,
  Switzerland, Austria and Slovenia; Brindisi or the Greek virtual zone for Greece; Sicily for Malta;
  Centre-South for Montenegro);
* Ukraine had the Burshtyn island (BEI) next to Hungary before it synchronised with Europe in March 2022;
* Kosovo became its own area; before that its lines to Albania and North Macedonia may be listed as Serbia's.

So this module first asks the platform: for every border, every candidate pair and both directions, the
energy of the whole of 2024 and of single months on both sides of each of those changes, and compares 2024
with Eurostat's yearly electricity trade by partner (``nrg_ti_eh``/``nrg_te_eh``, R-1). A pair whose 2024
lands near Eurostat's figure measures the border; a pair that answers with something else does not. The
result is a table for the job summary and a file; it publishes nothing. The exchange itself (R-2b) is
built on the table this gives: border → pair → from when to when, with no fallback at run time.
"""

from __future__ import annotations

import logging
from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Any, Protocol

import httpx

from energymap.entsoe.client import AREAS, EntsoeError, NoData
from energymap.entsoe.energy import TIMEZONE
from energymap.entsoe.live import BORDERS as MAP_BORDERS
from energymap.entsoe.parse import EntsoeParseError, Interval, Series
from energymap.eurostat import trade

log = logging.getLogger(__name__)

#: a month counts as complete from this share of its hours (as the monthly reports, MONTH_COMPLETE)
MONTH_COMPLETE = 0.98
#: intervals that together cover more of a month than this are duplicates or revisions, not a flow
MAX_COVERAGE = 1.001

# Areas outside the map (EIC codes as entsoe-py's mappings list them, checked 2026-12-03).
OUTSIDE: dict[str, str] = {
    "AL": "10YAL-KESH-----5",
    "BG": "10YCA-BULGARIA-R",
    "CH": "10YCH-SWISSGRIDZ",
    "CZ": "10YCZ-CEPS-----N",
    "FR": "10YFR-RTE------C",
    "GR": "10YGR-HTSO-----Y",
    "MK": "10YMK-MEPSO----8",
    "MT": "10Y1001A1001A93C",
    "RO": "10YRO-TEL------P",
    "SK": "10YSK-SEPS-----K",
    "XK": "10Y1001C--00100H",
}


def area_of(code: str) -> str:
    """The EIC of an area in scope or outside the map (surveys ask both); KeyError for any other code."""
    return AREAS[code] if code in AREAS else OUTSIDE[code]


#: the codes a country with more than one may answer under, by name for the summary
ALTERNATIVES: dict[str, dict[str, str]] = {
    "DE": {
        "DE-LU": "10Y1001A1001A82H",
        "DE": "10Y1001A1001A83F",
        "DE-AT-LU": "10Y1001A1001A63L",
        "TenneT DE": "10YDE-EON------1",
        "TransnetBW": "10YDE-ENBW-----N",
        "Amprion": "10YDE-RWENET---I",
        "50Hertz": "10YDE-VE-------2",
    },
    "UA": {
        "UA": "10Y1001C--00003F",
        "UA-BEI": "10YUA-WEPS-----0",
        "UA-IPS": "10Y1001C--000182",
    },
}
ITALY_ZONE_OF: dict[str, dict[str, str]] = {
    # the zone each foreign line lands in
    "FR": {"IT-North": "10Y1001A1001A73I"},
    "CH": {"IT-North": "10Y1001A1001A73I"},
    "AT": {"IT-North": "10Y1001A1001A73I"},
    "SI": {"IT-North": "10Y1001A1001A73I"},
    "GR": {"IT-Brindisi": "10Y1001A1001A699", "IT-GR": "10Y1001A1001A66F", "IT-South": "10Y1001A1001A788"},
    "MT": {"IT-Sicily": "10Y1001A1001A75E"},
    "ME": {"IT-Centre-South": "10Y1001A1001A71M"},
}

#: borders to countries outside the map, from entsoe-py's NEIGHBOURS (Kosovo added: its own area since 2020s)
OUTSIDE_BORDERS: tuple[tuple[str, str], ...] = (
    ("AT", "CH"),
    ("AT", "CZ"),
    ("AT", "DE"),
    ("HU", "RO"),
    ("HU", "SK"),
    ("HU", "UA"),
    ("RS", "AL"),
    ("RS", "BG"),
    ("RS", "MK"),
    ("RS", "RO"),
    ("RS", "XK"),
    ("ME", "AL"),
    ("ME", "XK"),
    ("IT", "CH"),
    ("IT", "FR"),
    ("IT", "GR"),
    ("IT", "MT"),
    # Albania's and Kosovo's other borders (Faza AX, step AX-2; entsoe-py NEIGHBOURS)
    ("AL", "GR"),
    ("AL", "MK"),
    ("AL", "XK"),
    ("XK", "MK"),
)
ALL_BORDERS: tuple[tuple[str, str], ...] = (*MAP_BORDERS, *OUTSIDE_BORDERS)


class FlowSource(Protocol):
    """What the survey needs of the platform's client."""

    def flows(self, sender: str, receiver: str, start: datetime, end: datetime) -> list[Series]: ...


@dataclass(frozen=True, slots=True)
class Month:
    """One border, one direction, one local month."""

    gwh: float
    #: share of the month's hours the platform reported a value for (above 1: overlapping series)
    coverage: float


def month_bounds(month: str) -> tuple[datetime, datetime]:
    """Start and end of a local month ("2024-03"), in UTC (see ``energy.local_day_bounds`` for why UTC)."""
    year, number = int(month[:4]), int(month[5:])
    first = date(year, number, 1)
    after = date(year + (number == 12), number % 12 + 1, 1)
    return (
        datetime.combine(first, time(), TIMEZONE).astimezone(UTC),
        datetime.combine(after, time(), TIMEZONE).astimezone(UTC),
    )


def _month_of(moment: datetime) -> str:
    local = moment.astimezone(TIMEZONE)
    return f"{local.year:04d}-{local.month:02d}"


def monthly(intervals: Iterable[Interval]) -> dict[str, Month]:
    """Energy per local month, each interval by its own length (hourly and 15-minute series alike), split at
    local midnight of the first. Coverage counts every interval: overlapping series show as more than 1."""
    mwh: dict[str, float] = defaultdict(float)
    seconds: dict[str, float] = defaultdict(float)
    for interval in intervals:
        cursor = interval.start
        while cursor < interval.end:
            month = _month_of(cursor)
            _, month_end = month_bounds(month)
            stop = min(interval.end, month_end)
            part = Interval(cursor, stop, interval.value)
            mwh[month] += part.mwh
            seconds[month] += (stop - cursor).total_seconds()
            cursor = stop
    result = {}
    for month in sorted(mwh):
        start, end = month_bounds(month)
        result[month] = Month(
            gwh=round(mwh[month] / 1000, 3), coverage=round(seconds[month] / (end - start).total_seconds(), 4)
        )
    return result


# ---------------------------------------------------------------- the survey


def candidates(country: str, neighbour: str) -> dict[str, str]:
    """Name → EIC of every code the country's side of this border may be published under."""
    if country in ALTERNATIVES:
        return dict(ALTERNATIVES[country])
    if country == "IT":
        return {"IT": AREAS["IT"], **ITALY_ZONE_OF.get(neighbour, {})}
    if country in AREAS:
        return {country: AREAS[country]}
    return {country: OUTSIDE[country]}


def windows(now: datetime) -> list[tuple[str, datetime, datetime]]:
    """The whole of 2024 (compared with Eurostat), and months on both sides of every change of areas."""
    # the month before the local one now is in (in UTC, the first of a month can still be the month before)
    local_first = now.astimezone(TIMEZONE).replace(day=1, hour=12)
    last = _month_of(local_first - timedelta(days=1))
    chosen = ["2016-03", "2018-09", "2018-11", "2021-06", "2023-03", last]
    year_start, _ = month_bounds("2024-01")
    _, year_end = month_bounds("2024-12")
    return [("2024", year_start, year_end), *((month, *month_bounds(month)) for month in chosen)]


def _energy(client: FlowSource, sender: str, receiver: str, start: datetime, end: datetime) -> dict[str, Any]:
    try:
        series = client.flows(sender, receiver, start, end)
    except NoData:
        return {"noData": True}
    except (EntsoeError, EntsoeParseError) as exc:
        return {"error": str(exc)[:200]}
    months = monthly(iv for each in series for iv in each.intervals)
    return {
        "gwh": round(sum(month.gwh for month in months.values()), 1),
        "coverage": round(min((month.coverage for month in months.values()), default=0.0), 3),
        "maxCoverage": round(max((month.coverage for month in months.values()), default=0.0), 3),
        "series": len(series),
        "resolutions": sorted({str(iv.end - iv.start) for each in series for iv in each.intervals[:1]}),
    }


def eurostat_2024(countries: Mapping[str, Sequence[trade.Series]]) -> dict[tuple[str, str], float]:
    """(from, to) → GWh in 2024, from the reporting countries' yearly electricity exports and imports.

    Both sides of a border on the map report: the exporter's figure is kept, the importer's is used only
    where the exporter has none (a country outside the map)."""
    found: dict[tuple[str, str], float] = {}
    for geo, series in countries.items():
        for each in series:
            if each.commodity != "electricity" or each.frequency != "year" or "2024" not in each.periods:
                continue
            index = each.periods.index("2024")
            for partner, values in each.partners.items():
                value = values[index]
                if value is None:
                    continue
                key = (geo, partner) if each.flow == "export" else (partner, geo)
                if each.flow == "export" or key not in found:
                    found[key] = value
    return found


def eurostat_reference(client: httpx.Client, now: datetime) -> dict[tuple[str, str], float]:
    """Eurostat's 2024 electricity trade by partner, read now (two requests)."""
    countries: dict[str, list[trade.Series]] = defaultdict(list)
    for source in trade.SOURCES:
        if source.parts[0].commodity == "electricity":
            for geo, series in trade.series_of(source, trade.fetch(client, source, now)).items():
                countries[geo].extend(series)
    return eurostat_2024(countries)


def survey(
    client: FlowSource,
    now: datetime,
    countries: Sequence[str],
    reference: Mapping[tuple[str, str], float],
) -> dict[str, Any]:
    """Every border touching one of ``countries``: per candidate pair, direction and window, the answer."""
    chosen = set(countries)
    result: dict[str, Any] = {"generatedAt": now.isoformat(), "windows": [], "borders": []}
    spans = windows(now)
    result["windows"] = [name for name, _start, _end in spans]
    for a, b in ALL_BORDERS:
        if not chosen & {a, b}:
            continue
        border: dict[str, Any] = {"border": f"{a}-{b}", "pairs": []}
        for a_name, a_eic in candidates(a, b).items():
            for b_name, b_eic in candidates(b, a).items():
                pair: dict[str, Any] = {"a": a_name, "b": b_name, "aEic": a_eic, "bEic": b_eic}
                for sender, receiver, key in ((a, b, "forward"), (b, a, "backward")):
                    send, receive = (a_eic, b_eic) if key == "forward" else (b_eic, a_eic)
                    pair[key] = {
                        "eurostat2024": reference.get((sender, receiver)),
                        "windows": {
                            name: _energy(client, send, receive, start, end) for name, start, end in spans
                        },
                    }
                border["pairs"].append(pair)
        result["borders"].append(border)
        log.info("exchange survey", extra={"border": border["border"], "pairs": len(border["pairs"])})
    return result


def _cell(answer: Mapping[str, Any]) -> str:
    if answer.get("noData"):
        return "—"
    if "error" in answer:
        return "greška"
    text = f"{answer['gwh']:,.0f}"
    if answer["maxCoverage"] > MAX_COVERAGE:
        text += f" ⚠{answer['maxCoverage']:.2f}"
    elif answer["coverage"] < MONTH_COMPLETE:
        text += f" ({answer['coverage']:.0%})"
    return text


def markdown(document: Mapping[str, Any]) -> str:
    """Per border a table: each pair and direction, Eurostat's 2024 next to the platform's, then the months.
    GWh; "—" no data, "(87 %)" a month or year not fully covered, "⚠1.50" overlapping series."""
    names = document["windows"]
    lines = [
        "## ENTSO-E: fizički tokovi po granici (izviđanje)",
        "",
        "GWh po smjeru. „—” nema podataka, „(87 %)” nepotpuno, „⚠1,50” preklapanje nizova.",
        "",
    ]
    for border in document["borders"]:
        lines += [f"### {border['border']}", ""]
        lines.append("| Par | Smjer | Eurostat 2024 | " + " | ".join(names) + " |")
        lines.append("|---|---|---|" + "---|" * len(names))
        a, b = border["border"].split("-")
        for pair in border["pairs"]:
            for key, arrow in (("forward", f"{a}→{b}"), ("backward", f"{b}→{a}")):
                side = pair[key]
                reference = side["eurostat2024"]
                cells = " | ".join(_cell(side["windows"][name]) for name in names)
                lines.append(
                    f"| {pair['a']} · {pair['b']} | {arrow} | "
                    f"{'' if reference is None else f'{reference:,.0f}'} | {cells} |"
                )
        lines.append("")
    return "\n".join(lines) + "\n"
