"""When a city's winter air is bad: ``air/<city>/patterns.json``, computed from its daily document
(tasks/todo.md, Faza Z, Z3).

Only validated days count (before a series' ``unverifiedFrom``). The regimes are winter days (XII-II)
sorted by the day's mean temperature and the highest the boundary layer got; wind is a view of its own. The
thresholds are fixed, so a chart means the same thing from one build to the next. A group of fewer than
``MIN_DAYS`` days gives its count and no statistics. The page says what a pattern is not: a cause, the
whole city, a measured weather.
"""

from __future__ import annotations

import calendar
import statistics
from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

from energymap.air.eea import AirDataError
from energymap.air.series import eea_day

PATTERNS_VERSION = 1
WINTER_MONTHS = (12, 1, 2)
#: band edges: below the first is band 0, from the first to below the second band 1, from the second band 2
TEMPERATURE_EDGES = (0.0, 5.0)  # °C, the day's mean
BOUNDARY_LAYER_EDGES = (400.0, 800.0)  # m, the day's highest
WIND_EDGES = (2.0, 4.0)  # m/s, the day's mean
#: a winter measured on at least this share of its days is whole (WHOLE_WINTER_SHARE in web/src/air/facts.ts:
#: the page compares whole winters only)
WHOLE_WINTER_SHARE = 0.85
#: a PM2.5 series is current when its last whole winter is at most this many seasons before the city's latest
CURRENT_SEASONS = 1
#: fewer days than this say nothing about a group; it shows its count only
MIN_DAYS = 30
#: the EU daily limit value for PM2.5 from 2030 (Directive (EU) 2024/2881), µg/m³;
#: checked at the source before Z5
DAILY_LIMIT = 25.0
#: the last twelve months on the air page (tasks/todo.md, „Zrak: zadnjih 12 mjeseci”): this many days up to
#: the document's last day, every value drawn, unverified ones too
RECENT_DAYS = 365
#: a series is current when it has a value in this many last days of the window
CURRENT_DAYS = 14
#: the worst episode: the winter week with the highest mean, drawn with a week either side
EPISODE_DAYS = 7
EPISODE_MIN_DAYS = 6
EPISODE_PAD = 7


def band(value: float, edges: tuple[float, float]) -> int:
    return sum(1 for edge in edges if value >= edge)


def summary(values: Sequence[float]) -> dict[str, Any]:
    """Count, and with enough days the median and 90th percentile (inclusive method, as numpy's default)."""
    if len(values) < MIN_DAYS:
        return {"days": len(values)}
    p90 = statistics.quantiles(values, n=10, method="inclusive")[-1]
    return {"days": len(values), "median": round(statistics.median(values), 1), "p90": round(p90, 1)}


@dataclass(frozen=True, slots=True)
class _Column:
    sampling_point: str
    #: "day" (a daily, reference measurement) or "hourMean" (the daily mean of an hourly monitor)
    kind: str
    #: validated values by day
    values: dict[date, float]


def _days(daily: Mapping[str, Any]) -> list[date]:
    first = date.fromisoformat(daily["firstDay"])
    return [first + timedelta(days=i) for i in range(daily["days"])]


def _validated(series: Mapping[str, Any], days: Sequence[date]) -> _Column:
    cut = series["unverifiedFrom"]
    # the first unverified value starts at this moment; its EEA day and every later one are not validated
    first_unverified = None if cut is None else eea_day(datetime.fromisoformat(cut.replace("Z", "+00:00")))
    values = {
        day: float(value)
        for day, value in zip(days, series["values"], strict=True)
        if value is not None and (first_unverified is None or day < first_unverified)
    }
    return _Column(series["samplingPoint"], series["kind"], values)


