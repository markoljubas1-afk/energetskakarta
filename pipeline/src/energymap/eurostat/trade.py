"""Imports and exports of electricity, natural gas and oil, by country and partner (Eurostat).

Eurostat publishes each country's energy trade by partner country: electricity (``nrg_ti_eh`` imports,
``nrg_te_eh`` exports, yearly, GWh), natural gas (``nrg_ti_gas``/``nrg_te_gas`` yearly and
``nrg_ti_gasm``/``nrg_te_gasm`` monthly) and oil (``nrg_ti_oil``/``nrg_te_oil`` yearly and
``nrg_ti_oilm``/``nrg_te_oilm`` monthly, thousand tonnes). For gas and crude oil the partner is the country
of origin where the reporting country knows it (Croatia's gas in October 2026: the United States and
Hungary); for oil products it is mostly the country they were shipped from. So this says who a country
bought from and sold to, which the flows at the border (ENTSOG, ENTSO-E) do not.

What is kept, per country:

* ``electricity``: E7000, yearly.
* ``gas``: G3000 natural gas, yearly and monthly, in GWh (Eurostat's TJ of gross calorific value / 3.6, the
  unit of the gas cards). ``lng`` (G3200) is the part of it that arrived as LNG, imports only: it is part of
  ``gas``, never added to it.
* ``crude``: O4100_TOT crude oil, and ``products``: O4600 oil products; yearly and monthly, thousand tonnes.

Partners are published as ISO 3166 codes (Eurostat writes Greece EL and the United Kingdom UK), Kosovo as XK,
and the residuals under Eurostat's codes with its English names in ``partnerLabels``.

The partner dimension mixes countries with groups. The groups that contain other partners (the EU, Latin
America, the Near and Middle East) are left out, or every tonne would be counted twice (checked on the live
API on 2026-12-03: Croatia's crude oil exports of March 2024 are 58.9 kt, listed under both Hungary and the
EU). The "other …" and "not specified" partners are residuals and stay: with them the partners add up to the
total, which is checked for every period. Partners with nothing in any period are not published.

Coverage on 2026-12-03: yearly data to 2024 for all eight countries; monthly gas to 2026-10 (HR, SI, AT, IT)
or 2026-09 (HU, RS), none for BA and ME; monthly oil to 2026-08…10, none for BA. A country without a series
simply has none; nothing is filled in.

Licence: CC BY 4.0, source acknowledged with the link of each dataset. Data for Serbia, Bosnia and
Herzegovina and Montenegro (candidate countries) are covered by the same notice.
"""

from __future__ import annotations

import json
import logging
import math
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Literal

import httpx
from pydantic import BaseModel, ConfigDict, model_validator
from pydantic.alias_generators import to_camel

from energymap.config import COUNTRIES
from energymap.eurostat.renewables import (
    LICENSE,
    SOURCE,
    EurostatDataError,
    EurostatSourceError,
    _error_text,
    _updated,
    cells,
)
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
BROWSER = "https://ec.europa.eu/eurostat/databrowser/view"
VERSION = 1
KEY = "eurostat/trade.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")

GEOS: tuple[str, ...] = tuple(country.code for country in COUNTRIES)
#: the first year asked for in the yearly datasets
SINCE_YEAR = 2015
#: monthly datasets are asked for from January this many years back: enough for "the same month last year"
MONTHS_BACK_YEARS = 2
#: gross calorific value: 1 GWh = 3.6 TJ
TJ_PER_GWH = 3.6
#: partner groups that contain other partners; counting them would count the same energy twice
GROUPS: frozenset[str] = frozenset({"EU27_2020", "EU28", "EA", "EU27_2007", "AME_LAT", "ASI_NME", "TOTAL"})
TOTAL = "TOTAL"
#: Eurostat's own codes for two countries; everything published uses ISO 3166 (Kosovo stays XK)
ISO: dict[str, str] = {"EL": "GR", "UK": "GB"}
#: partners may differ from the total by rounding: this much of the total, or this many units at least
SUM_SHARE, SUM_UNITS = 0.005, 0.5
#: more than any country of the map trades in one period, in its unit (Italy: ~630,000 GWh of gas a year)
MAX_VALUE = 5_000_000.0

