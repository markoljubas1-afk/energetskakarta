"""Five-year projections of installed capacity and yearly production, in three scenarios (plan 2026-12-03).

A scenario model, not a forecast: it says how far each technology would get if it kept building at the
pace it has measurably kept, and how far if the dated projects on the map were built too. Every input is
named in the document so the page can show it under "Assumptions".

Inputs, and why these (measured before any code, tasks/todo.md "Promjena plana 2026-12-03"):

- **Capacity and production from Eurostat** (``nrg_inf_epcrw`` net maximum capacity, MW, at the end of the
  year; ``nrg_bal_peh`` gross production, GWh). Both come from the same statistics and both count rooftop
  plants, so their ratio is a real capacity factor (solar 0.10-0.18 in all eight countries 2022-2024).
  ENTSO-E's A68/A75 do not cover the same plants (solar 0.05 in Slovenia, 0.5 in Italy) and are not used.
- **Dated projects from the published map** (GEM, OpenStreetMap, EMODnet): plants under construction or
  planned whose commissioning year is known. Projects without a year are not placed anywhere: where they
  would go is a guess, not a measurement.
- **Batteries**: Eurostat has no battery capacity and the map has no planned batteries. Their start is
  ENTSO-E's installed battery capacity (A68 for year Y is the capacity on 1 January, so it stands for the end
  of Y-1), only where a country reports one, plus the hand-kept ``overrides/projects.yaml``. No production.

The model, per country and technology (``ASSUMPTIONS`` holds the numbers):

- start: the latest year with a capacity. Eurostat writes a missing figure as an unflagged 0 sometimes
  (Croatia's hydro in 2024, with 6,727 GWh produced); a zero capacity beside a production is read as missing.
- trend: the average net addition per year over the last ``TREND_YEARS`` years, never below zero (a plant
  closed, or a figure revised down, is not a pace of building).
- conservative = start + half the trend per year; base = start + the trend per year; ambitious = base +
  every dated project by its year (under construction in full, planned at 75 %). A project whose year has
  passed, or comes before the horizon, is late: it is counted from the horizon's first year.
- production = capacity factor x the year's average capacity (the mean of its start and end) x 8,760 h. The
  factor is the mean of the last ``FACTOR_YEARS`` measured years. Hydro depends on the rain (Croatia
  0.28-0.42): its production is an average year, and the page says so.
- hydro is without pumped storage (``RA100`` less ``RA130``): pumping stores electricity, it does not make it.

Licence: Eurostat CC BY 4.0; GEM CC BY 4.0; OpenStreetMap ODbL; EMODnet open; ENTSO-E terms of use. The
document lists the sources it used.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Iterable, Mapping
from datetime import datetime
from pathlib import Path
from typing import Any, Literal

import httpx
import yaml
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, ValidationError, model_validator
from pydantic.alias_generators import to_camel

from energymap.config import COUNTRIES
from energymap.eurostat.renewables import EurostatSourceError, _error_text, _updated, _year, cells
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

VERSION = 1
KEY = "projections/5y.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")

API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
BROWSER = "https://ec.europa.eu/eurostat/databrowser/view"
CAPACITY = "nrg_inf_epcrw"
GENERATION = "nrg_bal_peh"
CAPACITY_FIXED = {"freq": "A", "plant_tec": "CAP_NET_ELC", "unit": "MW"}
GENERATION_FIXED = {"freq": "A", "nrg_bal": "GEP", "unit": "GWH"}
#: Eurostat's codes: hydro (with pumped storage), pure pumped storage, wind, solar photovoltaic
HYDRO, PUMPED, WIND, SOLAR = "RA100", "RA130", "RA300", "RA420"
SIECS = (HYDRO, PUMPED, WIND, SOLAR)
#: enough years for a three-year trend and a three-year factor, with a year to spare
SINCE = 2018
GEOS: tuple[str, ...] = tuple(country.code for country in COUNTRIES)

Technology = Literal["solar", "wind", "hydro", "battery"]
MEASURED: tuple[Technology, ...] = ("solar", "wind", "hydro")
TECHNOLOGIES: tuple[Technology, ...] = (*MEASURED, "battery")
#: the published plants' technology for each of ours (pumped storage is not hydro here)
PLANT_TECHNOLOGY: dict[str, Technology] = {"solar": "solar", "wind": "wind", "hydro": "hydro"}

#: the last year the projection reaches: five years after the year it is made in
HORIZON_YEARS = 5
TREND_YEARS = 3
FACTOR_YEARS = 3
HOURS = 8760.0
#: the share of the trend each scenario adds per year, and the share of dated projects it adds
SCENARIOS: dict[str, tuple[float, float, float]] = {
    # name: (trend, under construction, planned)
    "conservative": (0.5, 0.0, 0.0),
    "base": (1.0, 0.0, 0.0),
    "ambitious": (1.0, 1.0, 0.75),
}
#: a measured factor outside these is a reporting mismatch, not a plant's year: left out of the mean
FACTOR_BOUNDS: dict[Technology, tuple[float, float]] = {
    "solar": (0.05, 0.30),
    "wind": (0.10, 0.50),
    "hydro": (0.05, 0.80),
    "battery": (0.0, 0.0),
}
#: a start older than this many years before the newest Eurostat year is not a start
MAX_START_LAG = 2

_CONFIG = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True, frozen=True)


class ProjectionsDataError(ValueError):
    """The inputs or the document are not publishable."""


# ---------------------------------------------------------------- the document


class Source(BaseModel):
    model_config = _CONFIG

    name: str
    dataset: str
    url: str
    license: str
    #: the source's own last update, when it says
    updated: str | None


class Assumptions(BaseModel):
    model_config = _CONFIG

    trend_years: int
    factor_years: int
    #: scenario → share of the trend, of projects under construction, of planned projects
    scenarios: dict[str, tuple[float, float, float]]


class Measured(BaseModel):
    """One measured year: capacity at the end of it, and what it produced."""

    model_config = _CONFIG

    year: int
    mw: float = Field(ge=0)
    gwh: float | None = Field(default=None, ge=0)


class Projects(BaseModel):
    """The dated projects the ambitious scenario adds, in MW."""

    model_config = _CONFIG

    construction_mw: float = Field(ge=0)
    planned_mw: float = Field(ge=0)
    #: of both, what was due before the first projected year and is moved to it
    late_mw: float = Field(ge=0)
    count: int = Field(ge=0)


class Scenarios(BaseModel):
    model_config = _CONFIG

    conservative: float = Field(ge=0)
    base: float = Field(ge=0)
    ambitious: float = Field(ge=0)

    @model_validator(mode="after")
    def _ordered(self) -> Scenarios:
        if not self.conservative <= self.base + 1e-6 <= self.ambitious + 2e-6:
            raise ValueError(f"scenarios out of order: {self}")
        return self


class Projected(BaseModel):
    model_config = _CONFIG

    year: int
    mw: Scenarios
    gwh: Scenarios | None


class Series(BaseModel):
    model_config = _CONFIG

    technology: Technology
    #: which source gave the start and the measured years
    source: Literal["eurostat", "entsoe"]
    measured: list[Measured] = Field(min_length=1)
    start_year: int
    trend_mw: float = Field(ge=0)
    #: the capacity factor production is projected with, and the years it is the mean of
    factor: float | None = Field(default=None, gt=0, lt=1)
    factor_years: list[int]
    projects: Projects
    years: list[Projected] = Field(min_length=1)

    @model_validator(mode="after")
    def _consistent(self) -> Series:
        if [each.year for each in self.measured] != sorted({each.year for each in self.measured}):
            raise ValueError(f"{self.technology}: measured years must ascend")
        if self.measured[-1].year != self.start_year:
            raise ValueError(f"{self.technology}: the start is not the last measured year")
        expected = list(range(self.start_year + 1, self.start_year + 1 + len(self.years)))
        if [each.year for each in self.years] != expected:
            raise ValueError(f"{self.technology}: projected years must follow the start without a gap")
        if (self.factor is None) != any(each.gwh is None for each in self.years):
            raise ValueError(f"{self.technology}: production needs a factor, and a factor gives production")
        return self


class ProjectionsContent(BaseModel):
    """Projections with every country's series checked, whatever the countries: how the published one is read.

    The bucket keeps the document of the scope it was made in (Faza AX: eight countries when the scope grew to
    ten), and a new one is still compared with it.
    """

    model_config = _CONFIG

    version: Literal[1]
    generated_at: str
    #: the five years the page shows: the year after the one the model is made in, and four more
    horizon: tuple[int, int]
    assumptions: Assumptions
    sources: list[Source]
    #: the published build whose projects were counted
    build_id: str
    countries: dict[str, list[Series]]

    @model_validator(mode="after")
    def _series(self) -> ProjectionsContent:
        first, last = self.horizon
        if last - first != HORIZON_YEARS - 1:
            raise ValueError(f"the horizon must be {HORIZON_YEARS} years")
        for geo, series in self.countries.items():
            if not {each.technology for each in series} >= set(MEASURED):
                raise ValueError(f"{geo} lacks one of {', '.join(MEASURED)}")
            for each in series:
                if each.years[-1].year != last:
                    raise ValueError(f"{geo} {each.technology}: the projection must end in {last}")
        return self


class Projections(ProjectionsContent):
    """A document to publish: exactly the map's countries."""

    @model_validator(mode="after")
    def _complete(self) -> Projections:
        if set(self.countries) != set(GEOS):
            raise ValueError(f"countries must be exactly {', '.join(GEOS)}")
        return self


