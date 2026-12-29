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
class Station:
    """A station of a city the EEA service has no name for (Z4b): its code, as in the sampling points' file
    names (``SPO-RS0032A_06001_100``), and where it stands, from the EEA's station table on Zenodo."""

    code: str
    lon: float
    lat: float
    #: the EEA's station area: urban or suburban here
    area: str
    #: the station's files by name, for a country whose file names carry no station code (Croatia's are
    #: ``HR_DOC_TYPE_D_SPO_941``; Z4c): read off the EEA's station service, where each station links its files
    points: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class City:
    id: str
    name: str
    #: the city as the EEA service names it, or None when the service has no name for it (the western Balkans)
    eea_city: str | None
    country: str
    #: the point the weather is asked for: the city centre
    lon: float
    lat: float
    #: when the service has no name for the city: its stations, whose files are taken from the country's
    stations: tuple[Station, ...] = ()


#: the pilot (tasks/todo.md, Faza Z, owner 2026-12-17: Zagreb with EEA data plus Slavonski Brod), then Z4a
#: (owner 2026-12-19: Croatia and its EU neighbours, each with a current PM2.5 series counted beforehand). The
#: name is the city's own (the page puts it in the reader's language); the point is the city's Wikidata
#: coordinate (P625), checked 2026-12-19. Z4a left Rijeka out: the series the EEA ties to its name are an
#: hourly monitor (SPO_1018) with negative daily means on 137 of 1713 days, and a daily one ending in 2021.
CITIES: tuple[City, ...] = (
    City("zagreb", "Zagreb", "Zagreb", "HR", 15.977, 45.813),
    City("slavonski-brod", "Slavonski Brod", "Slavonski Brod", "HR", 18.016, 45.160),
    City("split", "Split", "Split", "HR", 16.440, 43.510),
    # Z4c (owner 2026-12-20: "da, napiši plan za četiri hrvatska grada"): Croatian PM2.5 points the EEA ties
    # to no city, placed by the EEA's station service (each station links its files there), the area from the
    # station table on Zenodo. Each station has one PM2.5 point, at least three whole validated winters and no
    # negative daily mean. Rijeka's is the reference daily series (gravimetric), not the hourly monitor above.
    # Centres are Wikidata's P625, checked 2026-12-20.
    City(
        "rijeka",
        "Rijeka",
        None,
        "HR",
        14.433,
        45.333,
        (Station("HR0031A", 14.4835, 45.3208, "suburban", ("HR_DOC_TYPE_D_SPO_941",)),),
    ),
    City(
        "osijek",
        "Osijek",
        None,
        "HR",
        18.670,
        45.560,
        (Station("HR0039A", 18.7309, 45.5577, "suburban", ("HR_DOC_TYPE_D_SPO_1028",)),),
    ),
    # an industrial town (the petrochemical plant): the station is an urban background one
    City(
        "kutina",
        "Kutina",
        None,
        "HR",
        16.777,
        45.479,
        (Station("HR0035A", 16.7685, 45.4856, "urban", ("HR_DOC_TYPE_D_SPO_1011",)),),
    ),
    City(
        "koprivnica",
        "Koprivnica",
        None,
        "HR",
        16.817,
        46.150,
        (Station("HR0037A", 16.8432, 46.1613, "suburban", ("HR_DOC_TYPE_D_SPO_1015",)),),
    ),
    City("ljubljana", "Ljubljana", "Ljubljana", "SI", 14.506, 46.051),
    City("maribor", "Maribor", "Maribor", "SI", 15.633, 46.550),
    City("wien", "Wien", "Wien", "AT", 16.373, 48.208),
    City("graz", "Graz", "Graz", "AT", 15.439, 47.071),
    City("klagenfurt", "Klagenfurt", "Klagenfurt", "AT", 14.300, 46.617),
    City("budapest", "Budapest", "Budapest", "HU", 19.041, 47.498),
    City("trieste", "Trieste", "Trieste", "IT", 13.770, 45.650),
    City("udine", "Udine", "Udine", "IT", 13.233, 46.067),
    # Z4b (owner 2026-12-20: seven cities, those with at least three whole validated winters, Peć and
    # Mitrovica left out so Kosovo does not outweigh the rest). The EEA service names no city here: each city
    # lists its urban and suburban stations within 10 km of its centre, placed by the EEA's station table on
    # Zenodo (doi 10.5281/zenodo.17085064, CC BY 4.0), and the usual rule picks the PM2.5 series among them.
    # Centres are Wikidata's P625, checked 2026-12-20. Montenegro and Tirana have at most one whole validated
    # winter.
    City(
        "beograd",
        "Beograd",
        None,
        "RS",
        20.457,
        44.818,
        (
            Station("RS0028A", 20.4502, 44.7987, "urban"),
            Station("RS0032A", 20.4591, 44.8211, "urban"),
            Station("RS0036A", 20.4002, 44.8032, "urban"),
        ),
    ),
    City(
        "sarajevo",
        "Sarajevo",
        None,
        "BA",
        18.413,
        43.856,
        (
            Station("BA0029A", 18.4231, 43.8675, "urban"),
            Station("BA0043A", 18.3111, 43.8301, "urban"),
            Station("BA0061A", 18.342, 43.9, "urban"),
        ),
    ),
    # no background station: a traffic one (BA0031A) and industrial ones
    City(
        "tuzla",
        "Tuzla",
        None,
        "BA",
        18.675,
        44.539,
        (
            Station("BA0031A", 18.6733, 44.5406, "urban"),
            Station("BA0032A", 18.6617, 44.5347, "suburban"),
            Station("BA0044A", 18.6002, 44.5237, "suburban"),
            Station("BA0046A", 18.6485, 44.4541, "urban"),
        ),
    ),
    # one industrial station; BA0051A, 10 km north, is rural
    City("zenica", "Zenica", None, "BA", 17.904, 44.202, (Station("BA0038A", 17.8911, 44.2254, "suburban"),)),
    City(
        "pristina",
        "Pristina",
        None,
        "XK",
        21.167,
        42.667,
        (
            Station("XK0001A", 21.1371, 42.6488, "suburban"),
            Station("XK0002A", 21.1573, 42.6596, "urban"),
            Station("XK0010A", 21.0528, 42.6779, "suburban"),
            Station("XK0011A", 21.0733, 42.6839, "urban"),
            Station("XK0012A", 21.0833, 42.6597, "suburban"),
        ),
    ),
    City("prizren", "Prizren", None, "XK", 20.740, 42.230, (Station("XK0006A", 20.7279, 42.2199, "urban"),)),
    City("korce", "Korçë", None, "AL", 20.767, 40.617, (Station("AL0203A", 20.7802, 40.6259, "suburban"),)),
)