Commodity = Literal["electricity", "gas", "lng", "crude", "products"]
Flow = Literal["import", "export"]
Frequency = Literal["year", "month"]
Unit = Literal["GWh", "kt"]


@dataclass(frozen=True, slots=True)
class Part:
    """One commodity as one dataset gives it."""

    commodity: Commodity
    siec: str
    #: the unit asked for (None where the dataset has only one)
    unit: str | None
    #: what the published value is: the dataset's value divided by this
    divisor: float
    published_unit: Unit


@dataclass(frozen=True, slots=True)
class Source:
    dataset: str
    flow: Flow
    frequency: Frequency
    parts: tuple[Part, ...]


_ELECTRICITY = Part("electricity", "E7000", "GWH", 1.0, "GWh")
_GAS = Part("gas", "G3000", "TJ_GCV", TJ_PER_GWH, "GWh")
_LNG = Part("lng", "G3200", "TJ_GCV", TJ_PER_GWH, "GWh")
_CRUDE = Part("crude", "O4100_TOT", None, 1.0, "kt")
_PRODUCTS = Part("products", "O4600", None, 1.0, "kt")

SOURCES: tuple[Source, ...] = (
    Source("nrg_ti_eh", "import", "year", (_ELECTRICITY,)),
    Source("nrg_te_eh", "export", "year", (_ELECTRICITY,)),
    Source("nrg_ti_gas", "import", "year", (_GAS, _LNG)),
    Source("nrg_te_gas", "export", "year", (_GAS,)),
    Source("nrg_ti_gasm", "import", "month", (_GAS, _LNG)),
    Source("nrg_te_gasm", "export", "month", (_GAS,)),
    Source("nrg_ti_oil", "import", "year", (_CRUDE, _PRODUCTS)),
    Source("nrg_te_oil", "export", "year", (_CRUDE, _PRODUCTS)),
    Source("nrg_ti_oilm", "import", "month", (_CRUDE, _PRODUCTS)),
    Source("nrg_te_oilm", "export", "month", (_CRUDE, _PRODUCTS)),
)
SOURCE_BY_DATASET: dict[str, Source] = {source.dataset: source for source in SOURCES}
#: every country has these, or the answer was cut short (yearly data exist for all eight)
REQUIRED: tuple[tuple[Commodity, Flow], ...] = (
    ("electricity", "import"),
    ("electricity", "export"),
    ("gas", "import"),
    ("crude", "import"),
)

_CONFIG = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True)


class Dataset(BaseModel):
    model_config = _CONFIG

    dataset: str
    url: str
    #: Eurostat's last update of the dataset; None when the answer did not say
    updated: str | None


class Series(BaseModel):
    """One country's trade in one commodity, one direction and one frequency, by partner."""

    model_config = _CONFIG

    commodity: Commodity
    flow: Flow
    frequency: Frequency
    unit: Unit
    dataset: str
    #: "2024" or "2026-10", ascending, each with a total
    periods: list[str]
    total: list[float]
    #: Eurostat's flag on the total of each period ("p" provisional …), None where none
    flags: list[str | None]
    #: partner code (ISO 3166 or one of Eurostat's residuals, see ``partner_labels``) → value per period;
    #: None where Eurostat has nothing for that partner and period
    partners: dict[str, list[float | None]]

    @model_validator(mode="after")
    def _consistent(self) -> Series:
        name = f"{self.commodity} {self.flow} {self.frequency}"
        if not self.periods:
            raise ValueError(f"{name}: no periods")
        if self.periods != sorted(set(self.periods)):
            raise ValueError(f"{name}: periods must ascend without repeats")
        width = 4 if self.frequency == "year" else 7
        if any(len(period) != width for period in self.periods):
            raise ValueError(f"{name}: periods do not match the frequency")
        if len(self.total) != len(self.periods) or len(self.flags) != len(self.periods):
            raise ValueError(f"{name}: total and flags must align with periods")
        for code, values in self.partners.items():
            if code in GROUPS:
                raise ValueError(f"{name}: {code} is a group of partners")
            if len(values) != len(self.periods):
                raise ValueError(f"{name}: partner {code} does not align with periods")
        for index, (period, total) in enumerate(zip(self.periods, self.total, strict=True)):
            if not 0 <= total <= MAX_VALUE:
                raise ValueError(f"{name} {period}: total {total} out of range")
            parts = [values[index] for values in self.partners.values() if values[index] is not None]
            if any(value is not None and value < 0 for value in parts):
                raise ValueError(f"{name} {period}: a negative partner value")
            added = math.fsum(value for value in parts if value is not None)
            if abs(added - total) > max(SUM_UNITS, SUM_SHARE * total):
                raise ValueError(f"{name} {period}: partners add up to {added:.3f}, the total is {total:.3f}")
        return self