# ---------------------------------------------------------------- hand-kept projects


class KeptProject(BaseModel):
    """A project the map's sources do not have (batteries, chiefly), entered from a public page."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str = Field(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")
    name: str = Field(min_length=2)
    country: str
    technology: Technology
    mw: float = Field(gt=0, le=10_000)
    year: int = Field(ge=2020, le=2040)
    status: Literal["construction", "planned"]
    sources: tuple[HttpUrl, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def _in_scope(self) -> KeptProject:
        if self.country not in GEOS:
            raise ValueError(f"{self.id}: country {self.country} is not on the map")
        return self


class KeptProjects(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: int = Field(ge=1, le=1)
    reviewed: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    projects: tuple[KeptProject, ...]


def load_kept(path: Path) -> KeptProjects:
    try:
        parsed = KeptProjects.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
    except (OSError, yaml.YAMLError, ValidationError) as exc:
        raise ProjectionsDataError(f"{path}: {exc}") from exc
    ids = [each.id for each in parsed.projects]
    duplicates = sorted({each for each in ids if ids.count(each) > 1})
    if duplicates:
        raise ProjectionsDataError(f"{path}: duplicate ids {duplicates}")
    return parsed


# ---------------------------------------------------------------- inputs


class Dated(BaseModel):
    """A dated project, whichever list it came from."""

    model_config = ConfigDict(frozen=True)

    country: str
    technology: Technology
    mw: float
    year: int
    status: Literal["construction", "planned"]
    #: the licences of the record it came from
    licenses: tuple[str, ...]


def dated_plants(features: Iterable[Mapping[str, Any]], last_year: int) -> list[Dated]:
    """Published plants under construction or planned, with a known year up to the end of the horizon."""
    found: list[Dated] = []
    for feature in features:
        props = feature.get("properties")
        if not isinstance(props, Mapping):
            raise ProjectionsDataError(f"plant {feature.get('id')!r} has no properties")
        technology = PLANT_TECHNOLOGY.get(str(props.get("technology")))
        status, year, mw = props.get("status"), props.get("commissioningYear"), props.get("capacityMw")
        if (
            technology is None
            or status not in ("construction", "planned")
            or props.get("country") not in GEOS
            or not isinstance(year, int)
            or year > last_year
            or not isinstance(mw, int | float)
            or mw <= 0
        ):
            continue
        provenance = props.get("provenance")
        licenses = tuple(
            sorted(
                {
                    str(each["license"])
                    for each in (provenance if isinstance(provenance, list) else [])
                    if isinstance(each, Mapping) and each.get("license")
                }
            )
        )
        if not licenses:
            raise ProjectionsDataError(f"plant {props.get('id')!r} has no licence in its provenance")
        found.append(
            Dated(
                country=str(props["country"]),
                technology=technology,
                mw=float(mw),
                year=year,
                status=status,
                licenses=licenses,
            )
        )
    return found


def kept_dated(kept: KeptProjects, last_year: int) -> list[Dated]:
    return [
        Dated(
            country=each.country,
            technology=each.technology,
            mw=each.mw,
            year=each.year,
            status=each.status,
            licenses=("manual-sourced",),
        )
        for each in kept.projects
        if each.year <= last_year
    ]


def batteries(capacity: Mapping[str, Any]) -> dict[str, Measured]:
    """Each country's battery capacity as ENTSO-E reports it (energy/capacity.json), at the end of a year.

    A68 for year Y is the capacity on 1 January of Y, so it is the end of Y-1. Countries that report no
    battery are left out: no figure is not zero."""
    countries = capacity.get("countries")
    if not isinstance(countries, Mapping):
        raise ProjectionsDataError("energy/capacity.json has no countries")
    found: dict[str, Measured] = {}
    for geo in GEOS:
        rows = countries.get(geo)
        if not isinstance(rows, list):
            continue
        reported = [
            row
            for row in rows
            if isinstance(row, Mapping)
            and isinstance(row.get("mw"), Mapping)
            and isinstance(row["mw"].get("battery"), int | float)
            and isinstance(row.get("year"), int)
        ]
        if reported:
            latest = max(reported, key=lambda row: int(row["year"]))
            found[geo] = Measured(year=int(latest["year"]) - 1, mw=float(latest["mw"]["battery"]))
    return found


def _query(fixed: Mapping[str, str]) -> tuple[tuple[str, str], ...]:
    return (
        ("format", "JSON"),
        ("lang", "EN"),
        ("sinceTimePeriod", str(SINCE)),
        *fixed.items(),
        *(("siec", code) for code in SIECS),
        *(("geo", code) for code in GEOS),
    )


def fetch_eurostat(client: httpx.Client, dataset: str, fixed: Mapping[str, str]) -> dict[str, Any]:
    response = client.get(
        f"{API}/{dataset}", params=_query(fixed), headers={"Accept": "application/json"}, timeout=60
    )
    try:
        body: object = response.json()
    except json.JSONDecodeError:
        body = None
    if response.status_code != 200:
        raise EurostatSourceError(
            f"{dataset}: HTTP {response.status_code}: {_error_text(body) or 'no details'}"
        )
    if not isinstance(body, dict):
        raise EurostatSourceError(f"{dataset}: the answer is not a JSON object")
    return body


Table = dict[tuple[str, str], dict[int, float]]


def table(answer: Mapping[str, Any], fixed: Mapping[str, str], dataset: str) -> Table:
    """(country, siec) → year → value, of the cells the request asked for."""
    values: Table = {}
    for cell in cells(answer):
        for name, code in fixed.items():
            if cell.codes.get(name) != code:
                raise EurostatSourceError(f"{dataset}: unexpected {name}={cell.codes.get(name)!r}")
        geo, siec = cell.codes.get("geo", ""), cell.codes.get("siec", "")
        if geo in GEOS and siec in SIECS and cell.value is not None:
            values.setdefault((geo, siec), {})[_year(cell.codes.get("time", ""))] = cell.value
    return values


def measured_years(capacity: Table, generation: Table, geo: str, technology: Technology) -> list[Measured]:
    """A technology's measured years. Hydro is less pumped storage; a zero capacity beside a production is
    Eurostat's missing figure and the year is left out.

    Pumped storage is taken out of both capacity and production, or of neither: a country that reports no
    pure pumped-storage capacity (Croatia, Austria: theirs is in "mixed" plants) still reports the pumped
    plants' production, and taking out only that would lower its hydro factor."""
    code = {"solar": SOLAR, "wind": WIND, "hydro": HYDRO}[technology]
    mw, gwh = capacity.get((geo, code), {}), generation.get((geo, code), {})
    pumped_mw, pumped_gwh = capacity.get((geo, PUMPED), {}), generation.get((geo, PUMPED), {})
    found: list[Measured] = []
    for year in sorted(mw):
        made = gwh.get(year)
        power = mw[year]
        if technology == "hydro" and pumped_mw.get(year, 0.0) > 0:
            power -= pumped_mw[year]
            if made is not None:
                made = max(0.0, made - pumped_gwh.get(year, 0.0))
        if power <= 0 and made is not None and made > 0:
            continue
        found.append(
            Measured(year=year, mw=max(0.0, round(power, 1)), gwh=None if made is None else round(made, 1))
        )
    return found


