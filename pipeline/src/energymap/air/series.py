"""A city's air quality and weather on one time axis: the documents ``air/<city>/daily.json`` and
``air/<city>/hourly-<year>.json`` (tasks/todo.md, Faza Z, Z1).

Days are EEA days: day D runs from D-1 23:00 to D 23:00 UTC (midnight to midnight UTC+1). The daily weather is
taken over that window; a day without all 24 hours of weather has none. An hourly EEA value is the mean over
[start, end); it is paired with the weather at ``end``. Gaps stay gaps (null), never interpolated.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from statistics import fmean
from typing import Any

from energymap.air.eea import EEA_OFFSET, Aggregation, AirDataError, Measurement
from energymap.air.weather import WeatherHour

VERSION = 1
#: daily.json alone: 2 added the day's highest boundary layer (Z3); the other air files keep VERSION
DAILY_VERSION = 2
#: a day's mean of an hourly series needs 75 % of its hours (the EU rule for daily means)
MIN_HOURS_FOR_DAY = 18
HOUR = timedelta(hours=1)


@dataclass(frozen=True, slots=True)
class City:
    id: str
    name: str
    #: the city as the EEA service names it
    eea_city: str
    country: str
    #: the point the weather is asked for: the city centre
    lon: float
    lat: float


#: the pilot (tasks/todo.md, Faza Z, owner 2026-12-17: Zagreb with EEA data plus Slavonski Brod), then Z4a
#: (owner 2026-12-19: Croatia and its EU neighbours, each with a current PM2.5 series counted beforehand). The
#: name is the city's own (the page puts it in the reader's language); the point is the city's Wikidata
#: coordinate (P625), checked 2026-12-19. Rijeka is left out: its only current PM2.5 series (an hourly
#: monitor, SPO_1018) has negative daily means on 137 of 1713 days and winter medians of 3-6 µg/m³ (Z4a).
CITIES: tuple[City, ...] = (
    City("zagreb", "Zagreb", "Zagreb", "HR", 15.977, 45.813),
    City("slavonski-brod", "Slavonski Brod", "Slavonski Brod", "HR", 18.016, 45.160),
    City("split", "Split", "Split", "HR", 16.440, 43.510),
    City("ljubljana", "Ljubljana", "Ljubljana", "SI", 14.506, 46.051),
    City("maribor", "Maribor", "Maribor", "SI", 15.633, 46.550),
    City("wien", "Wien", "Wien", "AT", 16.373, 48.208),
    City("graz", "Graz", "Graz", "AT", 15.439, 47.071),
    City("klagenfurt", "Klagenfurt", "Klagenfurt", "AT", 14.300, 46.617),
    City("budapest", "Budapest", "Budapest", "HU", 19.041, 47.498),
    City("trieste", "Trieste", "Trieste", "IT", 13.770, 45.650),
    City("udine", "Udine", "Udine", "IT", 13.233, 46.067),
)

SOURCES = (
    {
        "name": "European Environment Agency, Air Quality Download Service (E1a verified, E2a up-to-date)",
        "url": "https://eeadmz1-downloads-webapp.azurewebsites.net/",
    },
    {
        "name": "Weather data by Open-Meteo.com (ERA5 reanalysis)",
        "url": "https://open-meteo.com/",
        "license": "CC-BY-4.0",
    },
)


def eea_day(start: datetime) -> date:
    """The EEA day an interval starting at ``start`` (UTC) belongs to."""
    return (start + EEA_OFFSET).date()


def _round(value: float | None, digits: int) -> float | None:
    return None if value is None else round(value, digits)


#: daily weather column -> (hourly field, how the day's 24 hours are summed up, decimals)
DAILY_WEATHER: dict[str, tuple[str, Callable[[list[float]], float], int]] = {
    "temperatureMean": ("temperature_c", fmean, 1),
    "humidityMean": ("humidity_pct", fmean, 0),
    "pressureMean": ("pressure_hpa", fmean, 1),
    "windMean": ("wind_ms", fmean, 1),
    # the lowest the mixing layer got that day: how tightly the air was held near the ground
    "boundaryLayerMin": ("boundary_layer_m", min, 0),
    # the highest it got: how far the day mixed the air up. The lowest is the night's inversion on almost
    # every day, so it separates winter days poorly; the highest does (tasks/todo.md, Faza Z, Z3)
    "boundaryLayerMax": ("boundary_layer_m", max, 0),
}


def daily_weather(hours: Iterable[WeatherHour]) -> dict[str, dict[date, float]]:
    """Per column and EEA day. Each variable stands on its own: a day has a value where that variable has all
    24 hours (Open-Meteo's ERA5 lacks the boundary layer for January-June 2024, not the temperature)."""
    by_column: dict[str, defaultdict[date, dict[datetime, float]]] = {
        column: defaultdict(dict) for column in DAILY_WEATHER
    }
    for hour in hours:
        for column, (field, _, _) in DAILY_WEATHER.items():
            value = getattr(hour, field)
            if value is not None:
                by_column[column][eea_day(hour.time)][hour.time] = float(value)
    days: dict[str, dict[date, float]] = {}
    for column, by_day in by_column.items():
        summary = DAILY_WEATHER[column][1]
        days[column] = {day: summary(list(v.values())) for day, v in by_day.items() if len(v) == 24}
    return days


@dataclass(frozen=True, slots=True)
class Series:
    sampling_point: str
    pollutant: str
    aggregation: Aggregation
    values: dict[datetime, Measurement]

    @property
    def unverified_from(self) -> datetime | None:
        """The first unverified value; from it on every value counts as unverified. E1a ends where E2a
        begins, but E2a can flag a stretch "preliminary verified" after unverified hours (Ljubljana, 6-7
        February 2026): those are not counted as validated either, so the series keeps one boundary."""
        unverified = [m.start for m in self.values.values() if not m.verified]
        return min(unverified) if unverified else None

    @property
    def verified_after_boundary(self) -> int:
        """Values flagged verified after ``unverified_from``: counted as unverified, and logged, so that a
        boundary moving back into a validated year is seen rather than silent."""
        first = self.unverified_from
        return 0 if first is None else sum(1 for m in self.values.values() if m.verified and m.start > first)


def group_series(measurements: Iterable[Measurement]) -> list[Series]:
    groups: dict[tuple[str, str, Aggregation], dict[datetime, Measurement]] = defaultdict(dict)
    for m in measurements:
        groups[(m.sampling_point, m.pollutant, m.aggregation)][m.start] = m
    return [
        Series(point, pollutant, agg, values) for (point, pollutant, agg), values in sorted(groups.items())
    ]


def day_means(series: Series) -> dict[date, float]:
    """The daily mean of an hourly series, for days with at least MIN_HOURS_FOR_DAY valid hours."""
    by_day: defaultdict[date, list[float]] = defaultdict(list)
    for m in series.values.values():
        by_day[eea_day(m.start)].append(m.value)
    return {day: fmean(values) for day, values in by_day.items() if len(values) >= MIN_HOURS_FOR_DAY}


def _day_range(first: date, last: date) -> list[date]:
    return [first + timedelta(days=i) for i in range((last - first).days + 1)]


def _series_meta(series: Series, kind: str) -> dict[str, Any]:
    unverified = series.unverified_from
    return {
        "samplingPoint": series.sampling_point,
        "pollutant": series.pollutant,
        "kind": kind,
        "unverifiedFrom": None if unverified is None else unverified.isoformat().replace("+00:00", "Z"),
    }


def _city_meta(city: City) -> dict[str, Any]:
    return {"id": city.id, "name": city.name, "country": city.country, "weatherPoint": [city.lon, city.lat]}


def daily_document(
    city: City, series: Sequence[Series], weather: Iterable[WeatherHour], now: datetime
) -> dict[str, Any]:
    """Columns per EEA day: each daily series, the daily mean of each hourly series, and the day's weather."""
    columns: list[tuple[dict[str, Any], dict[date, float]]] = []
    for s in series:
        if s.aggregation is Aggregation.DAY:
            columns.append((_series_meta(s, "day"), {eea_day(t): m.value for t, m in s.values.items()}))
        else:
            columns.append((_series_meta(s, "hourMean"), day_means(s)))
    days_with_values = [day for _, values in columns for day in values]
    if not days_with_values:
        raise AirDataError(f"{city.name}: no measurements")
    days = _day_range(min(days_with_values), max(days_with_values))
    weather_days = daily_weather(weather)
    return {
        "version": DAILY_VERSION,
        "generatedAt": now.isoformat(),
        "city": _city_meta(city),
        "unit": "µg/m³",
        "firstDay": days[0].isoformat(),
        "days": len(days),
        "series": [
            {**meta, "values": [_round(values.get(day), 1) for day in days]} for meta, values in columns
        ],
        "weather": {
            column: [_round(weather_days[column].get(day), digits) for day in days]
            for column, (_, _, digits) in DAILY_WEATHER.items()
        },
        "sources": list(SOURCES),
    }


def hourly_documents(
    city: City, series: Sequence[Series], weather: Iterable[WeatherHour], now: datetime
) -> dict[int, dict[str, Any]]:
    """One document per EEA year (UTC+1, by the hour's start) with every hourly series and the weather at each
    hour's end. Years without any hourly value have no document."""
    hourly = [s for s in series if s.aggregation is Aggregation.HOUR]
    starts = [t for s in hourly for t in s.values]
    if not starts:
        return {}
    at = {h.time: h for h in weather}
    documents: dict[int, dict[str, Any]] = {}
    # an EEA year, like its days, runs from 23:00 UTC on the last day of the year before
    for year in range(eea_day(min(starts)).year, eea_day(max(starts)).year + 1):
        first = max(min(starts), datetime(year, 1, 1, tzinfo=UTC) - EEA_OFFSET)
        last = min(max(starts), datetime(year, 12, 31, 23, tzinfo=UTC) - EEA_OFFSET)
        hours = [first + HOUR * i for i in range(int((last - first) / HOUR) + 1)]
        values = [[_round(m.value, 1) if (m := s.values.get(t)) else None for t in hours] for s in hourly]
        if all(v is None for column in values for v in column):
            continue
        ends = [at.get(t + HOUR) for t in hours]
        documents[year] = {
            "version": VERSION,
            "generatedAt": now.isoformat(),
            "city": _city_meta(city),
            "unit": "µg/m³",
            "firstHour": first.isoformat().replace("+00:00", "Z"),
            "hours": len(hours),
            "series": [
                {**_series_meta(s, "hour"), "values": column}
                for s, column in zip(hourly, values, strict=True)
            ],
            "weather": {
                "temperature": [_round(None if w is None else w.temperature_c, 1) for w in ends],
                "humidity": [_round(None if w is None else w.humidity_pct, 0) for w in ends],
                "pressure": [_round(None if w is None else w.pressure_hpa, 1) for w in ends],
                "wind": [_round(None if w is None else w.wind_ms, 1) for w in ends],
                "boundaryLayer": [_round(None if w is None else w.boundary_layer_m, 0) for w in ends],
            },
            "sources": list(SOURCES),
        }
    return documents