class TradeContent(BaseModel):
    """A trade document with every series checked, whatever its countries: how the published one is read.

    The bucket keeps the document of the scope it was made in. When the scope grows (Faza AX: eight countries
    to ten), the published one still has the old countries, and is still what a new one is compared with.
    """

    model_config = _CONFIG

    version: Literal[1]
    source: str
    license: str
    retrieved_at: str
    datasets: dict[str, Dataset]
    #: Eurostat's English names of the partners that are not countries ("NSP": "Not specified" …)
    partner_labels: dict[str, str]
    flag_labels: dict[str, str]
    #: per country, its series; a country has only the series Eurostat has for it
    countries: dict[str, list[Series]]

    @model_validator(mode="after")
    def _series(self) -> TradeContent:
        for geo, series in self.countries.items():
            keys = [(each.commodity, each.flow, each.frequency) for each in series]
            if len(keys) != len(set(keys)):
                raise ValueError(f"{geo}: a series appears twice")
            yearly = {(commodity, flow) for commodity, flow, frequency in keys if frequency == "year"}
            missing = [
                f"{commodity} {flow}" for commodity, flow in REQUIRED if (commodity, flow) not in yearly
            ]
            if missing:
                raise ValueError(f"{geo} has no yearly {', '.join(missing)}")
            unknown = {each.dataset for each in series} - set(self.datasets)
            if unknown:
                raise ValueError(f"{geo}: datasets {', '.join(sorted(unknown))} are not described")
        return self


class Trade(TradeContent):
    """A document to publish: exactly the map's countries."""

    @model_validator(mode="after")
    def _complete(self) -> Trade:
        if set(self.countries) != set(GEOS):
            raise ValueError(f"countries must be exactly {', '.join(GEOS)}")
        return self


def since(source: Source, now: datetime) -> str:
    return str(SINCE_YEAR) if source.frequency == "year" else f"{now.year - MONTHS_BACK_YEARS}-01"


def query(source: Source, now: datetime) -> tuple[tuple[str, str], ...]:
    """One request per dataset: its commodities, every partner, the map's countries, from the start period."""
    units = sorted({part.unit for part in source.parts if part.unit is not None})
    return (
        ("format", "JSON"),
        ("lang", "EN"),
        ("sinceTimePeriod", since(source, now)),
        *(("siec", part.siec) for part in source.parts),
        *(("unit", unit) for unit in units),
        *(("geo", code) for code in GEOS),
    )


def fetch(client: httpx.Client, source: Source, now: datetime) -> dict[str, Any]:
    response = client.get(
        f"{API}/{source.dataset}",
        params=query(source, now),
        headers={"Accept": "application/json"},
        timeout=120,
    )
    try:
        body: object = response.json()
    except json.JSONDecodeError:
        body = None
    if response.status_code != 200:
        raise EurostatSourceError(
            f"{source.dataset}: HTTP {response.status_code}: {_error_text(body) or 'no error details'}"
        )
    if not isinstance(body, dict):
        raise EurostatSourceError(f"{source.dataset}: the answer is not a JSON object")
    return body