# ---------------------------------------------------------------- the model


def trend(measured: list[Measured]) -> float:
    """Average net addition per year over the last TREND_YEARS years (or as many as there are), at least 0."""
    by_year = {each.year: each.mw for each in measured}
    start = measured[-1].year
    earlier = [year for year in by_year if start - TREND_YEARS <= year < start]
    if not earlier:
        return 0.0
    first = min(earlier)
    return max(0.0, (by_year[start] - by_year[first]) / (start - first))


def factor(measured: list[Measured], technology: Technology) -> tuple[float | None, list[int]]:
    """The mean capacity factor of the last FACTOR_YEARS years that have a production and the year before."""
    low, high = FACTOR_BOUNDS[technology]
    by_year = {each.year: each for each in measured}
    found: list[tuple[int, float]] = []
    for each in reversed(measured):
        before = by_year.get(each.year - 1)
        if each.gwh is None or before is None:
            continue
        average = (each.mw + before.mw) / 2
        if average <= 0:
            continue
        value = each.gwh * 1000 / (average * HOURS)
        if low <= value <= high:
            found.append((each.year, value))
        else:
            log.warning("capacity factor out of bounds", extra={"technology": technology, "year": each.year})
        if len(found) == FACTOR_YEARS:
            break
    if not found:
        return None, []
    return round(sum(value for _, value in found) / len(found), 4), sorted(year for year, _ in found)