def _pm25(daily: Mapping[str, Any], days: Sequence[date]) -> _Column:
    """The PM2.5 series the patterns are drawn from (tasks/todo.md, Z4a, owner 2026-12-19: proposal B).

    Only current series take part: those whose last whole winter is at most CURRENT_SEASONS before the latest
    whole winter of any of the city's PM2.5 series (all of them, when no series has a whole winter). A daily
    series comes before the daily mean of an hourly one; among the same kind, the most whole winters win, then
    the most validated days. Two sampling points are never joined into one line."""
    columns = [
        column
        for s in daily["series"]
        if s["pollutant"] == "pm25"
        for column in [_validated(s, days)]
        if column.values
    ]
    if not columns:
        raise AirDataError(f"{daily['city']['name']}: no validated PM2.5 series")
    whole = [_whole_winters(c) for c in columns]
    lasts = [seasons[-1] for seasons in whole if seasons]
    ranked = list(zip(columns, whole, strict=True))
    if lasts:
        ranked = [(c, w) for c, w in ranked if w and w[-1] >= max(lasts) - CURRENT_SEASONS]
    pool = [(c, w) for c, w in ranked if c.kind == "day"] or ranked
    return max(pool, key=lambda cw: (len(cw[1]), len(cw[0].values), cw[0].sampling_point))[0]


def _whole_winters(column: _Column) -> list[int]:
    """The first years of the column's whole winters, oldest first."""
    counts = Counter(_season_start(day) for day in column.values if _winter(day))
    return sorted(start for start, n in counts.items() if n >= WHOLE_WINTER_SHARE * _winter_length(start))


def _winter_length(start: int) -> int:
    """The calendar days of the winter that opens in ``start``: months from July on are in ``start``."""
    return sum(calendar.monthrange(start if m >= 7 else start + 1, m)[1] for m in WINTER_MONTHS)


def _weather(daily: Mapping[str, Any], days: Sequence[date], column: str) -> dict[date, float]:
    return {day: float(v) for day, v in zip(days, daily["weather"][column], strict=True) if v is not None}


def _winter(day: date) -> bool:
    return day.month in WINTER_MONTHS


def _season(day: date) -> str:
    """December opens the winter that ends in February: 2024-12-05 and 2025-02-01 are both "2024/25"."""
    start = _season_start(day)
    return f"{start}/{(start + 1) % 100:02d}"


def _season_start(day: date) -> int:
    return day.year if day.month == 12 else day.year - 1


def _weekend(day: date) -> bool:
    # an EEA day is a calendar day in UTC+1, so its weekday is the local one
    return day.weekday() >= 5


def _regimes(pm: _Column, temperature: Mapping[date, float], layer: Mapping[date, float]) -> list[list[Any]]:
    cells: list[list[list[float]]] = [[[] for _ in range(3)] for _ in range(3)]
    for day, value in pm.values.items():
        if _winter(day) and day in temperature and day in layer:
            cells[band(temperature[day], TEMPERATURE_EDGES)][band(layer[day], BOUNDARY_LAYER_EDGES)].append(
                value
            )
    return [[summary(cell) for cell in row] for row in cells]


def _by_band(pm: _Column, variable: Mapping[date, float], edges: tuple[float, float]) -> list[dict[str, Any]]:
    groups: list[list[float]] = [[] for _ in range(3)]
    for day, value in pm.values.items():
        if _winter(day) and day in variable:
            groups[band(variable[day], edges)].append(value)
    return [summary(group) for group in groups]


def _months(pm: _Column) -> list[dict[str, Any]]:
    groups: list[list[float]] = [[] for _ in range(12)]
    for day, value in pm.values.items():
        groups[day.month - 1].append(value)
    return [summary(group) for group in groups]


def _winters(pm: _Column) -> list[dict[str, Any]]:
    seasons: dict[str, list[float]] = {}
    for day, value in sorted(pm.values.items()):
        if _winter(day):
            seasons.setdefault(_season(day), []).append(value)
    return [
        {"season": season, **summary(values), "daysOver": sum(1 for v in values if v > DAILY_LIMIT)}
        for season, values in seasons.items()
    ]


