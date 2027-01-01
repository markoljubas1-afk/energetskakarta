"""The last seven days of the cities' air quality, for "now" on the map (tasks/todo.md, Faza Z, Z2): the
summary ``air/now/index.json`` and one ``air/now/<city>.json`` per city. A run collects them as one document,
``now.json``, which stays on its own disk.

Small on purpose, so it can be rebuilt every hour: only the EEA up-to-date (E2a, unverified) hourly files, and
the weather for the same hours from Open-Meteo's forecast service. The archive the history uses (ERA5) runs
about six days behind, so it has nothing for "now". Of the forecast models only NOAA GFS gives the boundary
layer height (checked 2026-12-17 against ECMWF IFS, ICON, Météo-France), so GFS gives all five variables: one
model, never mixed with ERA5. Hours after the moment of the run are forecasts and are cut; the files hold
only hours that have passed.
"""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Final

import httpx

from energymap.air import eea, iszz, openaq
from energymap.air.eea import AirDataError, Measurement
from energymap.air.publish import NOW_FILE, PREFIX
from energymap.air.series import HOURLY_CITIES, NOW_CITIES, VERSION, City, group_series
from energymap.air.weather import VARIABLES, WeatherHour, read_weather
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

#: the whole document, between fetching and publishing; never published itself
NOW_KEY = f"{PREFIX}/{NOW_FILE}"
#: the summary the map reads when the layer is switched on: every city, each series' newest value only
INDEX_KEY = f"{PREFIX}/now/index.json"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
FORECAST_MODEL = "gfs_seamless"
#: seven days of hours, the newest the last complete one
WINDOW_HOURS = 168
HOUR = timedelta(hours=1)
# rebuilt every hour; EEA itself publishes about every three hours
NOW_META = ObjectMeta("application/json; charset=utf-8", "public, max-age=300, must-revalidate")

SOURCES = (
    {
        "name": "European Environment Agency, Air Quality Download Service, data of the reporting countries "
        "(E2a up-to-date, not verified)",
        "url": "https://eeadmz1-downloads-webapp.azurewebsites.net/",
    },
    {
        "name": "Weather data by Open-Meteo.com (NOAA GFS)",
        "url": "https://open-meteo.com/",
        "license": "CC-BY-4.0",
    },
)


@dataclass(frozen=True, slots=True)
class CityRead:
    """What one run found for a city."""

    city: City
    measurements: list[Measurement]
    weather: list[WeatherHour]
    #: ``Last-Modified`` of each EEA file, to learn how often the service publishes
    published: list[str]
    #: the second sources that could not be read for the city, in words; the EEA part is published
    #: all the same
    failed: tuple[str, ...] = ()


def city_key(city_id: str) -> str:
    """A city's week of hours and weather, read when the city is opened."""
    return f"{PREFIX}/now/{city_id}.json"


def window(now: datetime) -> list[datetime]:
    """The starts of the last WINDOW_HOURS complete hours before ``now`` (UTC)."""
    end = now.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    return [end - HOUR * (WINDOW_HOURS - i) for i in range(WINDOW_HOURS)]


def fetch_recent_weather(client: httpx.Client, city: City, now: datetime) -> list[WeatherHour]:
    """The past seven days and today from the forecast service, without the hours still to come."""
    response = client.get(
        FORECAST_URL,
        params={
            "latitude": city.lat,
            "longitude": city.lon,
            "hourly": ",".join(VARIABLES),
            "models": FORECAST_MODEL,
            "past_days": 7,
            "forecast_days": 1,
            "timezone": "UTC",
            "wind_speed_unit": "ms",
        },
        timeout=120,
    )
    response.raise_for_status()
    return [hour for hour in read_weather(response.json()) if hour.time <= now]


#: the columns of a city's published weather (``city_document``) -> field on WeatherHour
_PUBLISHED_WEATHER: Final = {
    "temperature": "temperature_c",
    "humidity": "humidity_pct",
    "pressure": "pressure_hpa",
    "wind": "wind_ms",
    "boundaryLayer": "boundary_layer_m",
}