def project(
    technology: Technology,
    source: Literal["eurostat", "entsoe"],
    measured: list[Measured],
    dated: list[Dated],
    horizon: tuple[int, int],
) -> Series:
    """One series. A project still not built when the model is made (its year is before the horizon's first)
    is late: it is counted from the horizon's first year, never in a year that is already over."""
    start = measured[-1]
    pace = trend(measured) if technology != "battery" else 0.0
    rate, years_used = factor(measured, technology) if technology != "battery" else (None, [])
    first, last_year = start.year + 1, horizon[1]
    due = [(max(each.year, horizon[0]), each) for each in dated]
    mw_by_scenario: dict[str, list[float]] = {}
    for name, (share, building, planned) in SCENARIOS.items():
        values = []
        for year in range(first, last_year + 1):
            added = sum(
                each.mw * (building if each.status == "construction" else planned)
                for when, each in due
                if when <= year
            )
            values.append(start.mw + share * pace * (year - start.year) + added)
        mw_by_scenario[name] = values
    years: list[Projected] = []
    for index, year in enumerate(range(first, last_year + 1)):
        mw = {name: round(values[index], 1) for name, values in mw_by_scenario.items()}
        gwh = None
        if rate is not None:
            gwh = {
                name: round(
                    rate * HOURS / 1000 * ((values[index - 1] if index else start.mw) + values[index]) / 2, 1
                )
                for name, values in mw_by_scenario.items()
            }
        years.append(Projected(year=year, mw=Scenarios(**mw), gwh=None if gwh is None else Scenarios(**gwh)))
    return Series(
        technology=technology,
        source=source,
        measured=measured,
        start_year=start.year,
        trend_mw=round(pace, 1),
        factor=rate,
        factor_years=years_used,
        projects=Projects(
            construction_mw=round(sum(each.mw for each in dated if each.status == "construction"), 1),
            planned_mw=round(sum(each.mw for each in dated if each.status == "planned"), 1),
            late_mw=round(sum(each.mw for each in dated if each.year < horizon[0]), 1),
            count=len(dated),
        ),
        years=years,
    )