def _period(code: str, frequency: Frequency, dataset: str) -> str:
    if frequency == "year":
        valid = len(code) == 4 and code.isdigit()
    else:
        valid = (
            len(code) == 7
            and code[4] == "-"
            and code[:4].isdigit()
            and code[5:].isdigit()
            and 1 <= int(code[5:]) <= 12
        )
    if not valid:
        raise EurostatSourceError(f"{dataset}: time {code!r} is not a {frequency}")
    return code


def _partner_labels(answer: Mapping[str, Any]) -> dict[str, str]:
    dimension = answer.get("dimension")
    partner = dimension.get("partner") if isinstance(dimension, dict) else None
    category = partner.get("category") if isinstance(partner, dict) else None
    labels = category.get("label") if isinstance(category, dict) else None
    return {str(code): str(label) for code, label in labels.items()} if isinstance(labels, dict) else {}


def _flag_labels(answers: Iterable[Mapping[str, Any]], used: set[str]) -> dict[str, str]:
    found: dict[str, str] = {}
    for answer in answers:
        extension = answer.get("extension")
        status = extension.get("status") if isinstance(extension, dict) else None
        labels = status.get("label") if isinstance(status, dict) else None
        if isinstance(labels, dict):
            found.update({flag: str(labels[flag]) for flag in used if isinstance(labels.get(flag), str)})
    return dict(sorted(found.items()))


def series_of(source: Source, answer: Mapping[str, Any]) -> dict[str, list[Series]]:
    """Country → the series one dataset's answer holds for it."""
    by_siec = {part.siec: part for part in source.parts}
    # (geo, siec) → period → partner → (value, flag)
    table: dict[tuple[str, str], dict[str, dict[str, tuple[float | None, str | None]]]] = {}
    for cell in cells(answer):
        siec, unit = cell.codes.get("siec", ""), cell.codes.get("unit")
        part = by_siec.get(siec)
        if part is None:
            raise EurostatSourceError(f"{source.dataset}: unexpected siec={siec!r}")
        if part.unit is not None and unit != part.unit:
            raise EurostatSourceError(f"{source.dataset}: unexpected unit={unit!r} for {siec}")
        geo, partner = cell.codes.get("geo", ""), cell.codes.get("partner", "")
        if geo not in GEOS or (partner in GROUPS and partner != TOTAL):
            continue
        partner = ISO.get(partner, partner)
        period = _period(cell.codes.get("time", ""), source.frequency, source.dataset)
        value = None if cell.value is None else round(cell.value / part.divisor, 3)
        table.setdefault((geo, siec), {}).setdefault(period, {})[partner] = (value, cell.flag)
    found: dict[str, list[Series]] = {}
    for (geo, siec), periods in sorted(table.items()):
        part = by_siec[siec]
        kept = sorted(
            period for period, partners in periods.items() if partners.get(TOTAL, (None, None))[0] is not None
        )
        if not kept:
            continue
        codes = sorted(
            {
                code
                for period in kept
                for code, (value, _flag) in periods[period].items()
                if code != TOTAL and value  # a partner with only zeros and gaps says nothing
            }
        )
        try:
            found.setdefault(geo, []).append(
                Series(
                    commodity=part.commodity,
                    flow=source.flow,
                    frequency=source.frequency,
                    unit=part.published_unit,
                    dataset=source.dataset,
                    periods=kept,
                    total=[_total(periods[period]) for period in kept],
                    flags=[periods[period][TOTAL][1] for period in kept],
                    partners={
                        code: [periods[period].get(code, (None, None))[0] for period in kept]
                        for code in codes
                    },
                )
            )
        except ValueError as exc:
            raise EurostatDataError(f"{source.dataset} {geo}: {exc}") from exc
    return found


def _total(partners: Mapping[str, tuple[float | None, str | None]]) -> float:
    value = partners[TOTAL][0]
    assert value is not None  # only periods with a total are kept
    return value