def published_weather(client: httpx.Client, base_url: str, city: City) -> list[WeatherHour]:
    """The weather in the city's file as last published; nothing, logged, when it cannot be read: a city
    without weather is still worth publishing."""
    url = f"{base_url.rstrip('/')}/{city_key(city.id)}"
    try:
        response = client.get(url, timeout=60)
        response.raise_for_status()
        doc = response.json()
        first, columns = datetime.fromisoformat(doc["firstHour"]), doc["city"]["weather"]
        return [
            # the published weather is the one at each hour's end
            WeatherHour(
                time=first + HOUR * (i + 1), **{f: columns[c][i] for c, f in _PUBLISHED_WEATHER.items()}
            )
            for i in range(doc["hours"])
        ]
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as error:
        log.warning("published weather does not read", extra={"url": url, "error": str(error)})
        return []


class RecentWeather:
    """Every city's recent weather in one run. Open-Meteo counts requests by the minute and refuses with 429
    (24 December 2026, 07:12 UTC: the whole run failed and no measurement was published). The run waits once;
    refused again, or failing in any other way, the service is not asked for the remaining cities, and each
    keeps the weather last published. The map names the hour its weather is of, so older weather says so."""

    def __init__(self, client: httpx.Client, now: datetime, kept_base: str | None) -> None:
        self._client = client
        self._now = now
        self._kept_base = kept_base
        self._waited = False
        self._failure: str | None = None

    def _ask(self, city: City) -> list[WeatherHour]:
        try:
            return fetch_recent_weather(self._client, city, self._now)
        except httpx.HTTPStatusError as error:
            if error.response.status_code != httpx.codes.TOO_MANY_REQUESTS or self._waited:
                raise
            self._waited = True
            wait = retry_wait(error.response)
            log.warning("Open-Meteo asked to wait", extra={"city": city.id, "wait": wait})
            time.sleep(wait)
            return fetch_recent_weather(self._client, city, self._now)

    def of(self, city: City) -> tuple[list[WeatherHour], str | None]:
        """The city's hours, and why they are not fresh when they are not."""
        if self._failure is None:
            try:
                return self._ask(city), None
            except httpx.HTTPError as error:
                self._failure = f"open-meteo: {error}"
                log.error("weather failed", extra={"city": city.id, "error": str(error)})
        kept = [] if self._kept_base is None else published_weather(self._client, self._kept_base, city)
        return kept, self._failure


#: "Minutely API request limit exceeded. Please try again in one minute."
WEATHER_RETRY_SECONDS: Final = 61.0


def retry_wait(response: httpx.Response) -> float:
    """The seconds the refusal names, when it names up to two minutes; else until the next minute's quota."""
    named = response.headers.get("Retry-After", "")
    return float(named) if named.isdigit() and 0 < int(named) <= 120 else WEATHER_RETRY_SECONDS


def fetch_recent_measurements(client: httpx.Client, city: City) -> tuple[list[Measurement], list[str]]:
    """EEA's up-to-date hours for the city and when each file was published; nothing, and nothing asked, for
    a town whose hours come from a second source alone (series.HOURLY_CITIES)."""
    measurements: list[Measurement] = []
    published: list[str] = []
    if city in HOURLY_CITIES:
        return measurements, published
    for url in eea.city_file_urls(
        client, city, aggregation=eea.Aggregation.HOUR, dataset=eea.Dataset.UP_TO_DATE
    ):
        response = client.get(url, timeout=300)
        response.raise_for_status()
        published.append(response.headers.get("last-modified", ""))
        measurements.extend(
            eea.read_file(response.content, eea.Aggregation.HOUR, eea.Dataset.UP_TO_DATE).measurements
        )
    return measurements, published


#: The sources beside EEA (tasks/todo.md, „Zrak, korak B”): each fills what EEA's up-to-date flow lacks.
EXTRA_SOURCES = ("iszz", "openaq")
#: the word that switches every one of them off
NO_EXTRA_SOURCES = "none"


def extra_sources(value: str | None) -> frozenset[str]:
    """Which second sources a run uses, from the repository variable ``AIR_EXTRA_SOURCES``: a list separated
    by commas; nothing set means all of them (an unset variable reads as empty in a workflow), "none" means
    none. An unknown word stops the run, so a typo never passes silently as "off"."""
    words = [word.strip().lower() for word in (value or "").split(",") if word.strip()]
    if not words:
        return frozenset(EXTRA_SOURCES)
    if words == [NO_EXTRA_SOURCES]:
        return frozenset()
    unknown = [word for word in words if word not in EXTRA_SOURCES]
    if unknown:
        raise AirDataError(
            f"AIR_EXTRA_SOURCES names unknown sources: {', '.join(unknown)} "
            f"(known: {', '.join(EXTRA_SOURCES)}, or {NO_EXTRA_SOURCES})"
        )
    return frozenset(words)


