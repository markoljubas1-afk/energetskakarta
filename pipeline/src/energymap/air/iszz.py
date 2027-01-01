"""Croatia's hourly air measurements from the national portal's own service (tasks/todo.md, „Zrak, korak B”).

``iszz.azo.hr/iskzl`` ("Kvaliteta zraka u Republici Hrvatskoj") offers its measurements for automatic
download through a RESTful service ("Podaci se mogu automatski preuzimati iz aplikacije korištenjem RESTful
servisa", its "Servisi" page; guide ``doc/servis_uputa.pdf``, read on 21 December 2026). The owner decided the
same day to use it as a second source of the hourly files, named next to every series it gives.

It fills gaps and replaces nothing: EEA's up-to-date flow stays the first source, and a city is asked here
only for the pollutants that flow does not carry for it. One station per city, so a city's chart stays
readable.

What was checked against EEA's own files (ZAGREB-1 and ZAGREB-3, NO2 and PM10, 21 December 2026):
- the values are the same ones, to the decimal;
- a value's ``vrijeme`` is the **end** of the hour it is the mean of (equal values one hour apart).

The portal says its real-time data "nisu službeni podaci ispitnih laboratorija": nothing from here is
verified.
"""

from __future__ import annotations

import logging
import time
from collections.abc import Set as AbstractSet
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Final

import httpx
from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictInt, ValidationError

from energymap.air.eea import Aggregation, AirDataError, Measurement
from energymap.air.series import City

log = logging.getLogger(__name__)

SERVICE_URL: Final = "https://iszz.azo.hr/iskzl/rs/podatak/export/json"
SOURCE: Final = {
    "name": "Kvaliteta zraka u Republici Hrvatskoj (iszz.azo.hr), real-time data, not verified",
    "url": "https://iszz.azo.hr/iskzl/",
}
#: the service's identifiers of the pollutants the map shows (the guide's list)
POLLUTANTS: Final[dict[str, int]] = {"no2": 1, "pm10": 5, "pm25": 28}
#: "tipPodatka" as the service's own form sends it for measured values
DATA_TYPE: Final = 0
UNIT: Final = "µg/m3"
#: as long as the window of the hourly files (air/now.py)
WINDOW: Final = timedelta(days=7)
HOUR: Final = timedelta(hours=1)
#: between two requests: the service is a public one, asked once an hour, never in a burst
#: the wait before every request. One second between a city's pollutants passed, but the next city's first
#: request, 0.4-0.7 s after the last, was refused with 429 (the run of 22 December 2026, 06:12 UTC)
PAUSE_SECONDS: Final = 2.0
#: the wait before the one second try after a 429, when the answer names none (or one longer than MAX_RETRY)
RETRY_SECONDS: Final = 15.0
MAX_RETRY_SECONDS: Final = 60.0
TOO_MANY: Final = 429
#: what marks a sampling point as this source's, so it is never read as one of EEA's
PREFIX: Final = "iszz:"


@dataclass(frozen=True, slots=True)
class IszzStation:
    #: "postaja" in the service
    id: int
    name: str
    #: what the station answers for, in the order asked; asking for the rest would be a request an hour for
    #: nothing
    pollutants: tuple[str, ...] = ("no2", "pm10", "pm25")


#: One station per city, from the list the portal's own form gives (rs/podatak/frm/gg, 93 stations on
#: 22 December 2026). Where EEA's flow carries a station of the city, it is that one: ZAGREB-3 (EEA's PM10
#: for Zagreb) and KOPRIVNICA-2 (EEA's PM2.5 for Koprivnica: 158 of 158 common hours equal, an hour apart).
#: Elsewhere it is the station that answers for all three pollutants: OSIJEK-2 (OSIJEK-1 has no PM2.5) and
#: SPLIT-3 (Split-1 answers with nothing, SPLIT-2 has no NO2). Each was asked on 22 December 2026 and gave
#: hours up to two before.
STATIONS: Final[dict[str, IszzStation]] = {
    "zagreb": IszzStation(157, "ZAGREB-3"),
    "slavonski-brod": IszzStation(165, "SLAVONSKI BROD-1"),
    "split": IszzStation(305, "SPLIT-3"),
    "rijeka": IszzStation(159, "RIJEKA-2"),
    "osijek": IszzStation(299, "OSIJEK-2"),
    "kutina": IszzStation(161, "KUTINA-1"),
    "koprivnica": IszzStation(295, "KOPRIVNICA-2", ("pm10", "pm25")),
    # towns with hours only (series.HOURLY_CITIES), asked on 22 December 2026. Zadar's two stations stand in
    # its port and both answer for all three: the first is taken, and its name says where it stands. The
    # other four answer for NO2 alone ("- lokalna" stations of Velika Gorica and Pula answer with nothing).
    "zadar": IszzStation(323, "Luka Zadar 1"),
    "velika-gorica": IszzStation(310, "VELIKA GORICA", ("no2",)),
    "pula": IszzStation(286, "PULA FIŽELA", ("no2",)),
    "karlovac": IszzStation(278, "KARLOVAC-1", ("no2",)),
    "varazdin": IszzStation(277, "VARAŽDIN-1", ("no2",)),
}


