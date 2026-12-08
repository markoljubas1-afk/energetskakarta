"""Geothermal energy by country and year (Faza G, step G-1): three official figures from Eurostat.

- electricity: gross electricity production of geothermal plants (``nrg_bal_peh``, ``nrg_bal=GEP``,
  ``siec=RA200``, GWh);
- capacity: their net maximum electrical capacity (``nrg_inf_epcrw``, ``plant_tec=CAP_NET_ELC``,
  ``siec=RA200``, MW);
- heat: geothermal heat used directly, the final consumption for energy use (``nrg_bal_c``,
  ``nrg_bal=FC_E``, ``siec=RA200``, TJ). Heat pumps are not in it (Eurostat counts them as ambient heat,
  RA600), nor is geothermal heat that reaches a district network through a heat plant (transformation):
  the figure is the direct use, and the pages say so.

Measured on the live API on 2026-12-08: all ten countries have 2024 in all three; a country without
geothermal energy is reported as an explicit 0, so a 0 is published as a figure, not left out. Italy 5,675 GWh
and 771.8 MW; Croatia 10 MW and 0 GWh (Velika 1 has stood still since May 2023, the capacity is still listed);
Hungary 3,764 TJ of heat.

A country's year counts only when it has all three figures. The countries are compared in the latest year
all of them have, except a country whose figures end ``LAG_YEARS`` or more years before the newest
(``behind``, the rule of the solar comparison, L-098), which is shown with its own last year.

Licence: CC BY 4.0, source acknowledged with the links of the three datasets.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any, Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel

from energymap.eurostat.renewables import LICENSE, SOURCE, EurostatDataError, _updated
from energymap.eurostat.solar_capita import BROWSER, GEOS, LAG_YEARS, Dataset, _flag_labels, _table, fetch
from energymap.publish import ObjectMeta, ObjectStore

log = logging.getLogger(__name__)

GENERATION = "nrg_bal_peh"
CAPACITY = "nrg_inf_epcrw"
HEAT = "nrg_bal_c"
VERSION = 1
KEY = "eurostat/geothermal.json"
META = ObjectMeta("application/json; charset=utf-8", "public, max-age=3600, must-revalidate")

GENERATION_FIXED = {"freq": "A", "nrg_bal": "GEP", "siec": "RA200", "unit": "GWH"}
CAPACITY_FIXED = {"freq": "A", "plant_tec": "CAP_NET_ELC", "siec": "RA200", "unit": "MW"}
HEAT_FIXED = {"freq": "A", "nrg_bal": "FC_E", "siec": "RA200", "unit": "TJ"}
#: well above any country of the map (Italy: about 6,000 GWh, 772 MW and 4,500 TJ a year)
MAX_GWH = 20_000.0
MAX_MW = 2_000.0
MAX_TJ = 50_000.0

_CONFIG = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True)


class Year(BaseModel):
    """One country's year: the three official figures, each with Eurostat's flag ("p", "e" …) or None."""

    model_config = _CONFIG

    year: int
    gwh: float = Field(ge=0, le=MAX_GWH)
    mw: float = Field(ge=0, le=MAX_MW)
    heat_tj: float = Field(ge=0, le=MAX_TJ)
    generation_flag: str | None
    capacity_flag: str | None
    heat_flag: str | None


class Geothermal(BaseModel):
    model_config = _CONFIG

    version: Literal[1]
    source: str
    license: str
    generation: Dataset
    capacity: Dataset
    heat: Dataset
    retrieved_at: str
    #: the latest year every country not ``behind`` has all three figures for
    year: int
    #: per country, its years with all three figures, ascending
    countries: dict[str, list[Year]]
    #: the countries whose figures end LAG_YEARS or more before ``year``, shown with their own last year
    behind: list[str]
    flag_labels: dict[str, str]

    @model_validator(mode="after")
    def _every_country_has_the_year(self) -> Geothermal:
        if set(self.countries) != set(GEOS):
            raise ValueError(f"countries must be exactly {', '.join(GEOS)}")
        if len(self.behind) >= len(GEOS) / 2 or not set(self.behind) <= set(GEOS):
            raise ValueError(f"behind must be fewer than half of the countries: {self.behind}")
        # behind is measured from the newest country's last year, as the document is made: a country one year
        # late can hold ``year`` back while another is still two years behind the newest
        newest = max((years[-1].year for years in self.countries.values() if years), default=self.year)
        for geo, years in self.countries.items():
            listed = [each.year for each in years]
            if not listed or listed != sorted(set(listed)):
                raise ValueError(f"{geo}: years must be there and ascend")
            if geo in self.behind:
                if listed[-1] > newest - LAG_YEARS:
                    raise ValueError(f"{geo} is listed as behind, but has figures for {listed[-1]}")
            elif self.year not in listed:
                raise ValueError(f"{geo} has no figures for {self.year}")
        return self


def _dataset(name: str, answer: dict[str, Any]) -> Dataset:
    return Dataset(dataset=name, url=f"{BROWSER}/{name}/default/table", updated=_updated(answer))


def geothermal_document(
    generation: dict[str, Any], capacity: dict[str, Any], heat: dict[str, Any], now: datetime
) -> Geothermal:
    """The three answers joined: per country, every year with all three figures, and the year all share."""
    made, made_flags = _table(generation, GENERATION_FIXED, GENERATION)
    power, power_flags = _table(capacity, CAPACITY_FIXED, CAPACITY)
    used, used_flags = _table(heat, HEAT_FIXED, HEAT)
    countries: dict[str, list[Year]] = {}
    for geo in GEOS:
        every = sorted(made.get(geo, {}).keys() & power.get(geo, {}).keys() & used.get(geo, {}).keys())
        if not every:
            raise EurostatDataError(f"{geo} has no year with geothermal electricity, capacity and heat")
        try:
            countries[geo] = [
                Year(
                    year=year,
                    gwh=made[geo][year],
                    mw=power[geo][year],
                    heat_tj=used[geo][year],
                    generation_flag=made_flags.get(geo, {}).get(year),
                    capacity_flag=power_flags.get(geo, {}).get(year),
                    heat_flag=used_flags.get(geo, {}).get(year),
                )
                for year in every
            ]
        except ValueError as exc:
            raise EurostatDataError(f"{geo}: {exc}") from exc
    newest = max(years[-1].year for years in countries.values())
    behind = [geo for geo, years in countries.items() if years[-1].year <= newest - LAG_YEARS]
    shared = set.intersection(
        *({each.year for each in years} for geo, years in countries.items() if geo not in behind)
    )
    if not shared:
        raise EurostatDataError("no year has all three geothermal figures for every country")
    flags = {
        flag
        for years in countries.values()
        for each in years
        for flag in (each.generation_flag, each.capacity_flag, each.heat_flag)
        if flag
    }
    try:
        return Geothermal(
            version=VERSION,
            source=SOURCE,
            license=LICENSE,
            generation=_dataset(GENERATION, generation),
            capacity=_dataset(CAPACITY, capacity),
            heat=_dataset(HEAT, heat),
            retrieved_at=now.isoformat(),
            year=max(shared),
            countries=countries,
            behind=behind,
            flag_labels=_flag_labels((generation, capacity, heat), flags),
        )
    except ValueError as exc:
        raise EurostatDataError(str(exc)) from exc


def collect(client: httpx.Client, now: datetime) -> Geothermal:
    return geothermal_document(
        fetch(client, GENERATION, GENERATION_FIXED),
        fetch(client, CAPACITY, CAPACITY_FIXED),
        fetch(client, HEAT, HEAT_FIXED),
        now,
    )


def parse(raw: Any) -> Geothermal:
    """A document read back from disk, checked as strictly as one just collected."""
    try:
        return Geothermal.model_validate(raw)
    except ValueError as exc:
        raise EurostatDataError(f"not a geothermal statistics document: {exc}") from exc


def dump(document: Geothermal) -> dict[str, Any]:
    return document.model_dump(mode="json", by_alias=True)


def publish_geothermal(store: ObjectStore, document: Geothermal) -> None:
    """Replace the published document, unless its year of comparison went back.

    The published document is read as plain JSON, not with the model: only its year matters here, and a
    document of an older scope must not block a newer one (L-101). An older year is a truncated answer, not a
    revision: refused, and the published document stays (L-015).
    """
    raw = store.get_bytes(KEY)
    if raw is not None:
        try:
            published = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise EurostatDataError(f"the published {KEY} is not JSON ({exc})") from exc
        before = published.get("year") if isinstance(published, dict) else None
        if isinstance(before, int) and document.year < before:
            raise EurostatDataError(
                f"the year of comparison went back from {before} to {document.year}; not published"
            )
    store.put_bytes(KEY, json.dumps(dump(document), separators=(",", ":")).encode(), META)
    log.info("published geothermal statistics", extra={"year": document.year})