def _winter_days(
    pm: _Column, temperature: Mapping[date, float], wind: Mapping[date, float]
) -> list[dict[str, Any]]:
    """Every calendar day of each winter in ``winters``, in the same order: the validated particles and the
    day's weather, gaps kept (tasks/todo.md, „Novi izgled u osam cjelina”, 1). The particles are the very
    values ``winters`` counts, so its ``days`` and ``daysOver`` can be read off them."""
    rows: list[dict[str, Any]] = []
    for start in sorted({_season_start(day) for day in pm.values if _winter(day)}):
        first = date(start, WINTER_MONTHS[0], 1)
        days = [first + timedelta(days=i) for i in range(_winter_length(start))]
        rows.append(
            {
                "season": _season(first),
                "firstDay": first.isoformat(),
                "pm25": [pm.values.get(day) for day in days],
                "temperatureMean": [temperature.get(day) for day in days],
                "windMean": [wind.get(day) for day in days],
            }
        )
    return rows


def _split(values: Iterable[tuple[date, float]]) -> dict[str, Any]:
    weekday: list[float] = []
    weekend: list[float] = []
    for day, value in values:
        (weekend if _weekend(day) else weekday).append(value)
    return {"weekday": summary(weekday), "weekend": summary(weekend)}


def _episode(pm: _Column, daily: Mapping[str, Any], days: Sequence[date]) -> dict[str, Any] | None:
    """The winter week with the highest mean PM2.5 (at least EPISODE_MIN_DAYS of its days measured; on a tie
    the earlier), with EPISODE_PAD days either side and the day's weather."""
    best: tuple[float, date] | None = None
    for start in sorted(pm.values):
        week = [start + timedelta(days=i) for i in range(EPISODE_DAYS)]
        if not all(_winter(day) for day in week):
            continue
        measured = [pm.values[day] for day in week if day in pm.values]
        if len(measured) < EPISODE_MIN_DAYS:
            continue
        mean = statistics.fmean(measured)
        if best is None or mean > best[0]:
            best = (mean, start)
    if best is None:
        return None
    first = best[1] - timedelta(days=EPISODE_PAD)
    window = [first + timedelta(days=i) for i in range(EPISODE_DAYS + 2 * EPISODE_PAD)]
    index = {day: i for i, day in enumerate(days)}

    def column(name: str) -> list[float | None]:
        values = daily["weather"][name]
        return [values[index[day]] if day in index else None for day in window]

    return {
        "firstDay": first.isoformat(),
        "peakFirstDay": best[1].isoformat(),
        "peakMean": round(best[0], 1),
        "pm25": [pm.values.get(day) for day in window],
        "temperatureMean": column("temperatureMean"),
        "boundaryLayerMax": column("boundaryLayerMax"),
        "boundaryLayerMin": column("boundaryLayerMin"),
        "windMean": column("windMean"),
    }


def _all_values(series: Mapping[str, Any], days: Sequence[date]) -> dict[date, float]:
    return {day: float(v) for day, v in zip(days, series["values"], strict=True) if v is not None}


def _unverified_day(series: Mapping[str, Any]) -> date | None:
    cut = series["unverifiedFrom"]
    return None if cut is None else eea_day(datetime.fromisoformat(cut.replace("Z", "+00:00")))