def projections_document(
    capacity_answer: Mapping[str, Any],
    generation_answer: Mapping[str, Any],
    entsoe_capacity: Mapping[str, Any],
    plants: Iterable[Mapping[str, Any]],
    kept: KeptProjects,
    build_id: str,
    now: datetime,
) -> Projections:
    horizon = (now.year + 1, now.year + HORIZON_YEARS)
    capacity = table(capacity_answer, CAPACITY_FIXED, CAPACITY)
    generation = table(generation_answer, GENERATION_FIXED, GENERATION)
    newest = max((year for values in capacity.values() for year in values), default=None)
    if newest is None:
        raise ProjectionsDataError(f"{CAPACITY} has no capacity for any country")
    from_map = dated_plants(plants, horizon[1])
    dated = from_map + kept_dated(kept, horizon[1])
    map_licenses = sorted({license for each in from_map for license in each.licenses})
    stored = batteries(entsoe_capacity)
    countries: dict[str, list[Series]] = {}
    for geo in GEOS:
        series: list[Series] = []
        for technology in MEASURED:
            measured = measured_years(capacity, generation, geo, technology)
            if not measured or measured[-1].year < newest - MAX_START_LAG:
                raise ProjectionsDataError(f"{geo} {technology}: no capacity since {newest - MAX_START_LAG}")
            own = [each for each in dated if each.country == geo and each.technology == technology]
            series.append(project(technology, "eurostat", measured, own, horizon))
        own_batteries = [each for each in dated if each.country == geo and each.technology == "battery"]
        if geo in stored:
            series.append(project("battery", "entsoe", [stored[geo]], own_batteries, horizon))
        elif own_batteries:
            # without a reported start the series would claim a zero nobody measured
            log.warning("battery projects without a reported capacity", extra={"country": geo})
        countries[geo] = series
    try:
        return Projections(
            version=VERSION,
            generated_at=now.isoformat(),
            horizon=horizon,
            assumptions=Assumptions(trend_years=TREND_YEARS, factor_years=FACTOR_YEARS, scenarios=SCENARIOS),
            sources=[
                Source(
                    name="Eurostat",
                    dataset=CAPACITY,
                    url=f"{BROWSER}/{CAPACITY}/default/table",
                    license="CC-BY-4.0",
                    updated=_updated(dict(capacity_answer)),
                ),
                Source(
                    name="Eurostat",
                    dataset=GENERATION,
                    url=f"{BROWSER}/{GENERATION}/default/table",
                    license="CC-BY-4.0",
                    updated=_updated(dict(generation_answer)),
                ),
                Source(
                    name="ENTSO-E Transparency Platform",
                    dataset="A68",
                    url="https://transparency.entsoe.eu/",
                    license="ENTSO-E Transparency Platform terms of use",
                    updated=str(entsoe_capacity.get("retrievedAt"))
                    if entsoe_capacity.get("retrievedAt")
                    else None,
                ),
                Source(
                    name="Global Energy Monitor, OpenStreetMap, EMODnet (the map's plants)",
                    dataset=build_id,
                    url="https://globalenergymonitor.org/",
                    # the licences of the projects counted, as their records carry them (GEM can be CC BY-NC)
                    license=", ".join(map_licenses) or "none counted",
                    updated=None,
                ),
                Source(
                    name="overrides/projects.yaml",
                    dataset=kept.reviewed,
                    url="https://github.com/markoljubas1-afk/energetskakarta/blob/main/overrides/projects.yaml",
                    license="manual-sourced",
                    updated=kept.reviewed,
                ),
            ],
            build_id=build_id,
            countries=countries,
        )
    except ValidationError as exc:
        raise ProjectionsDataError(str(exc)) from exc