class _Row(BaseModel):
    """One measured value, as the service writes it."""

    model_config = ConfigDict(extra="ignore", strict=True)

    value: StrictFloat | StrictInt = Field(alias="vrijednost")
    unit: str = Field(alias="mjernaJedinica")
    #: milliseconds since the epoch
    time_ms: StrictInt = Field(alias="vrijeme")


def sampling_point(station: IszzStation) -> str:
    return f"{PREFIX}{station.name}"


def station_of(point: str) -> str | None:
    """The station's name for one of this source's sampling points; None for anybody else's."""
    return point[len(PREFIX) :] if point.startswith(PREFIX) else None


def read_rows(payload: object, station: IszzStation, pollutant: str) -> list[Measurement]:
    """The service's answer as hourly measurements. An answer that is not what the guide documents (another
    unit, a time that is not on the hour, a value that is not a number) is refused whole: nothing of it is
    published."""
    if not isinstance(payload, list):
        raise AirDataError(f"iszz {station.name} {pollutant}: the answer is not a list")
    measurements: list[Measurement] = []
    for index, raw in enumerate(payload):
        try:
            row = _Row.model_validate(raw)
        except ValidationError as error:
            raise AirDataError(
                f"iszz {station.name} {pollutant}: row {index} is not a measurement"
            ) from error
        if row.unit != UNIT:
            raise AirDataError(f"iszz {station.name} {pollutant}: unit {row.unit!r}, expected {UNIT!r}")
        if row.time_ms % 3_600_000 != 0:
            raise AirDataError(f"iszz {station.name} {pollutant}: time {row.time_ms} is not on the hour")
        end = datetime.fromtimestamp(row.time_ms / 1000, UTC)
        measurements.append(
            Measurement(
                sampling_point=sampling_point(station),
                pollutant=pollutant,
                aggregation=Aggregation.HOUR,
                start=end - HOUR,
                end=end,
                value=float(row.value),
                verified=False,
            )
        )
    return measurements


def date_range(now: datetime) -> tuple[date, date]:
    """The first and the last day to ask for, so that the whole window is covered."""
    return (now - WINDOW).date(), now.date()


def retry_wait(response: httpx.Response) -> float:
    """How long to wait before the second try: the seconds the answer names, when it names a sane number."""
    named = response.headers.get("Retry-After", "")
    return float(named) if named.isdigit() and 0 < int(named) <= MAX_RETRY_SECONDS else RETRY_SECONDS


#: the service answers within seconds or not at all; on 1 January 2027 it took no connections, and each town
#: waited four minutes for it (now.py, SecondSource)
TIMEOUT: Final = httpx.Timeout(60, connect=10)


def fetch(client: httpx.Client, station: IszzStation, pollutant: str, now: datetime) -> list[Measurement]:
    first, last = date_range(now)
    params: dict[str, str | int] = {
        "postaja": station.id,
        "polutant": POLLUTANTS[pollutant],
        "tipPodatka": DATA_TYPE,
        # the service's own date form
        "vrijemeOd": first.strftime("%d.%m.%Y"),
        "vrijemeDo": last.strftime("%d.%m.%Y"),
    }
    response = client.get(SERVICE_URL, params=params, timeout=TIMEOUT)
    if response.status_code == TOO_MANY:
        # asked too soon: once more after the wait, and a second refusal is the caller's failure
        wait = retry_wait(response)
        log.warning(
            "iszz asked to wait", extra={"station": station.name, "pollutant": pollutant, "wait": wait}
        )
        time.sleep(wait)
        response = client.get(SERVICE_URL, params=params, timeout=TIMEOUT)
    response.raise_for_status()
    try:
        payload = response.json()
    except ValueError as error:
        raise AirDataError(f"iszz {station.name} {pollutant}: the answer is not JSON") from error
    return read_rows(payload, station, pollutant)


def fill(
    client: httpx.Client,
    city: City,
    *,
    have: AbstractSet[str],
    now: datetime,
    pause: float = PAUSE_SECONDS,
) -> list[Measurement]:
    """The city's hourly measurements of the pollutants it does not already ``have``, from its station here;
    nothing for a city without one. One request per pollutant, one after another, each after ``pause``: the
    first of a city too, because the last of the city before it has only just been sent."""
    station = STATIONS.get(city.id)
    if station is None:
        return []
    measurements: list[Measurement] = []
    for pollutant in (p for p in station.pollutants if p not in have):
        if pause > 0:
            time.sleep(pause)
        found = fetch(client, station, pollutant, now)
        log.info(
            "read iszz",
            extra={"city": city.id, "station": station.name, "pollutant": pollutant, "hours": len(found)},
        )
        measurements.extend(found)
    return measurements