def _recent(daily: Mapping[str, Any], days: Sequence[date], pm: _Column) -> dict[str, Any]:
    """The last RECENT_DAYS of the document: one particle series and the day's weather, gaps kept.

    The series is a current PM2.5 one (a value in the last CURRENT_DAYS), else a current PM10 one, else the
    winter patterns' PM2.5 series; among current ones the most values in the window, then a daily one before
    an hourly one. Unverified values are drawn (this is a picture of the last months, not a statistic); the
    page says from when they are unverified. Two sampling points are never joined."""
    window = list(days[-RECENT_DAYS:])
    recent_start = window[-CURRENT_DAYS] if len(window) >= CURRENT_DAYS else window[0]

    def current(pollutant: str) -> Mapping[str, Any] | None:
        found = [
            (s, values)
            for s in daily["series"]
            if s["pollutant"] == pollutant
            for values in [_all_values(s, days)]
            if any(day >= recent_start for day in values)
        ]
        if not found:
            return None
        best: Mapping[str, Any] = max(
            found,
            key=lambda sv: (
                sum(1 for d in sv[1] if d >= window[0]),
                sv[0]["kind"] == "day",
                sv[0]["samplingPoint"],
            ),
        )[0]
        return best

    series = current("pm25") or current("pm10")
    if series is None:
        series = next(
            s for s in daily["series"] if s["pollutant"] == "pm25" and s["samplingPoint"] == pm.sampling_point
        )
    values = _all_values(series, days)
    unverified = _unverified_day(series)
    index = {day: i for i, day in enumerate(days)}

    def weather(name: str) -> list[float | None]:
        column = daily["weather"][name]
        return [column[index[day]] for day in window]

    measured = [day for day in window if day in values]
    weathered = [day for day in window if daily["weather"]["windMean"][index[day]] is not None]
    return {
        "firstDay": window[0].isoformat(),
        "lastDay": window[-1].isoformat(),
        "pollutant": series["pollutant"],
        "samplingPoint": series["samplingPoint"],
        "kind": series["kind"],
        "unverifiedFrom": None if unverified is None or unverified > window[-1] else unverified.isoformat(),
        "measuredThrough": measured[-1].isoformat() if measured else None,
        "weatherThrough": weathered[-1].isoformat() if weathered else None,
        "values": [values.get(day) for day in window],
        "temperatureMean": weather("temperatureMean"),
        "boundaryLayerMax": weather("boundaryLayerMax"),
        "boundaryLayerMin": weather("boundaryLayerMin"),
        "windMean": weather("windMean"),
    }


def patterns_document(daily: Mapping[str, Any], now: datetime) -> dict[str, Any]:
    days = _days(daily)
    pm = _pm25(daily, days)
    temperature = _weather(daily, days, "temperatureMean")
    layer = _weather(daily, days, "boundaryLayerMax")
    wind = _weather(daily, days, "windMean")
    no2 = [
        _validated(s, days) for s in daily["series"] if s["pollutant"] == "no2" and s["kind"] == "hourMean"
    ]
    return {
        "version": PATTERNS_VERSION,
        "generatedAt": now.isoformat(),
        "city": daily["city"],
        "unit": daily["unit"],
        "basis": {
            "pollutant": "pm25",
            "samplingPoint": pm.sampling_point,
            "kind": pm.kind,
            "firstDay": min(pm.values).isoformat(),
            "validatedThrough": max(pm.values).isoformat(),
            "winterMonths": list(WINTER_MONTHS),
            "minDays": MIN_DAYS,
            "dailyLimit": DAILY_LIMIT,
            "thresholds": {
                "temperatureMean": list(TEMPERATURE_EDGES),
                "boundaryLayerMax": list(BOUNDARY_LAYER_EDGES),
                "windMean": list(WIND_EDGES),
            },
        },
        # [temperature band][boundary layer band]
        "regimes": _regimes(pm, temperature, layer),
        "wind": _by_band(pm, wind, WIND_EDGES),
        "months": _months(pm),
        "winters": _winters(pm),
        "winterDays": _winter_days(pm, temperature, wind),
        "weekdays": {
            "pm25Winter": _split((d, v) for d, v in pm.values.items() if _winter(d)),
            "no2": [{"samplingPoint": c.sampling_point, **_split(c.values.items())} for c in no2 if c.values],
        },
        "episode": _episode(pm, daily, days),
        "recent": _recent(daily, days, pm),
        "sources": daily["sources"],
    }
