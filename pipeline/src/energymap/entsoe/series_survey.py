"""What the ENTSO-E Transparency Platform holds for an area, year by year: a survey before an area joins.

For each area and calendar year since ``FIRST_YEAR`` three data items are asked once each:

* ``A75`` actual generation per production type: GWh per type and the hours it covers;
* ``A65`` actual total load: GWh and hours;
* ``A44`` day-ahead prices: hours priced, mean, lowest and highest (EUR/MWh).

Areas outside the map (Albania, Kosovo, …) are planned against this answer before they are added (Faza AX in
tasks/todo.md), and the same table for Serbia shows whether its figures still include Kosovo's plants. It
publishes nothing: the result goes to the job summary and to a file. A failed request is written down and
the survey goes on, so one bad year does not hide the others.
"""

from __future__ import annotations

import logging
from collections.abc import Callable, Iterable, Mapping
from datetime import UTC, datetime
from typing import Any, Protocol

from energymap.entsoe.capacity import FIRST_YEAR, PSR_NAMES
from energymap.entsoe.client import EntsoeError, NoData
from energymap.entsoe.parse import EntsoeParseError, Interval, Series

log = logging.getLogger(__name__)

Query = Callable[[str, datetime, datetime], list[Series]]


class SeriesSource(Protocol):
    """What the survey needs from a client (EntsoeClient, or a stand-in in tests)."""

    def generation(self, area: str, start: datetime, end: datetime) -> list[Series]: ...
    def load(self, area: str, start: datetime, end: datetime) -> list[Series]: ...
    def prices(self, zone: str, start: datetime, end: datetime) -> list[Series]: ...


def _hours(interval: Interval) -> float:
    return (interval.end - interval.start).total_seconds() / 3600


def _energy(series: Iterable[Series]) -> tuple[float, float]:
    """GWh and hours covered. Each interval is counted once by its start, so a series repeated in the
    answer (the platform splits long periods into several) does not double the energy."""
    seen: dict[datetime, Interval] = {}
    for each in series:
        for interval in each.intervals:
            seen.setdefault(interval.start, interval)
    mwh = sum(interval.value * _hours(interval) for interval in seen.values())
    return round(mwh / 1000, 1), round(sum(_hours(interval) for interval in seen.values()), 1)


def generation_summary(series: list[Series]) -> dict[str, Any]:
    """Per production type: GWh and hours. Consumption series (pumping) are not generation: left out."""
    by_type: dict[str, list[Series]] = {}
    for each in series:
        if not each.consumption:
            by_type.setdefault(each.psr_type or "?", []).append(each)
    types = {psr: _energy(parts) for psr, parts in by_type.items()}
    return {
        "gwh": {psr: gwh for psr, (gwh, _) in types.items()},
        "hours": {psr: hours for psr, (_, hours) in types.items()},
    }


def load_summary(series: list[Series]) -> dict[str, Any]:
    gwh, hours = _energy(series)
    return {"gwh": gwh, "hours": hours}


def price_summary(series: list[Series]) -> dict[str, Any]:
    """Hours priced and the mean (weighted by duration), lowest and highest price."""
    seen: dict[datetime, Interval] = {}
    for each in series:
        for interval in each.intervals:
            seen.setdefault(interval.start, interval)
    intervals = list(seen.values())
    hours = sum(_hours(interval) for interval in intervals)
    if not intervals or hours == 0:
        return {"hours": 0.0, "mean": None, "min": None, "max": None}
    mean = sum(interval.value * _hours(interval) for interval in intervals) / hours
    values = [interval.value for interval in intervals]
    return {"hours": round(hours, 1), "mean": round(mean, 2), "min": min(values), "max": max(values)}


#: data item → (how to ask, how to summarise)
ITEMS: dict[str, tuple[Callable[[SeriesSource], Query], Callable[[list[Series]], dict[str, Any]]]] = {
    "generation": (lambda source: source.generation, generation_summary),
    "load": (lambda source: source.load, load_summary),
    "prices": (lambda source: source.prices, price_summary),
}


def survey(source: SeriesSource, now: datetime, areas: Mapping[str, str]) -> dict[str, Any]:
    """``areas`` maps a country code to its EIC. Per country and data item: the summary of every year that
    has data, the years without any, and the error of every request that failed."""
    years = list(range(FIRST_YEAR, now.year + 1))
    result: dict[str, Any] = {"generatedAt": now.isoformat(), "years": years, "countries": {}}
    for code, eic in areas.items():
        country: dict[str, Any] = {"eic": eic}
        for item, (ask, summarise) in ITEMS.items():
            entry: dict[str, Any] = {"years": {}, "noData": [], "errors": {}}
            for year in years:
                start = datetime(year, 1, 1, tzinfo=UTC)
                end = min(datetime(year + 1, 1, 1, tzinfo=UTC), now)
                try:
                    entry["years"][str(year)] = summarise(ask(source)(eic, start, end))
                except NoData:
                    entry["noData"].append(year)
                except (EntsoeError, EntsoeParseError) as exc:
                    entry["errors"][str(year)] = str(exc)
            country[item] = entry
        result["countries"][code] = country
        log.info("series survey", extra={"country": code, "eic": eic})
    return result


def _missing_lines(entry: Mapping[str, Any]) -> list[str]:
    lines = []
    if entry["noData"]:
        lines.append(f"Bez podataka za godine: {', '.join(str(year) for year in entry['noData'])}.")
    lines += [f"Greška {year}: {error}" for year, error in entry["errors"].items()]
    return lines


def markdown(document: Mapping[str, Any]) -> str:
    """The survey as tables for the job summary: per country generation by type, load and prices by year."""
    lines = ["## ENTSO-E: proizvodnja, potrošnja i cijene po godini (pregled)", ""]
    for code, country in document["countries"].items():
        lines += [f"### {code} · `{country['eic']}`", "", "**Proizvodnja (A75)**", ""]
        generation = country["generation"]
        lines += _missing_lines(generation)
        if generation["years"]:
            lines += ["", "| Godina | Ukupno GWh | Po vrsti (GWh, sati) |", "|---|---|---|"]
            for year, summary in generation["years"].items():
                parts = ", ".join(
                    f"{PSR_NAMES.get(psr, psr)} {gwh:,.0f} ({summary['hours'][psr]:,.0f} h)"
                    for psr, gwh in sorted(summary["gwh"].items(), key=lambda item: -item[1])
                )
                lines.append(f"| {year} | {sum(summary['gwh'].values()):,.0f} | {parts} |")
        lines += ["", "**Potrošnja (A65) i cijene (A44)**", ""]
        load, prices = country["load"], country["prices"]
        lines += [f"Potrošnja: {line}" for line in _missing_lines(load)]
        lines += [f"Cijene: {line}" for line in _missing_lines(prices)]
        years = sorted(set(load["years"]) | set(prices["years"]))
        if years:
            lines += [
                "",
                "| Godina | Potrošnja GWh | Sati potrošnje | Sati cijena | Prosjek €/MWh | Min. | Maks. |",
                "|---|---|---|---|---|---|---|",
            ]
            for year in years:
                used = load["years"].get(year)
                price = prices["years"].get(year)
                cells = [
                    f"{used['gwh']:,.0f}" if used else "—",
                    f"{used['hours']:,.0f}" if used else "—",
                    f"{price['hours']:,.0f}" if price else "—",
                    *(
                        f"{price[key]:,.2f}" if price and price[key] is not None else "—"
                        for key in ("mean", "min", "max")
                    ),
                ]
                lines.append(f"| {year} | " + " | ".join(cells) + " |")
        lines.append("")
    return "\n".join(lines) + "\n"