# ---------------------------------------------------------------- reading back and publishing


def parse(raw: Any) -> Projections:
    try:
        return Projections.model_validate(raw)
    except ValidationError as exc:
        raise ProjectionsDataError(f"not a projections document: {exc}") from exc


def dump(document: Projections) -> dict[str, Any]:
    return document.model_dump(mode="json", by_alias=True)


def losses(published: ProjectionsContent, document: Projections) -> list[str]:
    """Every published country and technology the new document lost; a country outside the map is not lost."""
    found: list[str] = []
    for geo, series in published.countries.items():
        if geo not in GEOS:
            continue
        kept = {each.technology for each in document.countries.get(geo, [])}
        found.extend(f"{geo} {each.technology}" for each in series if each.technology not in kept)
    return found


def publish_projections(store: ObjectStore, document: Projections, *, allow_drop: bool = False) -> None:
    """Replace the published document, unless it lost a series (refused unless ``allow_drop``) or its
    horizon went back."""
    raw = store.get_bytes(KEY)
    if raw is not None:
        try:
            published = ProjectionsContent.model_validate(json.loads(raw))
        except ValueError as exc:  # JSONDecodeError and pydantic's ValidationError are ValueErrors
            raise ProjectionsDataError(f"the published {KEY} is unreadable ({exc})") from exc
        if document.horizon < published.horizon:
            raise ProjectionsDataError(
                f"horizon {document.horizon} is older than the published {published.horizon}"
            )
        lost = losses(published, document)
        if lost and not allow_drop:
            raise ProjectionsDataError(f"series lost: {', '.join(lost)}; use --allow-drop if that is right")
    store.put_bytes(KEY, json.dumps(dump(document), ensure_ascii=False, separators=(",", ":")).encode(), META)
    log.info("published projections", extra={"horizon": document.horizon, "build": document.build_id})


def summary(document: Projections) -> dict[str, Any]:
    """Per country and technology: start, trend and the last year's three capacities, for the job log."""
    return {
        geo: {
            each.technology: {
                "start": [each.start_year, each.measured[-1].mw],
                "trend": each.trend_mw,
                "factor": each.factor,
                document.horizon[1]: each.years[-1].mw.model_dump(),
            }
            for each in series
        }
        for geo, series in document.countries.items()
    }