#: Towns with hourly data only (tasks/todo.md, „Zrak, korak B-4”; owner 2026-12-22: "dodaj svih pet"): five
#: largest Croatian towns the list above lacks. None has three whole validated winters of PM2.5 at EEA, so
#: none has winter patterns, a page or a place in the winter grid; the hourly files carry them with
#: "winters": false and their hours come from the national portal alone (iszz.py). Centres are Wikidata's
#: P625, read 2026-12-22 (Q3370, Q331141, Q4656, Q3617, Q5420).
HOURLY_CITIES: tuple[City, ...] = (
    City("zadar", "Zadar", None, "HR", 15.227, 44.114),
    City("velika-gorica", "Velika Gorica", None, "HR", 16.067, 45.700),
    City("pula", "Pula", None, "HR", 13.846, 44.870),
    City("karlovac", "Karlovac", None, "HR", 15.556, 45.493),
    City("varazdin", "Varaždin", None, "HR", 16.338, 46.308),
)

#: every city of the hourly files, in its order: those with winters, then those with hours only
NOW_CITIES: tuple[City, ...] = (*CITIES, *HOURLY_CITIES)

#: EEA names no reporting body per station (Z5 step 2), so the countries are credited as a whole; ERA5 is
#: Copernicus's under CC BY 4.0, which asks to say the data was changed (daily means, winter figures)
SOURCES = (
    {
        "name": "European Environment Agency, Air Quality Download Service, data of the reporting countries "
        "(E1a verified, E2a up-to-date)",
        "url": "https://eeadmz1-downloads-webapp.azurewebsites.net/",
    },
    {
        "name": "Weather data by Open-Meteo.com (ERA5 reanalysis)",
        "url": "https://open-meteo.com/",
        "license": "CC-BY-4.0",
    },
    {
        "name": "Contains modified Copernicus Climate Change Service information: "
        "ERA5 hourly data on single levels",
        "url": "https://doi.org/10.24381/cds.adbb2d47",
        "license": "CC-BY-4.0",
    },
)
#: where the stations of a city without an EEA name stand (Z4b)
STATIONS_SOURCE = {
    "name": "European Environment Agency; Heisig, J. (2025), "
    "EEA Air Quality In-Situ Measurement Station Data, v3 (station table)",
    "url": "https://doi.org/10.5281/zenodo.17085064",
    "license": "CC-BY-4.0",
}


#: which files are a station's, for a city found by its stations' points (Z4c)
POINTS_SOURCE = {
    "name": "European Environment Agency, Air Quality Download Service, monitoring stations (map service)",
    "url": "https://air.discomap.eea.europa.eu/arcgis/rest/services/AirQuality/"
    "AirQualityDownloadServiceEUMonitoringStations/MapServer",
}


def city_sources(city: City) -> list[dict[str, str]]:
    """The sources of a city's documents: the station table too when the city is found by its stations, and
    the EEA's station service when its stations are known by their files."""
    points = any(station.points for station in city.stations)
    return [
        *SOURCES,
        *([STATIONS_SOURCE] if city.stations else []),
        *([POINTS_SOURCE] if points else []),
    ]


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
        "sources": city_sources(city),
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
            "sources": city_sources(city),
        }
    return documents