def trade_document(answers: Mapping[str, Mapping[str, Any]], now: datetime) -> Trade:
    """Every dataset's answer joined into one document."""
    countries: dict[str, list[Series]] = {geo: [] for geo in GEOS}
    datasets: dict[str, Dataset] = {}
    residuals: dict[str, str] = {}
    for dataset, answer in answers.items():
        source = SOURCE_BY_DATASET.get(dataset)
        if source is None:
            raise EurostatSourceError(f"{dataset} is not one of the trade datasets")
        datasets[dataset] = Dataset(
            dataset=dataset, url=f"{BROWSER}/{dataset}/default/table", updated=_updated(dict(answer))
        )
        for geo, series in series_of(source, answer).items():
            countries[geo].extend(series)
        for code, label in _partner_labels(answer).items():
            if not (len(code) == 2 and code.isalpha()) and code not in GROUPS:
                residuals[code] = label
    used_partners = {code for series in countries.values() for each in series for code in each.partners}
    used_flags = {flag for series in countries.values() for each in series for flag in each.flags if flag}
    try:
        return Trade(
            version=VERSION,
            source=SOURCE,
            license=LICENSE,
            retrieved_at=now.isoformat(),
            datasets=datasets,
            partner_labels={
                code: label for code, label in sorted(residuals.items()) if code in used_partners
            },
            flag_labels=_flag_labels(answers.values(), used_flags),
            countries=countries,
        )
    except ValueError as exc:
        raise EurostatDataError(str(exc)) from exc


def collect(client: httpx.Client, now: datetime) -> Trade:
    return trade_document({source.dataset: fetch(client, source, now) for source in SOURCES}, now)


def parse(raw: Any) -> Trade:
    """A document read back from disk or the bucket, checked as strictly as one just collected."""
    try:
        return Trade.model_validate(raw)
    except ValueError as exc:
        raise EurostatDataError(f"not a trade document: {exc}") from exc


def dump(document: Trade) -> dict[str, Any]:
    return document.model_dump(mode="json", by_alias=True)


def _latest(document: TradeContent) -> dict[tuple[str, str, str, str], str]:
    return {
        (geo, each.commodity, each.flow, each.frequency): each.periods[-1]
        for geo, series in document.countries.items()
        for each in series
        if geo in GEOS
    }


def losses(published: TradeContent, document: Trade) -> list[str]:
    """Series the new document lost, or whose latest period went back: a cut answer, not a revision.

    Only the map's countries are compared: one that left the scope is not lost, one that joined has nothing to
    lose.
    """
    before, after = _latest(published), _latest(document)
    lost = []
    for key, period in sorted(before.items()):
        name = " ".join(key)
        if key not in after:
            lost.append(f"{name}: gone")
        elif after[key] < period:
            lost.append(f"{name}: {period} → {after[key]}")
    return lost


def publish_trade(store: ObjectStore, document: Trade) -> None:
    """Replace the published document, unless a series was lost or went back (L-015: the bucket decides)."""
    raw = store.get_bytes(KEY)
    if raw is not None:
        try:
            published = TradeContent.model_validate(json.loads(raw))
        except ValueError as exc:  # JSONDecodeError and pydantic's ValidationError are ValueErrors
            raise EurostatDataError(f"the published {KEY} cannot be read ({exc})") from exc
        lost = losses(published, document)
        if lost:
            raise EurostatDataError(f"not published, the answer lost data: {'; '.join(lost)}")
    store.put_bytes(KEY, json.dumps(dump(document), separators=(",", ":")).encode(), META)
    log.info(
        "published imports and exports",
        extra={"series": sum(len(series) for series in document.countries.values())},
    )


def summary(document: Trade) -> dict[str, Any]:
    """The latest period of each country's electricity, gas and crude imports, for the job's summary."""
    return {
        geo: {
            f"{each.commodity} {each.flow} {each.frequency}": (
                f"{each.periods[-1]}: {each.total[-1]} {each.unit}"
            )
            for each in series
            if each.commodity in ("electricity", "gas", "crude") and each.flow == "import"
        }
        for geo, series in document.countries.items()
    }