def measured(measurements: Sequence[Measurement], hours: Sequence[datetime]) -> set[str]:
    """The pollutants with an hourly value inside the window."""
    inside = set(hours)
    return {m.pollutant for m in measurements if m.aggregation is eea.Aggregation.HOUR and m.start in inside}


#: EEA's newest hour of a pollutant counts as up to date for this long after it ended. The map greys a reading
#: after eight hours (web/src/data/air.ts, STALE_AFTER_HOURS); the second sources publish within about two.
FRESH_HOURS: Final = 3


def up_to_date(measurements: Sequence[Measurement], now: datetime) -> set[str]:
    """The pollutants whose newest hourly value ended within FRESH_HOURS of ``now``. A second source is asked
    for the rest: those the city lacks, and those its first source has not published for hours."""
    since = now.astimezone(UTC) - HOUR * FRESH_HOURS
    return {m.pollutant for m in measurements if m.aggregation is eea.Aggregation.HOUR and m.end >= since}


def origin(point: str) -> tuple[str, str | None]:
    """Where a sampling point's series comes from, and its station's name where the source gives one."""
    for source, station in (("iszz", iszz.station_of(point)), ("openaq", openaq.station_of(point))):
        if station is not None:
            return source, station
    return "eea", None


def fill_from_openaq(
    client: httpx.Client, city: City, measurements: Sequence[Measurement], now: datetime, key: str | None
) -> tuple[list[Measurement], str | None]:
    """What OpenAQ has for the city (openaq.py), and, when it could not be read, why. Without a key the city
    is skipped and that is said; like any second source it fails on its own."""
    try:
        return openaq.fill(client, city, have=up_to_date(measurements, now), now=now, key=key), None
    except openaq.NoKeyError as error:
        log.warning("second source skipped", extra={"source": "openaq", "city": city.id, "why": str(error)})
        return [], f"openaq: {error}"
    except (httpx.HTTPError, AirDataError) as error:
        log.error("second source failed", extra={"source": "openaq", "city": city.id, "error": str(error)})
        return [], f"openaq: {error}"


#: after this many towns in a row without an answer, the run stops asking iszz.azo.hr
UNANSWERED_LIMIT: Final = 2


class SecondSource:
    """iszz.azo.hr over one run: what it has for the pollutants EEA did not give a town, or has not published
    for hours (``up_to_date``). It fails on its own: nothing half-read is kept, and the run goes on with EEA's
    part. When the service is down, every town waits for it in turn: on 1 January 2027
    the waiting used up the job's fifteen minutes and for hours nothing was published, EEA's part included. So
    after UNANSWERED_LIMIT towns in a row whose request got no answer, the rest are not asked. An answer that
    is refused or does not read concerns its own town and is not counted."""

    def __init__(self, client: httpx.Client, now: datetime, *, pause: float = iszz.PAUSE_SECONDS) -> None:
        self._client = client
        self._now = now
        self._pause = pause
        self._unanswered = 0

    def of(self, city: City, measurements: Sequence[Measurement]) -> tuple[list[Measurement], str | None]:
        """What the service has for the town, and why there is nothing when it could not be read."""
        if self._unanswered >= UNANSWERED_LIMIT:
            log.warning(
                "second source skipped", extra={"source": "iszz", "city": city.id, "why": "no answer"}
            )
            return [], f"iszz: not asked, no answer for {UNANSWERED_LIMIT} towns in a row"
        have = up_to_date(measurements, self._now)
        try:
            found = iszz.fill(self._client, city, have=have, now=self._now, pause=self._pause)
        except (httpx.HTTPError, AirDataError) as error:
            self._unanswered = self._unanswered + 1 if isinstance(error, httpx.TransportError) else 0
            log.error("second source failed", extra={"source": "iszz", "city": city.id, "error": str(error)})
            return [], f"iszz: {error}"
        self._unanswered = 0
        return found, None


def _iso(moment: datetime) -> str:
    return moment.isoformat().replace("+00:00", "Z")


def _round(value: float | None, digits: int) -> float | None:
    return None if value is None else round(value, digits)


