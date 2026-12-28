"""Oil stocks by country and month (Eurostat): how many days the emergency stocks would last, and the tonnes.

Two monthly datasets, both in one document (``eurostat/oil-stocks.json``):

* ``nrg_stk_oem``, emergency stocks under Council Directive 2009/119/EC: ``days`` of average net imports they
  equal (``STK_EUE_DIR``), the least the country has to hold (``STK_MIN_CAL``) and the average daily net
  imports the days are counted in (``IMP_DNC``), both in thousand tonnes.
* ``nrg_stk_oilm``, closing stocks in thousand tonnes: the emergency stocks (``STKCL_EUE``, some of them held
  abroad) and everything stored on the country's territory, whoever owns it (``STKCL_NAT``), as a total and as
  crude oil and oil products. The two do not add up to the total, which also has refinery feedstocks.

A zero is not always a stock of nothing (measured on 2026-12-27). A country without an obligation, or one that
does not report, is written as 0: Montenegro and Albania in every month, Serbia until December 2022. So the
days, the least and the emergency tonnes count only where the least is above zero, and a country's stocks only
where their total is. Crude oil of 0 beside a total is real: Slovenia has no refinery.

Coverage on 2026-12-27: from January 2013 (Serbia 2020, Montenegro 2023) to September 2026, Austria October.
Bosnia and Herzegovina and Kosovo are in neither dataset. Months a country has not reported stay empty.

Licence: CC BY 4.0, source acknowledged with the link of each dataset.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Mapping
from datetime import datetime
from typing import Annotated, Any, Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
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
from energymap.eurostat.trade import Dataset, _flag_labels, _period
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
BROWSER = "https://ec.europa.eu/eurostat/databrowser/view"
KEY = "eurostat/oil-stocks.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")

DAYS = "nrg_stk_oem"
TONNES = "nrg_stk_oilm"
GEOS: tuple[str, ...] = tuple(country.code for country in COUNTRIES)
HOME = "HR"
SINCE = "2013-01"
#: what the Directive asks for, in days of net imports
MINIMUM_DAYS = 90
#: the least in tonnes is that many days of net imports, up to rounding; farther off, another rule applies
MINIMUM_SHARE = 0.02
MAX_DAYS = 400.0
#: more than any country of the map stores (Italy: about 19,600 thousand tonnes)
MAX_KT = 200_000.0
#: the data come about three months after the month; a newest month older than this is a broken answer
MAX_AGE_MONTHS = 6

Name = Literal["days", "minimum", "daily_net_imports", "emergency", "stocks", "crude", "products"]
#: dataset → (stock flow, product or None) → the field it fills
FIELDS: dict[str, dict[tuple[str, str | None], Name]] = {
    DAYS: {
        ("STK_EUE_DIR", None): "days",
        ("STK_MIN_CAL", None): "minimum",
        ("IMP_DNC", None): "daily_net_imports",
    },
    TONNES: {
        ("STKCL_EUE", "O4000"): "emergency",
        ("STKCL_NAT", "O4000"): "stocks",
        ("STKCL_NAT", "O4100_TOT"): "crude",
        ("STKCL_NAT", "O4600"): "products",
    },
}
#: the unit of each field, checked against the answer
UNITS: dict[Name, str] = {"days": "NR"}
_OBLIGATION: tuple[Name, ...] = ("days", "minimum", "daily_net_imports", "emergency")
_STORED: tuple[Name, ...] = ("stocks", "crude", "products")
NAMES: tuple[Name, ...] = (*_OBLIGATION, *_STORED)

_CONFIG = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True)
Month = Annotated[str, StringConstraints(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]
Days = Annotated[float, Field(gt=0, le=MAX_DAYS)]
Kt = Annotated[float, Field(ge=0, le=MAX_KT)]


def month_number(month: str) -> int:
    return int(month[:4]) * 12 + int(month[5:]) - 1


def month_range(first: str, last: str) -> list[str]:
    return [f"{n // 12}-{n % 12 + 1:02d}" for n in range(month_number(first), month_number(last) + 1)]


class CountryStocks(BaseModel):
    """One value per month of the document, None where Eurostat has none; tonnes in thousands. A series
    without a single value is None as a whole."""

    model_config = _CONFIG

    #: days of average net imports the emergency stocks equal
    days: list[Days | None] | None
    #: the least the country has to hold
    minimum: list[Kt | None] | None
    daily_net_imports: list[Kt | None] | None
    emergency: list[Kt | None] | None
    #: everything stored on the territory
    stocks: list[Kt | None] | None
    crude: list[Kt | None] | None
    products: list[Kt | None] | None
    #: field (as in the document) → month → Eurostat's flag ("p" provisional …)
    flags: dict[str, dict[Month, str]]


class OilStocks(BaseModel):
    model_config = _CONFIG

    version: Literal[1]
    source: str
    license: str
    retrieved_at: str
    datasets: dict[str, Dataset]
    minimum_days: Literal[90]
    flag_labels: dict[str, str]
    #: consecutive
    months: Annotated[list[Month], Field(min_length=1)]
    #: only the countries Eurostat has something for
    countries: dict[str, CountryStocks]

    @model_validator(mode="after")
    def _consistent(self) -> OilStocks:
        if self.months != month_range(self.months[0], self.months[-1]):
            raise ValueError("months must be consecutive")
        if set(self.datasets) != set(FIELDS):
            raise ValueError(f"datasets must be {', '.join(FIELDS)}")
        if not set(self.countries) <= set(GEOS):
            raise ValueError(f"countries must be among {', '.join(GEOS)}")
        for geo, country in self.countries.items():
            for name in NAMES:
                values = getattr(country, name)
                if values is not None and len(values) != len(self.months):
                    raise ValueError(f"{geo} {name}: not one value per month")
                if values is not None and all(value is None for value in values):
                    raise ValueError(f"{geo} {name}: a series without a value must be left out")
            if not set(country.flags) <= {to_camel(name) for name in NAMES}:
                raise ValueError(f"{geo}: flags of unknown series")
            self._check_minimum(geo, country)
        home = self.countries.get(HOME)
        if home is None or any(getattr(home, name) is None for name in NAMES):
            raise ValueError(f"{HOME} must have every series")
        assert home.days is not None
        known = [index for index, value in enumerate(home.days) if value is not None]
        if known != list(range(known[0], known[-1] + 1)):
            raise ValueError(f"{HOME}: the days have a gap")
        return self

    def _check_minimum(self, geo: str, country: CountryStocks) -> None:
        """In the newest month the least really is 90 days of net imports: the page draws that line."""
        both = [
            (month, least, daily)
            for month, least, daily in zip(
                self.months, country.minimum or (), country.daily_net_imports or (), strict=False
            )
            if least is not None and daily
        ]
        if both:
            month, least, daily = both[-1]
            if abs(least / daily - self.minimum_days) > MINIMUM_SHARE * self.minimum_days:
                raise ValueError(
                    f"{geo} {month}: the least is {least / daily:.1f} days of net imports, not 90"
                )


def query(dataset: str) -> tuple[tuple[str, str], ...]:
    flows = dict.fromkeys(flow for flow, _ in FIELDS[dataset])
    products = dict.fromkeys(product for _, product in FIELDS[dataset] if product is not None)
    return (
        ("format", "JSON"),
        ("lang", "EN"),
        ("sinceTimePeriod", SINCE),
        *(("stk_flow", flow) for flow in flows),
        *(("siec", product) for product in products),
        *(("geo", code) for code in GEOS),
    )


def fetch(client: httpx.Client, dataset: str) -> dict[str, Any]:
    response = client.get(
        f"{API}/{dataset}", params=query(dataset), headers={"Accept": "application/json"}, timeout=120
    )
    try:
        body: object = response.json()
    except json.JSONDecodeError:
        body = None
    if response.status_code != 200:
        raise EurostatSourceError(
            f"{dataset}: HTTP {response.status_code}: {_error_text(body) or 'no error details'}"
        )
    if not isinstance(body, dict):
        raise EurostatSourceError(f"{dataset}: the answer is not a JSON object")
    return body


#: month → (value, flag)
_Series = dict[str, tuple[float, str | None]]


def _read(answers: Mapping[str, Mapping[str, Any]]) -> dict[str, dict[Name, _Series]]:
    table: dict[str, dict[Name, _Series]] = {}
    for dataset, fields in FIELDS.items():
        if dataset not in answers:
            raise EurostatSourceError(f"{dataset}: no answer")
        for cell in cells(answers[dataset]):
            codes = cell.codes
            geo, unit = codes.get("geo", ""), codes.get("unit", "")
            name = fields.get((codes.get("stk_flow", ""), codes.get("siec")))
            if name is None or geo not in GEOS or cell.value is None or codes.get("freq") != "M":
                continue
            if unit != UNITS.get(name, "THS_T"):
                raise EurostatSourceError(f"{dataset}: unexpected unit={unit!r} for {name}")
            month = _period(codes.get("time", ""), "month", dataset)
            table.setdefault(geo, {}).setdefault(name, {})[month] = (round(cell.value, 3), cell.flag)
    return table


def _without_false_zeros(series: Mapping[Name, _Series]) -> dict[Name, _Series]:
    """Only the months where there is something to say: see the module's note on zeros."""

    def above_zero(name: Name) -> set[str]:
        return {month for month, (value, _) in series.get(name, {}).items() if value > 0}

    obliged, stored = above_zero("minimum") & above_zero("days"), above_zero("stocks")
    kept: dict[Name, _Series] = {}
    for name in NAMES:
        months = obliged if name in _OBLIGATION else stored
        found = {month: entry for month, entry in series.get(name, {}).items() if month in months}
        if found:
            kept[name] = found
    return kept