def city_document(read: CityRead, hours: Sequence[datetime]) -> dict[str, Any]:
    """One city over the window. A series without a value in the window is left out (a station that stopped);
    ``latestHour`` is the start of the newest hour with any value, or null when there is none."""
    series = []
    latest: datetime | None = None
    for s in group_series(m for m in read.measurements if m.aggregation is eea.Aggregation.HOUR):
        values = [_round(m.value, 1) if (m := s.values.get(t)) else None for t in hours]
        present = [t for t, v in zip(hours, values, strict=True) if v is not None]
        if not present:
            continue
        latest = max(present[-1], latest) if latest else present[-1]
        source, station = origin(s.sampling_point)
        series.append(
            {
                "samplingPoint": s.sampling_point,
                "pollutant": s.pollutant,
                # where the series comes from; the station's name where the source gives one
                "source": source,
                **({} if station is None else {"station": station}),
                "values": values,
            }
        )
    # an hourly value is the mean over [start, end): the weather at its end
    at = {w.time: w for w in read.weather}
    ends = [at.get(t + HOUR) for t in hours]
    return {
        "id": read.city.id,
        "name": read.city.name,
        "country": read.city.country,
        "point": [read.city.lon, read.city.lat],
        # false: hours only; the city has no validated winters, so no patterns file and no page
        "winters": read.city not in HOURLY_CITIES,
        "latestHour": None if latest is None else _iso(latest),
        "series": series,
        "weather": {
            "temperature": [_round(None if w is None else w.temperature_c, 1) for w in ends],
            "humidity": [_round(None if w is None else w.humidity_pct, 0) for w in ends],
            "pressure": [_round(None if w is None else w.pressure_hpa, 1) for w in ends],
            "wind": [_round(None if w is None else w.wind_ms, 1) for w in ends],
            "boundaryLayer": [_round(None if w is None else w.boundary_layer_m, 0) for w in ends],
        },
    }


def now_document(reads: Sequence[CityRead], now: datetime) -> dict[str, Any]:
    hours = window(now)
    cities = [city_document(read, hours) for read in reads]
    used = {series["source"] for city in cities for series in city["series"]}
    return {
        "version": VERSION,
        "generatedAt": now.isoformat(),
        "firstHour": _iso(hours[0]),
        "hours": len(hours),
        "unit": "µg/m³",
        "weatherModel": FORECAST_MODEL,
        "cities": cities,
        # a second source is named only when something of it is in the document
        "sources": [
            *SOURCES,
            *([iszz.SOURCE] if "iszz" in used else []),
            *([openaq.SOURCE] if "openaq" in used else []),
        ],
    }


def validate_now(doc: dict[str, Any]) -> None:
    """Every city once, those with winters then those with hours only, every column one value per hour of
    the window."""
    ids = [city.get("id") for city in doc.get("cities", [])]
    if ids != [city.id for city in NOW_CITIES]:
        raise AirDataError(f"air/now.json: cities {ids}, expected {[city.id for city in NOW_CITIES]}")
    hours = doc.get("hours")
    if hours != WINDOW_HOURS:
        raise AirDataError(f"air/now.json: {hours} hours, expected {WINDOW_HOURS}")
    for city in doc["cities"]:
        lengths = {len(s["values"]) for s in city["series"]} | {len(v) for v in city["weather"].values()}
        if lengths - {hours}:
            raise AirDataError(f"air/now.json: {city['id']} has columns of lengths {sorted(lengths)}")


Report = list[dict[str, Any]]


def collect_now(
    client: httpx.Client,
    now: datetime | None = None,
    extra: frozenset[str] | None = None,
    openaq_key: str | None = None,
    kept_base: str | None = None,
) -> tuple[dict[str, Any], Report]:
    """The document, and per city what to report: the newest hour, when EEA last published, and any second
    source or weather that could not be read. ``extra``: the second sources to use (all of them when not
    said). ``kept_base``: the public data URL, for the weather last published when there is none fresh."""
    now = now or datetime.now(UTC)
    extra = frozenset(EXTRA_SOURCES) if extra is None else extra
    reads = []
    recent = RecentWeather(client, now, kept_base)
    portal = SecondSource(client, now)
    for city in NOW_CITIES:
        measurements, published = fetch_recent_measurements(client, city)
        failed: tuple[str, ...] = ()
        if "iszz" in extra and city.id in iszz.STATIONS:
            found, why = portal.of(city, measurements)
            measurements = [*measurements, *found]
            failed = () if why is None else (why,)
        if "openaq" in extra and city.id in openaq.SENSORS:
            found, why = fill_from_openaq(client, city, measurements, now, openaq_key)
            measurements = [*measurements, *found]
            failed = failed if why is None else (*failed, why)
        weather, why = recent.of(city)
        failed = failed if why is None else (*failed, why)
        reads.append(CityRead(city, measurements, weather, published, failed))
    doc = now_document(reads, now)
    validate_now(doc)
    report = [
        {
            "id": city["id"],
            "latestHour": city["latestHour"],
            "series": len(city["series"]),
            "published": r.published,
            "failed": list(r.failed),
        }
        for city, r in zip(doc["cities"], reads, strict=True)
    ]
    log.info("collected air quality now", extra={"cities": report})
    return doc, report


def split_documents(doc: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """The same document as the files the map reads (tasks/todo.md, „Satna datoteka zraka”), by key, in the
    order they are published: one file per city with its week of hours, then the summary, which has every city
    and, for each series, only its newest value and the end of that value's hour. Each city's file carries its
    own window, so it can be read without the summary of the same run."""
    first = datetime.fromisoformat(doc["firstHour"])
    head = {"version": doc["version"], "generatedAt": doc["generatedAt"]}
    window_head = {**head, "firstHour": doc["firstHour"], "hours": doc["hours"], "unit": doc["unit"]}
    files: dict[str, dict[str, Any]] = {}
    summary = []
    for city in doc["cities"]:
        files[city_key(city["id"])] = {**window_head, "weatherModel": doc["weatherModel"], "city": city}
        series = []
        for s in city["series"]:
            newest = max((i for i, value in enumerate(s["values"]) if value is not None), default=None)
            series.append(
                {
                    **{k: v for k, v in s.items() if k != "values"},
                    # the mean over [start, end): the hour is named by its end, as the map says it
                    **(
                        {}
                        if newest is None
                        else {"value": s["values"][newest], "hourEnd": _iso(first + HOUR * (newest + 1))}
                    ),
                }
            )
        summary.append(
            {**{k: v for k, v in city.items() if k not in ("series", "weather")}, "series": series}
        )
    files[INDEX_KEY] = {**head, "unit": doc["unit"], "cities": summary, "sources": doc["sources"]}
    return files


def validate_split(doc: dict[str, Any], files: dict[str, dict[str, Any]]) -> None:
    """The summary lists the document's cities in its order, every city has its file, and each newest value in
    the summary is the last one in the city's file."""
    ids = [city["id"] for city in doc["cities"]]
    index = files.get(INDEX_KEY)
    if index is None or [city["id"] for city in index["cities"]] != ids:
        raise AirDataError(f"{INDEX_KEY}: not the cities of {NOW_KEY}")
    if list(files) != [*(city_key(i) for i in ids), INDEX_KEY]:
        raise AirDataError(f"{INDEX_KEY}: files {list(files)}, expected one per city and the summary last")
    first = datetime.fromisoformat(doc["firstHour"])
    for city in index["cities"]:
        whole = files[city_key(city["id"])]["city"]["series"]
        if len(whole) != len(city["series"]):
            counts = f"{len(city['series'])} series, its file {len(whole)}"
            raise AirDataError(f"{INDEX_KEY}: {city['id']} has {counts}")
        for brief, full in zip(city["series"], whole, strict=True):
            said = (brief.get("value"), brief.get("hourEnd"))
            measured = [(i, value) for i, value in enumerate(full["values"]) if value is not None]
            newest, value = measured[-1] if measured else (None, None)
            expected = (value, None if newest is None else _iso(first + HOUR * (newest + 1)))
            if said != expected:
                point = f"{city['id']} {brief['samplingPoint']}"
                raise AirDataError(f"{INDEX_KEY}: {point} says {said}, its file {expected}")


def publish_now(store: ObjectStore, doc: dict[str, Any]) -> None:
    """The cities' files first and the summary after them, so a summary never names an hour its cities' files
    lack."""
    validate_now(doc)
    files = split_documents(doc)
    validate_split(doc, files)
    for key, part in files.items():
        store.put_bytes(key, json.dumps(part, ensure_ascii=False, separators=(",", ":")).encode(), NOW_META)
    log.info("published air quality now", extra={"key": INDEX_KEY, "files": len(files)})