def oil_stocks_document(answers: Mapping[str, Mapping[str, Any]], now: datetime) -> OilStocks:
    table = {geo: kept for geo, series in _read(answers).items() if (kept := _without_false_zeros(series))}
    found = [month for series in table.values() for entries in series.values() for month in entries]
    if not found:
        raise EurostatSourceError("the datasets have no values for the countries asked for")
    months = month_range(min(found), max(found))
    countries = {
        geo: {
            **{
                name: [table[geo][name].get(month, (None, None))[0] for month in months]
                if name in table[geo]
                else None
                for name in NAMES
            },
            "flags": {
                to_camel(name): flags
                for name, entries in table[geo].items()
                if (flags := {month: flag for month, (_, flag) in sorted(entries.items()) if flag})
            },
        }
        for geo in GEOS
        if geo in table
    }
    used = {
        flag for series in table.values() for each in series.values() for _, flag in each.values() if flag
    }
    try:
        document = OilStocks.model_validate(
            {
                "version": 1,
                "source": SOURCE,
                "license": LICENSE,
                "retrieved_at": now.isoformat(),
                "datasets": {
                    dataset: Dataset(
                        dataset=dataset,
                        url=f"{BROWSER}/{dataset}/default/table",
                        updated=_updated(dict(answers[dataset])),
                    )
                    for dataset in FIELDS
                },
                "minimum_days": MINIMUM_DAYS,
                "flag_labels": _flag_labels(answers.values(), used),
                "months": months,
                "countries": countries,
            }
        )
    except ValueError as exc:
        raise EurostatDataError(str(exc)) from exc
    newest = latest(document, HOME, "days")
    age = now.year * 12 + now.month - 1 - month_number(newest) if newest else None
    if age is None or not 0 <= age <= MAX_AGE_MONTHS:
        raise EurostatDataError(f"{HOME}: the newest month of the days is {newest}, today is {now:%Y-%m}")
    return document


def latest(document: OilStocks, geo: str, name: Name) -> str | None:
    """The newest month a country has a value for."""
    country = document.countries.get(geo)
    values = getattr(country, name) if country is not None else None
    present = [
        month for month, value in zip(document.months, values or (), strict=False) if value is not None
    ]
    return present[-1] if present else None


def collect(client: httpx.Client, now: datetime) -> OilStocks:
    document = oil_stocks_document({dataset: fetch(client, dataset) for dataset in FIELDS}, now)
    for name in ("days", "stocks"):
        if missing := [geo for geo in GEOS if latest(document, geo, name) is None]:
            log.warning("countries without oil stocks", extra={"series": name, "missing": missing})
    return document


def parse(raw: Any) -> OilStocks:
    """A document read back from disk or the bucket, checked as strictly as one just collected."""
    try:
        return OilStocks.model_validate(raw)
    except ValueError as exc:
        raise EurostatDataError(f"not an oil stocks document: {exc}") from exc


def dump(document: OilStocks) -> dict[str, Any]:
    return document.model_dump(mode="json", by_alias=True)


def losses(published: OilStocks, document: OilStocks) -> list[str]:
    """Series the new document lost, or whose newest month went back: a cut answer, not a revision."""
    lost = []
    for geo in published.countries:
        for name in NAMES:
            before, after = latest(published, geo, name), latest(document, geo, name)
            if before is not None and (after is None or after < before):
                lost.append(f"{geo} {name}: {before} → {after}")
    return lost


def publish_oil_stocks(store: ObjectStore, document: OilStocks) -> None:
    """Replace the published document, unless a series was lost or went back (L-015: the bucket decides)."""
    raw = store.get_bytes(KEY)
    if raw is not None:
        try:
            published = parse(json.loads(raw))
        except (json.JSONDecodeError, EurostatDataError) as exc:
            raise EurostatDataError(f"the published {KEY} cannot be read ({exc})") from exc
        if lost := losses(published, document):
            raise EurostatDataError(f"not published, the answer lost data: {'; '.join(lost)}")
    store.put_bytes(KEY, json.dumps(dump(document), separators=(",", ":")).encode(), META)
    log.info("published oil stocks", extra={"countries": sorted(document.countries)})


def summary(document: OilStocks) -> dict[str, Any]:
    """The newest days and stored tonnes of each country, for the job's summary."""

    def newest(geo: str, name: Name, unit: str) -> str | None:
        month = latest(document, geo, name)
        if month is None:
            return None
        return f"{month}: {getattr(document.countries[geo], name)[document.months.index(month)]} {unit}"

    return {
        geo: {"emergency": newest(geo, "days", "days"), "stored": newest(geo, "stocks", "kt")} for geo in GEOS
    }
