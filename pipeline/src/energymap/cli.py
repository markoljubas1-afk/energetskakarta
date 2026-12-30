"""Command line entry point.

energymap osm download|build|run   OpenStreetMap grid data
energymap tiles build              PMTiles for a build
energymap publish r2               upload a build to Cloudflare R2
energymap eurostat fetch|publish-* official renewable shares (Eurostat)
energymap energy capacity-*         installed capacity per type and year (ENTSO-E)
energymap images update            photographs of plants from Wikimedia Commons
energymap projections fetch|publish-* five-year scenarios of capacity and production
energymap solar fetch|publish-*    solar potential (Global Solar Atlas)
energymap solar home-*             daily shapes of sun (PVGIS) and of a household (HEP ODS)
energymap solar planes-*           what a roof loses to the way it faces (PVGIS, one file per grid cell)
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
import time
from collections.abc import Callable, Sequence
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import httpx
from botocore.exceptions import BotoCoreError, ClientError
from pydantic import ValidationError

from energymap import build as pipeline
from energymap import capacity_check, config, diff, doubles_check, log, projections, publish, sources, tiles
from energymap.air import now as air_now
from energymap.air import publish as air_publish
from energymap.air.eea import AirDataError
from energymap.baseline import BaselineError, fetch_published, iter_layer, iter_local_layer
from energymap.cities import read as cities_read
from energymap.conflate import OverridesError
from energymap.entsoe import capacity as energy_capacity
from energymap.entsoe import exchange as energy_exchange
from energymap.entsoe import exchange_months as energy_exchange_months
from energymap.entsoe import fetch as energy_fetch
from energymap.entsoe import installed as energy_installed
from energymap.entsoe import live as energy_live
from energymap.entsoe import prices as energy_prices
from energymap.entsoe import records as live_records
from energymap.entsoe import release as energy_release
from energymap.entsoe import series_survey as energy_series_survey
from energymap.entsoe import usual as energy_usual
from energymap.entsoe.client import AREAS as ENTSOE_AREAS
from energymap.entsoe.client import EntsoeClient, EntsoeError
from energymap.entsoe.energy import TIMEZONE as ENERGY_TZ
from energymap.entsoe.parse import EntsoeParseError
from energymap.entsoe.store import EnergyDataError
from energymap.eurostat import geothermal as eurostat_geothermal
from energymap.eurostat import households as eurostat_households
from energymap.eurostat import oil_stocks as eurostat_oil
from energymap.eurostat import renewables as eurostat_renewables
from energymap.eurostat import solar_capita as eurostat_solar
from energymap.eurostat import trade as eurostat_trade
from energymap.files import read_json, write_json_atomic
from energymap.gas import agsi, alsi, entsog, lng, storage_days, storage_months
from energymap.gas import flows as gas_flows
from energymap.gas import points as gas_points
from energymap.gem.read import GemFormatError
from energymap.geo.countries import CountryDataError
from energymap.geothermal import publish as geothermal_publish
from energymap.geothermal.sites import GeothermalDataError
from energymap.hep import capacity as hep_capacity
from energymap.images import wikimedia
from energymap.marine import emodnet
from energymap.osm.download import DownloadError, make_client
from energymap.solar import download as solar_download
from energymap.solar import home as solar_home
from energymap.solar import planes as solar_planes
from energymap.solar import potential as solar_potential
from energymap.validate import BuildValidationError

logger = logging.getLogger("energymap")

EXIT_OK = 0
EXIT_REJECTED = 1
EXIT_FAILED = 2


def _countries(value: str) -> list[config.Country]:
    codes = [c.strip().upper() for c in value.split(",") if c.strip()]
    unknown = [c for c in codes if c not in config.COUNTRY_BY_CODE]
    if unknown or not codes:
        allowed = ", ".join(config.COUNTRY_BY_CODE)
        raise argparse.ArgumentTypeError(f"unknown country code(s): {', '.join(unknown)}; allowed: {allowed}")
    return [config.COUNTRY_BY_CODE[c] for c in dict.fromkeys(codes)]


#: the map's countries that the ENTSO-E commands ask for: those with an area of their own in ``client.AREAS``.
#: A country joins the map's other sources first (Albania and Kosovo in Faza AX, step AX-1) and ENTSO-E when
#: its areas, borders and zones are set (step AX-2); until then a daily job must not ask for it.
ENTSOE_COUNTRIES: tuple[config.Country, ...] = tuple(c for c in config.COUNTRIES if c.code in ENTSOE_AREAS)


def _entsoe_countries(value: str) -> list[config.Country]:
    chosen = _countries(value)
    outside = [c.code for c in chosen if c.code not in ENTSOE_AREAS]
    if outside:
        allowed = ", ".join(c.code for c in ENTSOE_COUNTRIES)
        raise argparse.ArgumentTypeError(f"no ENTSO-E area yet for {', '.join(outside)}; allowed: {allowed}")
    return chosen


def _survey_codes(value: str) -> list[str]:
    """Codes for a survey: the map's countries and the areas outside it (Albania, Kosovo, …), which are
    surveyed before they join (Faza AX). Every other command takes only the map's countries."""
    codes = [c.strip().upper() for c in value.split(",") if c.strip()]
    allowed = [
        *config.COUNTRY_BY_CODE,
        *(c for c in energy_exchange.OUTSIDE if c not in config.COUNTRY_BY_CODE),
    ]
    unknown = [c for c in codes if c not in allowed]
    if unknown or not codes:
        raise argparse.ArgumentTypeError(
            f"unknown area code(s): {', '.join(unknown)}; allowed: {', '.join(allowed)}"
        )
    return list(dict.fromkeys(codes))


def _bounded_int(low: int, high: int) -> Callable[[str], int]:
    def parse(value: str) -> int:
        try:
            number = int(value)
        except ValueError:
            raise argparse.ArgumentTypeError(f"{value!r} is not a whole number") from None
        if not low <= number <= high:
            raise argparse.ArgumentTypeError(f"must be between {low} and {high}")
        return number

    return parse


# ENTSO-E's Transparency Platform starts in 2015
FIRST_ENERGY_YEAR = 2015


def _data_dir(p: argparse.ArgumentParser) -> None:
    p.add_argument("--data-dir", type=Path, default=Path("data"))


def _build_arg(p: argparse.ArgumentParser) -> None:
    p.add_argument("--build", default="latest", help="build id, default: latest")


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog="energymap", description="Regional energy map data pipeline")
    root.add_argument("--log-level", default="INFO", choices=["DEBUG", "INFO", "WARNING", "ERROR"])
    groups = root.add_subparsers(dest="group", required=True)

    osm = groups.add_parser("osm", help="OpenStreetMap grid data").add_subparsers(dest="step", required=True)
    for name, text in (
        ("download", "download or refresh extracts"),
        ("build", "build and publish locally from downloaded extracts"),
        ("run", "download, then build"),
    ):
        step = osm.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--countries",
            type=_countries,
            default=list(config.COUNTRIES),
            help="comma separated codes, default: all (" + ",".join(config.COUNTRY_BY_CODE) + ")",
        )
        if name != "download":
            step.add_argument(
                "--allow-drop", action="store_true", help="accept a large drop in record counts"
            )
            step.add_argument(
                "--baseline-url",
                help="public data URL; compare counts with the published build instead of the last local one",
            )
            step.add_argument(
                "--gem", type=Path, help="Global Energy Monitor power tracker export (.xlsx or .csv) to merge"
            )
            step.add_argument(
                "--overrides",
                type=Path,
                help="manual conflation decisions (YAML), e.g. ../overrides/conflation.yaml",
            )
            step.add_argument(
                "--marine",
                type=Path,
                help="EMODnet extract directory (energymap marine fetch / sources emodnet-fetch)",
            )
            step.add_argument(
                "--datacenters",
                type=Path,
                help="hand-kept data centre list (YAML), e.g. ../overrides/datacenters.yaml",
            )
            step.add_argument(
                "--chargers",
                type=Path,
                help="hand-kept charging stations at rest areas (YAML), e.g. ../overrides/chargers.yaml",
            )
            step.add_argument(
                "--cities",
                type=Path,
                help="Covenant of Mayors release directory (energymap cities download)",
            )
            step.add_argument(
                "--union-projects",
                type=Path,
                help="hand-kept Union list of PCIs and PMIs (YAML), e.g. ../overrides/union_projects.yaml",
            )
            step.add_argument(
                "--oil-sites",
                type=Path,
                help="hand-kept oil terminals and refineries (YAML), e.g. ../overrides/oil_sites.yaml",
            )
            step.add_argument(
                "--promises",
                type=Path,
                help="hand-kept dates promised for new plants (YAML), e.g. ../overrides/promises.yaml",
            )

    tile_cmd = groups.add_parser("tiles", help="vector tiles").add_subparsers(dest="step", required=True)
    tile_build = tile_cmd.add_parser("build", help="create the PMTiles archives for a build")
    _data_dir(tile_build)
    _build_arg(tile_build)
    tile_build.add_argument("--tippecanoe", default="tippecanoe", help="path to the tippecanoe binary")

    report = groups.add_parser("diff", help="compare a build with the published one (writes diff.json)")
    _data_dir(report)
    _build_arg(report)
    report.add_argument("--baseline-url", required=True, help="public data URL of the published build")
    report.add_argument(
        "--summary", type=Path, help="append the Markdown report to this file (e.g. $GITHUB_STEP_SUMMARY)"
    )

    capacity = groups.add_parser(
        "capacity-check",
        help="list where a build has more capacity than ENTSO-E reports (never fails a build)",
    )
    _data_dir(capacity)
    _build_arg(capacity)
    capacity.add_argument("--baseline-url", required=True, help="public data URL of the published build")
    capacity.add_argument("--summary", type=Path, help="append the Markdown table to this file")

    doubles = groups.add_parser(
        "doubles-check", help="list the plants that may be on a build's map twice (never fails a build)"
    )
    _data_dir(doubles)
    _build_arg(doubles)
    doubles.add_argument("--summary", type=Path, help="append the Markdown table to this file")
    doubles.add_argument("--issue", type=Path, help="write the table here too, empty when there are none")

    energy = groups.add_parser("energy", help="generation and load over time (ENTSO-E)").add_subparsers(
        dest="step", required=True
    )
    for name, text in (
        ("fetch", "fetch whole calendar years (backfill)"),
        ("refresh", "fetch the most recent days (the platform revises recent data)"),
    ):
        step = energy.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--countries",
            type=_entsoe_countries,
            default=list(ENTSOE_COUNTRIES),
            help="comma separated codes, default: every country with an ENTSO-E area",
        )
        if name == "fetch":
            years = _bounded_int(FIRST_ENERGY_YEAR, 2100)
            step.add_argument("--from-year", type=years, required=True)
            step.add_argument("--to-year", type=years, help="default: the current year")
        else:
            step.add_argument(
                "--days", type=_bounded_int(1, 366), default=7, help="how many days back, default 7"
            )

    for name, text in (
        ("prices-r2", "fetch monthly day-ahead price totals and publish them to Cloudflare R2"),
        ("prices-dir", "the same, into a local mirror"),
    ):
        step = energy.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--months",
            type=_bounded_int(1, 60),
            default=2,
            help="how many months back, the current one included; default 2",
        )
        if name == "prices-dir":
            step.add_argument("--out", type=Path, required=True)

    for name, text in (
        ("exchange-r2", "fetch monthly physical flows by border and publish them to Cloudflare R2"),
        ("exchange-dir", "the same, into a local mirror"),
    ):
        step = energy.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--months",
            type=_bounded_int(1, 150),
            default=2,
            help="how many months back, the current one included; default 2 (from 2015: 144 or more)",
        )
        step.add_argument(
            "--countries",
            type=_entsoe_countries,
            default=list(ENTSOE_COUNTRIES),
            help="only the borders touching these countries default: those with an ENTSO-E area",
        )
        if name == "exchange-dir":
            step.add_argument("--out", type=Path, required=True)

    capacity_survey = energy.add_parser(
        "capacity-survey",
        help="list installed capacity per type and per unit on ENTSO-E, by year (data/entsoe/capacity.json)",
    )
    _data_dir(capacity_survey)
    capacity_survey.add_argument(
        "--countries",
        type=_survey_codes,
        default=list(config.COUNTRY_BY_CODE),
        help="comma separated codes, also of areas outside the map (AL, XK, …); default: the map's countries",
    )

    series_survey = energy.add_parser(
        "series-survey",
        help="list generation per type, load and day-ahead prices on ENTSO-E, by year "
        "(data/entsoe/series-survey.json)",
    )
    _data_dir(series_survey)
    series_survey.add_argument(
        "--countries",
        type=_survey_codes,
        required=True,
        help="comma separated codes, also of areas outside the map (AL, XK, …)",
    )

    exchange_survey = energy.add_parser(
        "exchange-survey",
        help="ask ENTSO-E for each border's physical flows under every candidate pair of areas "
        "(data/entsoe/exchange-survey.json)",
    )
    _data_dir(exchange_survey)
    exchange_survey.add_argument(
        "--countries",
        type=_survey_codes,
        default=[c.code for c in ENTSOE_COUNTRIES],
        help="borders touching these countries, also outside the map; default: those with an area",
    )

    for name, text in (
        ("capacity-fetch", "fetch installed capacity per type and year into data/entsoe/installed.json"),
        ("capacity-publish-r2", "publish data/entsoe/installed.json to Cloudflare R2"),
        ("capacity-publish-dir", "publish data/entsoe/installed.json to a local mirror"),
    ):
        step = energy.add_parser(name, help=text)
        _data_dir(step)
        if name == "capacity-fetch":
            step.add_argument(
                "--countries",
                type=_entsoe_countries,
                default=list(ENTSOE_COUNTRIES),
                help="comma separated codes, default: every country with an ENTSO-E area",
            )
        else:
            step.add_argument(
                "--allow-drop", action="store_true", help="publish even if a published year is missing"
            )
        if name == "capacity-publish-dir":
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")

    pull = energy.add_parser("pull", help="download the published yearly files (fresh machine)")
    _data_dir(pull)
    pull.add_argument("--baseline-url", required=True, help="public data URL")
    for name, text in (
        ("publish-r2", "publish to Cloudflare R2"),
        ("publish-dir", "publish to a local mirror"),
    ):
        step = energy.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--allow-drop", action="store_true", help="accept fewer covered days than published"
        )
        if name == "publish-dir":
            step.add_argument("--out", type=Path, required=True)

    live = groups.add_parser("live", help="cross-border flows and day-ahead prices (ENTSO-E)").add_subparsers(
        dest="step", required=True
    )
    for name, text in (
        ("fetch", "fetch the three-day window into data/live/current.json"),
        ("publish-r2", "publish data/live/current.json to Cloudflare R2"),
        ("publish-dir", "publish data/live/current.json to a local mirror"),
        ("days-fetch", "fetch the hours of the record days (from data/energy) into data/live/days"),
        ("days-publish-r2", "publish data/live/days to Cloudflare R2"),
        ("days-publish-dir", "publish data/live/days to a local mirror"),
    ):
        step = live.add_parser(name, help=text)
        _data_dir(step)
        if name.endswith("publish-dir"):
            step.add_argument("--out", type=Path, required=True)

    gas = groups.add_parser("gas", help="daily gas production entering the grid (ENTSOG)").add_subparsers(
        dest="step", required=True
    )
    for name, text in (
        ("fetch", f"fetch the last {entsog.DEFAULT_DAYS} gas days into data/live/gas.json"),
        ("publish-r2", "publish data/live/gas.json to Cloudflare R2"),
        ("publish-dir", "publish data/live/gas.json to a local mirror"),
    ):
        step = gas.add_parser(name, help=text)
        _data_dir(step)
        if name == "fetch":
            step.add_argument(
                "--days",
                type=_bounded_int(1, entsog.MAX_DAYS),
                default=entsog.DEFAULT_DAYS,
                help="gas days to fetch",
            )
        if name == "publish-dir":
            step.add_argument("--out", type=Path, required=True)
    gas_survey = gas.add_parser(
        "points",
        help="list the region's gas points on ENTSOG with their latest flows (data/gas/points.json)",
    )
    _data_dir(gas_survey)
    gas_survey.add_argument("--days", type=_bounded_int(1, 14), default=gas_points.DEFAULT_DAYS)
    for name, text in (
        ("flows-fetch", "fetch what entered and left the gas system each day into data/live/gasflows.json"),
        ("flows-publish-r2", "publish data/live/gasflows.json to Cloudflare R2"),
        ("flows-publish-dir", "publish data/live/gasflows.json to a local mirror"),
    ):
        step = gas.add_parser(name, help=text)
        _data_dir(step)
        if name == "flows-fetch":
            step.add_argument(
                "--days",
                type=_bounded_int(1, gas_flows.MAX_DAYS),
                default=gas_flows.DEFAULT_DAYS,
                help="gas days to fetch",
            )
        if name == "flows-publish-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        ("storage-fetch", "fetch the last days of gas storage from GIE AGSI into data/live/gasstorage.json"),
        ("storage-publish-r2", "publish data/live/gasstorage.json to Cloudflare R2"),
        ("storage-publish-dir", "publish data/live/gasstorage.json to a local mirror"),
    ):
        step = gas.add_parser(name, help=text)
        _data_dir(step)
        if name == "storage-fetch":
            step.add_argument(
                "--days", type=_bounded_int(1, agsi.MAX_DAYS), default=agsi.DEFAULT_DAYS, help="days to fetch"
            )
        if name == "storage-publish-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        ("storage-months-r2", "fetch month-end gas storage by country and publish it to Cloudflare R2"),
        ("storage-months-dir", "the same, into a local mirror"),
    ):
        step = gas.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--days",
            type=_bounded_int(1, storage_months.MAX_DAYS),
            default=storage_months.DEFAULT_DAYS,
            help="how many days back to read; default covers this month and the last",
        )
        if name == "storage-months-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        (
            "storage-days-r2",
            "fetch daily gas storage by country (two gas years) and publish it to Cloudflare R2",
        ),
        ("storage-days-dir", "the same, into a local mirror"),
    ):
        step = gas.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--days",
            type=_bounded_int(1, storage_days.MAX_DAYS),
            default=None,
            help="how many days back to read; by default two weeks, or the whole window when it is missing",
        )
        if name == "storage-days-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        ("lng-r2", "fetch the LNG terminals' days from GIE ALSI and publish them to Cloudflare R2"),
        ("lng-dir", "the same, into a local mirror"),
    ):
        step = gas.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--days",
            type=_bounded_int(1, lng.WINDOW_DAYS),
            default=None,
            help="how many days back to read; by default two weeks, or the whole window when it is missing",
        )
        if name == "lng-dir":
            step.add_argument("--out", type=Path, required=True)
    _data_dir(
        gas.add_parser(
            "storage-survey",
            help="list the region's gas storage on GIE AGSI with one day's figures",
        )
    )
    _data_dir(
        gas.add_parser(
            "lng-survey",
            help="list the region's LNG terminals on GIE ALSI with one day's row",
        )
    )

    hep = groups.add_parser(
        "hep", help="capacity for new connections in the distribution grid (HEP ODS)"
    ).add_subparsers(dest="step", required=True)
    for name, text in (
        ("fetch", "fetch the current release from kapaciteti.hep.hr into data/hep"),
        ("publish-r2", "publish data/hep to Cloudflare R2 (snapshot, history, areas, current)"),
        ("publish-dir", "publish data/hep to a local mirror"),
    ):
        step = hep.add_parser(name, help=text)
        _data_dir(step)
        if name.startswith("publish"):
            step.add_argument(
                "--allow-drop",
                action="store_true",
                help=f"publish even with more than {hep_capacity.MAX_DROP * 100:.0f} %% fewer substations",
            )
        if name == "publish-dir":
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")

    air = groups.add_parser(
        "air", help="air quality (EEA) and weather (Open-Meteo) of the pilot cities, not on the map yet"
    ).add_subparsers(dest="step", required=True)
    for name, text in (
        ("fetch", "download the cities' measurements and weather into data/air"),
        ("publish-r2", "publish data/air to Cloudflare R2"),
        ("publish-dir", "publish data/air to a local mirror"),
        ("now-fetch", "download the last seven days (EEA E2a, Open-Meteo GFS) into data/air/now.json"),
        ("now-publish-r2", "publish data/air/now.json, split by city, to Cloudflare R2"),
        ("now-publish-dir", "publish data/air/now.json, split by city, to a local mirror"),
    ):
        step = air.add_parser(name, help=text)
        _data_dir(step)
        if name.endswith("publish-dir"):
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")
        if name == "now-fetch":
            step.add_argument(
                "--kept-weather-url",
                default=None,
                help="public base URL of the data bucket: its weather stays when Open-Meteo gives none",
            )
        if name == "fetch":
            step.add_argument(
                "--kept-weather-url",
                default=None,
                help="public base URL of the data bucket: final ERA5 years kept there are not asked again",
            )

    geo = groups.add_parser(
        "geothermal", help="geothermal sites (overrides/geothermal.yaml) and heat-flow potential"
    ).add_subparsers(dest="step", required=True)
    for name, text in (
        ("fetch", "check the sites, download the heat-flow database and write data/geothermal"),
        ("publish-r2", "publish data/geothermal to Cloudflare R2"),
        ("publish-dir", "publish data/geothermal to a local mirror"),
    ):
        step = geo.add_parser(name, help=text)
        _data_dir(step)
        if name == "fetch":
            step.add_argument(
                "--sites",
                type=Path,
                default=Path("../overrides/geothermal.yaml"),
                help="curated sites (YAML)",
            )
        if name == "publish-dir":
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")

    images = groups.add_parser(
        "images", help="photographs of plants from Wikimedia Commons, copied into the bucket"
    ).add_subparsers(dest="step", required=True)
    images_update = images.add_parser("update", help="copy new photographs and publish their index")
    _data_dir(images_update)
    images_update.add_argument(
        "--baseline-url", required=True, help="public address of the published data (plants are read from it)"
    )
    images_update.add_argument(
        "--contact", default=None, help="where Wikimedia can reach the operator: the site's public address"
    )
    images_update.add_argument(
        "--out", type=Path, default=None, help="publish to this directory instead of R2"
    )
    images_update.add_argument("--allow-drop", action="store_true", help="accept a large drop in photographs")

    projected = groups.add_parser(
        "projections", help="five-year scenarios of capacity and production (Eurostat and dated projects)"
    ).add_subparsers(dest="step", required=True)
    for name, text in (
        ("fetch", "compute the scenarios into data/projections/5y.json"),
        ("publish-r2", "publish data/projections/5y.json to Cloudflare R2"),
        ("publish-dir", "publish data/projections/5y.json to a local mirror"),
    ):
        step = projected.add_parser(name, help=text)
        _data_dir(step)
        if name == "fetch":
            step.add_argument(
                "--baseline-url",
                required=True,
                help="public address of the published data (plants and battery capacity are read from it)",
            )
            step.add_argument(
                "--projects",
                type=Path,
                default=Path("../overrides/projects.yaml"),
                help="hand-kept dated projects (YAML)",
            )
        else:
            step.add_argument("--allow-drop", action="store_true", help="accept losing a published series")
        if name == "publish-dir":
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")

    eurostat = groups.add_parser(
        "eurostat", help="official share of energy from renewable sources (Eurostat nrg_ind_ren)"
    ).add_subparsers(dest="step", required=True)
    for name, text in (
        ("households-fetch", "fetch households' electricity use into data/eurostat/households.json"),
        ("households-publish-r2", "publish data/eurostat/households.json to Cloudflare R2"),
        ("households-publish-dir", "publish data/eurostat/households.json to a local mirror"),
    ):
        step = eurostat.add_parser(name, help=text)
        _data_dir(step)
        if name == "households-publish-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        ("solar-fetch", "fetch solar electricity per inhabitant into data/eurostat/solarcapita.json"),
        ("solar-publish-r2", "publish data/eurostat/solarcapita.json to Cloudflare R2"),
        ("solar-publish-dir", "publish data/eurostat/solarcapita.json to a local mirror"),
    ):
        step = eurostat.add_parser(name, help=text)
        _data_dir(step)
        if name == "solar-publish-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        (
            "geothermal-fetch",
            "fetch geothermal electricity, capacity and heat into data/eurostat/geothermal.json",
        ),
        ("geothermal-publish-r2", "publish data/eurostat/geothermal.json to Cloudflare R2"),
        ("geothermal-publish-dir", "publish data/eurostat/geothermal.json to a local mirror"),
    ):
        step = eurostat.add_parser(name, help=text)
        _data_dir(step)
        if name == "geothermal-publish-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        ("trade-fetch", "fetch imports and exports by partner into data/eurostat/trade.json"),
        ("trade-publish-r2", "publish data/eurostat/trade.json to Cloudflare R2"),
        ("trade-publish-dir", "publish data/eurostat/trade.json to a local mirror"),
    ):
        step = eurostat.add_parser(name, help=text)
        _data_dir(step)
        if name == "trade-publish-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        ("oil-stocks-fetch", "fetch oil stocks by country and month into data/eurostat/oil-stocks.json"),
        ("oil-stocks-publish-r2", "publish data/eurostat/oil-stocks.json to Cloudflare R2"),
        ("oil-stocks-publish-dir", "publish data/eurostat/oil-stocks.json to a local mirror"),
    ):
        step = eurostat.add_parser(name, help=text)
        _data_dir(step)
        if name == "oil-stocks-publish-dir":
            step.add_argument("--out", type=Path, required=True)
    for name, text in (
        ("fetch", "fetch the shares into data/eurostat/renewables.json"),
        ("publish-r2", "publish data/eurostat/renewables.json to Cloudflare R2"),
        ("publish-dir", "publish data/eurostat/renewables.json to a local mirror"),
    ):
        step = eurostat.add_parser(name, help=text)
        _data_dir(step)
        if name == "publish-dir":
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")
        if name != "fetch":
            step.add_argument(
                "--allow-drop",
                action="store_true",
                help="publish even if a published area or indicator lost its latest year",
            )

    solar = groups.add_parser(
        "solar", help="solar potential: expected yearly output of photovoltaics (Global Solar Atlas)"
    ).add_subparsers(dest="step", required=True)
    for name, text in (
        ("fetch", "download each country's raster archive into data/solar"),
        ("publish-r2", "build the picture and the values from data/solar and publish them to Cloudflare R2"),
        ("publish-dir", "the same, to a local mirror"),
    ):
        step = solar.add_parser(name, help=text)
        _data_dir(step)
        if name == "publish-dir":
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")
    for name, text in (
        (
            "home-r2",
            "read the daily shapes of sun (PVGIS) and of a household (HEP ODS) and publish them to R2",
        ),
        ("home-dir", "the same, to a local mirror"),
        ("planes-r2", "read what each roof plane yields (PVGIS) for every grid cell and publish them to R2"),
        ("planes-dir", "the same, to a local mirror"),
    ):
        step = solar.add_parser(name, help=text)
        _data_dir(step)
        step.add_argument(
            "--year", type=int, default=None, help="the year of HEP ODS's curve (default: this year)"
        )
        if name in ("home-dir", "planes-dir"):
            step.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")

    src = groups.add_parser("sources", help="source files kept in the data bucket").add_subparsers(
        dest="step", required=True
    )
    gem_up = src.add_parser("gem-upload", help="check a GEM tracker export and make it the build input")
    gem_up.add_argument("file", type=Path)
    gem_up.add_argument("--dir", type=Path, help="local bucket mirror instead of R2 (development)")
    gem_fetch = src.add_parser("gem-fetch", help="download the GEM export in use; prints its path")
    _data_dir(gem_fetch)
    gem_fetch.add_argument("--baseline-url", required=True, help="public data URL")
    em_up = src.add_parser(
        "emodnet-upload", help="store data/marine (from `marine fetch`) as the build input"
    )
    _data_dir(em_up)
    em_up.add_argument("--dir", type=Path, help="local bucket mirror instead of R2 (development)")
    em_fetch = src.add_parser("emodnet-fetch", help="unpack the stored EMODnet extract; prints its directory")
    _data_dir(em_fetch)
    em_fetch.add_argument("--baseline-url", required=True, help="public data URL")

    marine = groups.add_parser("marine", help="offshore data (EMODnet)").add_subparsers(
        dest="step", required=True
    )
    marine_fetch = marine.add_parser(
        "fetch", help="download EMODnet pipelines and wind farms into data/marine"
    )
    _data_dir(marine_fetch)

    cities = groups.add_parser(
        "cities", help="city energy inventories (Covenant of Mayors / JRC)"
    ).add_subparsers(dest="step", required=True)
    cities_download = cities.add_parser("download", help="download a release into data/cities")
    _data_dir(cities_download)
    cities_download.add_argument("--release", help="folder name, e.g. 2025_Sixth_release; default: newest")
    cities_inspect = cities.add_parser(
        "inspect", help="print sheet names and headers of a downloaded release"
    )
    _data_dir(cities_inspect)

    pub = groups.add_parser("publish", help="publish a build").add_subparsers(dest="step", required=True)
    r2 = pub.add_parser("r2", help="upload to Cloudflare R2 (credentials from R2_* environment variables)")
    _data_dir(r2)
    _build_arg(r2)
    r2.add_argument("--keep", type=int, default=publish.DEFAULT_KEEP, help="builds to keep in the bucket")
    local = pub.add_parser("dir", help="mirror the bucket layout into a local directory (development)")
    _data_dir(local)
    _build_arg(local)
    local.add_argument("--out", type=Path, required=True, help="target directory, e.g. ../web/.data")
    local.add_argument("--keep", type=int, default=publish.DEFAULT_KEEP)
    return root


def run(args: argparse.Namespace) -> None:
    if args.group == "sources" and args.step == "gem-upload":
        # the only command that works on a single file and needs no data directory
        target: publish.ObjectStore = (
            publish.DirectoryStore(args.dir) if args.dir else publish.R2Store.from_env()
        )
        print(sources.upload_gem(target, args.file, datetime.now(UTC)).key)
        return
    paths = config.Paths(args.data_dir)
    if args.group == "osm":
        if args.step in {"download", "run"}:
            pipeline.download(paths, args.countries)
        if args.step in {"build", "run"}:
            baseline = (
                pipeline.published_counts(args.baseline_url) if args.baseline_url else pipeline.LOCAL_BASELINE
            )
            print(
                pipeline.build(
                    paths,
                    args.countries,
                    allow_drop=args.allow_drop,
                    baseline=baseline,
                    gem=args.gem,
                    overrides=args.overrides,
                    marine=args.marine,
                    datacenter_list=args.datacenters,
                    chargers_by_hand=args.chargers,
                    cities=args.cities,
                    carried_cities=(
                        pipeline.published_cities(args.baseline_url, datetime.now(UTC))
                        if args.baseline_url and args.cities is None
                        else None
                    ),
                    union_projects=args.union_projects,
                    oil_sites_by_hand=args.oil_sites,
                    promises_by_hand=args.promises,
                    years_before=(
                        pipeline.published_planned_years(args.baseline_url) if args.baseline_url else None
                    ),
                )
            )
    elif args.group == "live" and args.step.startswith("days-"):
        days_dir = paths.root / "live" / "days"
        index_file = days_dir / "index.json"
        if args.step == "days-fetch":
            now = datetime.now(UTC)
            # the last days are still being reported: a record is only looked for before them
            day_records = live_records.records(
                energy_release.local_years(paths.root / "energy"), until=now.date() - timedelta(days=2)
            )
            if not day_records:
                raise BuildValidationError(
                    [f"no daily energy data under {paths.root / 'energy'}; run `energymap energy pull` first"]
                )
            fetched_days: list[date] = []
            with EntsoeClient.from_env() as client:
                for day in sorted({record.day for record in day_records}):
                    # a day pulled from the published data is history and is not asked for again
                    if live_records.kept_day(days_dir / f"{day.isoformat()}.json", day) is not None:
                        logger.info("record day already published", extra={"day": day.isoformat()})
                        fetched_days.append(day)
                        continue
                    # one day that ENTSO-E no longer has is left out; the others are still published
                    try:
                        day_document = live_records.collect_day(client, day)
                    except (EntsoeError, EntsoeParseError, energy_live.LiveDataError) as exc:
                        logger.warning(
                            "record day unavailable", extra={"day": day.isoformat(), "error": str(exc)}
                        )
                        continue
                    if not live_records.has_day(day_document, day):
                        logger.warning("record day has no data", extra={"day": day.isoformat()})
                        continue
                    write_json_atomic(days_dir / f"{day.isoformat()}.json", day_document, compact=True)
                    logger.info("record day fetched", extra={"day": day.isoformat()})
                    fetched_days.append(day)
            days_index = live_records.index_document(day_records, fetched_days, now)
            write_json_atomic(index_file, days_index)
            print(
                json.dumps(
                    {"days": [d["date"] for d in days_index["days"]], "missing": days_index["missing"]}
                )
            )
        else:
            if not index_file.exists():
                raise BuildValidationError([f"{index_file} not found; run `energymap live days-fetch` first"])
            days_index = read_json(index_file)
            days_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "days-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            live_records.publish_days(
                days_store,
                days_index,
                {d["date"]: read_json(days_dir / f"{d['date']}.json") for d in days_index["days"]},
            )
    elif args.group == "live":
        target_file = paths.root / "live" / "current.json"
        if args.step == "fetch":
            with EntsoeClient.from_env() as client:
                document = energy_live.collect(client, datetime.now(UTC))
            energy_live.validate(document)
            write_json_atomic(target_file, document)
            gaps = energy_live.report_price_gaps(document, datetime.now(UTC))
            print(json.dumps({**document["missing"], "priceGaps": gaps}, sort_keys=True))
        else:
            if not target_file.exists():
                raise BuildValidationError([f"{target_file} not found; run `energymap live fetch` first"])
            live_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            energy_live.publish_live(live_store, read_json(target_file))
    elif args.group == "gas" and args.step in ("storage-fetch", "storage-publish-r2", "storage-publish-dir"):
        storage_file = paths.root / "live" / "gasstorage.json"
        if args.step == "storage-fetch":
            with make_client() as client:
                stored = agsi.collect(client, datetime.now(UTC), config.SCOPE_CODES, days=args.days)
            agsi.validate(stored, datetime.now(UTC).date())
            write_json_atomic(storage_file, stored)
            print(json.dumps(stored["missing"], sort_keys=True))
        else:
            if not storage_file.exists():
                raise BuildValidationError(
                    [f"{storage_file} not found; run `energymap gas storage-fetch` first"]
                )
            storage_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "storage-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            agsi.publish_storage(storage_store, read_json(storage_file), datetime.now(UTC).date())
    elif args.group == "gas" and args.step.startswith("storage-months"):
        months_store: publish.ObjectStore = (
            publish.R2Store.from_env()
            if args.step == "storage-months-r2"
            else publish.DirectoryStore(args.out)
        )
        with make_client() as client:
            months_document = storage_months.publish_months(
                months_store, client, config.SCOPE_CODES, args.days, datetime.now(UTC)
            )
        print(json.dumps({c: len(e["months"]) for c, e in months_document["countries"].items()}))
    elif args.group == "gas" and args.step.startswith("storage-days"):
        storage_days_store: publish.ObjectStore = (
            publish.R2Store.from_env() if args.step == "storage-days-r2" else publish.DirectoryStore(args.out)
        )
        with make_client() as client:
            days_document = storage_days.publish_days(
                storage_days_store, client, config.SCOPE_CODES, datetime.now(UTC), args.days
            )
        print(json.dumps({"days": len(days_document.days), "countries": sorted(days_document.countries)}))
    elif args.group == "gas" and args.step in ("lng-r2", "lng-dir"):
        lng_store: publish.ObjectStore = (
            publish.R2Store.from_env() if args.step == "lng-r2" else publish.DirectoryStore(args.out)
        )
        with make_client() as client:
            lng_document = lng.publish_lng(
                lng_store, client, config.SCOPE_CODES, datetime.now(UTC), args.days
            )
        print(
            json.dumps({"days": len(lng_document.days), "terminals": [t.id for t in lng_document.terminals]})
        )
    elif args.group == "gas" and args.step == "storage-survey":
        with make_client() as client:
            storage = agsi.survey(client, datetime.now(UTC), config.SCOPE_CODES)
        write_json_atomic(paths.root / "gas" / "storage-survey.json", storage)
        print(agsi.markdown(storage), end="")
    elif args.group == "gas" and args.step == "lng-survey":
        with make_client() as client:
            terminals = alsi.survey(client, datetime.now(UTC), config.SCOPE_CODES)
        write_json_atomic(paths.root / "gas" / "lng-survey.json", terminals)
        print(alsi.markdown(terminals), end="")
    elif args.group == "gas" and args.step.startswith("flows-"):
        flows_file = paths.root / "live" / "gasflows.json"
        if args.step == "flows-fetch":
            with make_client() as client:
                balance = gas_flows.collect(client, datetime.now(UTC), days=args.days)
            gas_flows.validate(balance)
            write_json_atomic(flows_file, balance.model_dump(mode="json", by_alias=True))
            print(json.dumps({"countries": sorted(balance.countries), "missing": balance.missing}))
        else:
            if not flows_file.exists():
                raise BuildValidationError([f"{flows_file} not found; run `energymap gas flows-fetch` first"])
            flows_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "flows-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            gas_flows.publish_flows(flows_store, gas_flows.parse(read_json(flows_file)))
    elif args.group == "gas" and args.step == "points":
        with make_client() as client:
            survey = gas_points.survey(client, datetime.now(UTC), config.SCOPE_CODES, days=args.days)
        write_json_atomic(paths.root / "gas" / "points.json", survey)
        print(gas_points.markdown(survey), end="")
    elif args.group == "gas":
        gas_file = paths.root / "live" / "gas.json"
        if args.step == "fetch":
            with make_client() as client:
                document = entsog.collect(client, datetime.now(UTC), config.SCOPE_CODES, days=args.days)
            entsog.validate(document)
            write_json_atomic(gas_file, document)
            print(json.dumps(document["missing"], sort_keys=True))
        else:
            if not gas_file.exists():
                raise BuildValidationError([f"{gas_file} not found; run `energymap gas fetch` first"])
            gas_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            entsog.publish_gas(gas_store, read_json(gas_file))
    elif args.group == "hep":
        hep_dir = paths.root / "hep"
        current_file, regions_file = hep_dir / "current.json", hep_dir / "regions.geojson"
        if args.step == "fetch":
            with make_client() as client:
                document, regions = hep_capacity.collect(client, datetime.now(UTC))
            hep_capacity.validate(document)
            write_json_atomic(regions_file, regions, compact=True)
            write_json_atomic(current_file, document)
            print(
                json.dumps({"dataVersion": document["dataVersion"], **document["problems"]}, sort_keys=True)
            )
        else:
            missing = [str(f) for f in (current_file, regions_file) if not f.exists()]
            if missing:
                problem = f"{', '.join(missing)} not found; run `energymap hep fetch` first"
                raise BuildValidationError([problem])
            hep_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            result = hep_capacity.publish_capacity(
                hep_store, read_json(current_file), read_json(regions_file), allow_drop=args.allow_drop
            )
            print(
                json.dumps(
                    {"changed": result.changed, "snapshot": result.snapshot, "snapshots": result.snapshots}
                )
            )
    elif args.group == "air":
        now_file = paths.root / air_now.NOW_KEY
        if args.step == "now-fetch":
            with make_client() as client:
                now_doc, now_report = air_now.collect_now(
                    client,
                    extra=air_now.extra_sources(os.environ.get("AIR_EXTRA_SOURCES")),
                    openaq_key=os.environ.get("OPENAQ_API_KEY") or None,
                    kept_base=args.kept_weather_url or None,
                )
            write_json_atomic(now_file, now_doc, compact=True)
            print(json.dumps({"cities": now_report}))
        elif args.step in ("now-publish-r2", "now-publish-dir"):
            now_store: publish.ObjectStore
            if args.step == "now-publish-r2":
                now_store = publish.R2Store.from_env()
            else:
                now_store = publish.DirectoryStore(args.out)
            air_now.publish_now(now_store, read_json(now_file))
        elif args.step == "fetch":
            with make_client() as client:
                collected = air_publish.collect(client, kept_base=args.kept_weather_url or None)
            air_publish.write_local(paths.root, collected.files)
            # Markdown: the workflow appends it to the run's summary page
            print(air_publish.collect_summary(collected))
        else:
            air_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            air_published = air_publish.publish_air(air_store, air_publish.read_local(paths.root))
            print(air_publish.publish_summary(air_published))
    elif args.group == "geothermal":
        geo_file = paths.root / "geothermal" / "current.json"
        if args.step == "fetch":
            with make_client() as client:
                geo_doc = geothermal_publish.collect(client, args.sites, paths, datetime.now(UTC))
            geothermal_publish.validate(geo_doc)
            write_json_atomic(geo_file, geo_doc, compact=True)
            flow = geo_doc["heatFlow"]
            print(
                json.dumps(
                    {"sites": len(geo_doc["sites"]), "points": flow["points"], "cells": len(flow["cells"])}
                )
            )
        else:
            if not geo_file.exists():
                raise BuildValidationError([f"{geo_file} not found; run `energymap geothermal fetch` first"])
            geo_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            geothermal_publish.publish_geothermal(geo_store, read_json(geo_file))
    elif args.group == "projections":
        projections_file = paths.root / "projections" / "5y.json"
        if args.step == "fetch":
            kept = projections.load_kept(args.projects)
            with make_client() as client:
                published = fetch_published(client, args.baseline_url)
                if published is None:
                    raise BuildValidationError([f"nothing is published at {args.baseline_url}"])
                response = client.get(published.url("energy/capacity.json"))
                if response.status_code != 200:
                    raise BaselineError(f"energy/capacity.json returned HTTP {response.status_code}")
                scenarios = projections.projections_document(
                    projections.fetch_eurostat(client, projections.CAPACITY, projections.CAPACITY_FIXED),
                    projections.fetch_eurostat(client, projections.GENERATION, projections.GENERATION_FIXED),
                    response.json(),
                    iter_layer(client, published, "plants"),
                    kept,
                    published.build_id,
                    datetime.now(UTC),
                )
            write_json_atomic(projections_file, projections.dump(scenarios), compact=True)
            print(json.dumps(projections.summary(scenarios)))
        else:
            if not projections_file.exists():
                raise BuildValidationError(
                    [f"{projections_file} not found; run `energymap projections fetch` first"]
                )
            projections_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            projections.publish_projections(
                projections_store, projections.parse(read_json(projections_file)), allow_drop=args.allow_drop
            )
    elif args.group == "images":
        images_store: publish.ObjectStore = (
            publish.DirectoryStore(args.out) if args.out is not None else publish.R2Store.from_env()
        )
        headers = {"User-Agent": wikimedia.user_agent(args.contact)}
        with httpx.Client(timeout=60.0, headers=headers, follow_redirects=True) as client:
            published = fetch_published(client, args.baseline_url)
            if published is None:
                raise BuildValidationError([f"nothing is published at {args.baseline_url}"])
            assets = {
                str(feature["properties"]["id"]): str(feature["properties"]["wikidata"])
                for feature in iter_layer(client, published, "plants")
                if feature.get("properties", {}).get("wikidata")
            }
            index = wikimedia.update(
                images_store, assets, client, datetime.now(UTC), allow_drop=args.allow_drop
            )
        print(json.dumps({"plantsWithWikidata": len(assets), "photographs": len(index["images"])}))
    elif args.group == "solar" and args.step.startswith("home-"):
        home_now = datetime.now(UTC)
        home_year = args.year if args.year is not None else home_now.year
        with make_client() as client:
            # PVGIS allows 30 calls a second; a short pause keeps well under it
            home_sun = solar_home.collect_sun(client, home_year, pause=lambda: time.sleep(0.2))
            home_household = solar_home.fetch_household(client, home_year)
        home_store: publish.ObjectStore = (
            publish.R2Store.from_env() if args.step == "home-r2" else publish.DirectoryStore(args.out)
        )
        print(
            json.dumps(
                solar_home.publish_home(home_store, solar_home.build(home_sun, home_household, home_now))
            )
        )
    elif args.group == "solar" and args.step.startswith("planes-"):
        planes_now = datetime.now(UTC)
        planes_year = args.year if args.year is not None else planes_now.year
        with make_client() as client:
            # about 33 calls a cell; PVGIS allows 30 a second, a short pause keeps well under it
            planes_cells = solar_planes.collect(client, planes_year, pause=lambda: time.sleep(0.2))
        planes_store: publish.ObjectStore = (
            publish.R2Store.from_env() if args.step == "planes-r2" else publish.DirectoryStore(args.out)
        )
        print(
            json.dumps(solar_planes.publish(planes_store, solar_planes.documents(planes_cells, planes_now)))
        )
    elif args.group == "solar":
        solar_dir = paths.root / "solar"
        if args.step == "fetch":
            with make_client() as client:
                fetched = solar_download.fetch(client, solar_dir)
            print(
                json.dumps({"archives": len(fetched), "bytes": sum(path.stat().st_size for path in fetched)})
            )
        else:
            archives = sorted(solar_dir.glob("*.zip"))
            if not archives:
                raise BuildValidationError([f"no archives in {solar_dir}; run `energymap solar fetch` first"])
            solar_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            solar_document, solar_image = solar_potential.build(
                [solar_potential.read_archive(path) for path in archives], datetime.now(UTC)
            )
            solar_published = solar_potential.publish_solar(solar_store, solar_document, solar_image)
            print(
                json.dumps(
                    {
                        "image": solar_published["image"],
                        "bytes": len(solar_image),
                        "countries": solar_published["countries"],
                        "min": solar_published["min"],
                        "max": solar_published["max"],
                    }
                )
            )
    elif args.group == "eurostat" and args.step.startswith("households-"):
        households_file = paths.root / "eurostat" / "households.json"
        if args.step == "households-fetch":
            with make_client() as client:
                households = eurostat_households.collect(client, datetime.now(UTC))
            eurostat_households.validate(households)
            write_json_atomic(households_file, households, compact=True)
            print(
                json.dumps(
                    {
                        "lastYear": eurostat_households.last_year(households),
                        "missing": households["missing"],
                    }
                )
            )
        else:
            if not households_file.exists():
                raise BuildValidationError(
                    [f"{households_file} not found; run `energymap eurostat households-fetch` first"]
                )
            households_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "households-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            eurostat_households.publish_households(households_store, read_json(households_file))
    elif args.group == "eurostat" and args.step.startswith("solar-"):
        solar_file = paths.root / "eurostat" / "solarcapita.json"
        if args.step == "solar-fetch":
            with make_client() as client:
                solar_capita = eurostat_solar.collect(client, datetime.now(UTC))
            write_json_atomic(solar_file, eurostat_solar.dump(solar_capita), compact=True)
            print(
                json.dumps(
                    {
                        "year": solar_capita.year,
                        "kwhPerPerson": {
                            geo: years[-1].kwh_per_person
                            for geo, years in solar_capita.countries.items()
                            if years[-1].year == solar_capita.year
                        },
                        "behind": {geo: solar_capita.countries[geo][-1].year for geo in solar_capita.behind},
                    }
                )
            )
        else:
            if not solar_file.exists():
                raise BuildValidationError(
                    [f"{solar_file} not found; run `energymap eurostat solar-fetch` first"]
                )
            capita_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "solar-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            eurostat_solar.publish_solar_capita(capita_store, eurostat_solar.parse(read_json(solar_file)))
    elif args.group == "eurostat" and args.step.startswith("geothermal-"):
        geothermal_file = paths.root / "eurostat" / "geothermal.json"
        if args.step == "geothermal-fetch":
            with make_client() as client:
                geothermal_stats = eurostat_geothermal.collect(client, datetime.now(UTC))
            write_json_atomic(geothermal_file, eurostat_geothermal.dump(geothermal_stats), compact=True)
            latest = {geo: years[-1] for geo, years in geothermal_stats.countries.items()}
            print(
                json.dumps(
                    {
                        "year": geothermal_stats.year,
                        "gwh": {geo: last.gwh for geo, last in latest.items() if last.gwh > 0},
                        "mw": {geo: last.mw for geo, last in latest.items() if last.mw > 0},
                        "heatTj": {geo: last.heat_tj for geo, last in latest.items() if last.heat_tj > 0},
                        "behind": {geo: latest[geo].year for geo in geothermal_stats.behind},
                    }
                )
            )
        else:
            if not geothermal_file.exists():
                raise BuildValidationError(
                    [f"{geothermal_file} not found; run `energymap eurostat geothermal-fetch` first"]
                )
            geothermal_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "geothermal-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            eurostat_geothermal.publish_geothermal(
                geothermal_store, eurostat_geothermal.parse(read_json(geothermal_file))
            )
    elif args.group == "eurostat" and args.step.startswith("trade-"):
        trade_file = paths.root / "eurostat" / "trade.json"
        if args.step == "trade-fetch":
            with make_client() as client:
                trade_document = eurostat_trade.collect(client, datetime.now(UTC))
            write_json_atomic(trade_file, eurostat_trade.dump(trade_document), compact=True)
            print(json.dumps(eurostat_trade.summary(trade_document), ensure_ascii=False))
        else:
            if not trade_file.exists():
                raise BuildValidationError(
                    [f"{trade_file} not found; run `energymap eurostat trade-fetch` first"]
                )
            trade_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "trade-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            eurostat_trade.publish_trade(trade_store, eurostat_trade.parse(read_json(trade_file)))
    elif args.group == "eurostat" and args.step.startswith("oil-stocks-"):
        oil_file = paths.root / "eurostat" / "oil-stocks.json"
        if args.step == "oil-stocks-fetch":
            with make_client() as client:
                oil_stocks = eurostat_oil.collect(client, datetime.now(UTC))
            write_json_atomic(oil_file, eurostat_oil.dump(oil_stocks), compact=True)
            print(json.dumps(eurostat_oil.summary(oil_stocks), ensure_ascii=False))
        else:
            if not oil_file.exists():
                raise BuildValidationError(
                    [f"{oil_file} not found; run `energymap eurostat oil-stocks-fetch` first"]
                )
            oil_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "oil-stocks-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            eurostat_oil.publish_oil_stocks(oil_store, eurostat_oil.parse(read_json(oil_file)))
    elif args.group == "eurostat":
        shares_file = paths.root / "eurostat" / "renewables.json"
        if args.step == "fetch":
            with make_client() as client:
                shares = eurostat_renewables.collect(client, datetime.now(UTC))
            eurostat_renewables.validate(shares)
            write_json_atomic(shares_file, shares, compact=True)
            print(
                json.dumps({"lastYear": eurostat_renewables.last_year(shares), "missing": shares["missing"]})
            )
        else:
            if not shares_file.exists():
                raise BuildValidationError([f"{shares_file} not found; run `energymap eurostat fetch` first"])
            shares_store: publish.ObjectStore = (
                publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
            )
            shares_changed = eurostat_renewables.publish_renewables(
                shares_store, read_json(shares_file), allow_drop=args.allow_drop
            )
            print(json.dumps({"changed": shares_changed}))
    elif args.group == "energy" and args.step == "exchange-survey":
        survey_now = datetime.now(UTC)
        with make_client() as eurostat_client:
            reference = energy_exchange.eurostat_reference(eurostat_client, survey_now)
        with EntsoeClient.from_env() as client:
            exchange_document = energy_exchange.survey(client, survey_now, args.countries, reference)
        write_json_atomic(paths.root / "entsoe" / "exchange-survey.json", exchange_document)
        print(energy_exchange.markdown(exchange_document), end="")
    elif args.group == "energy" and args.step == "capacity-survey":
        with EntsoeClient.from_env() as client:
            capacity_document = energy_capacity.survey(client, datetime.now(UTC), args.countries)
        write_json_atomic(paths.root / "entsoe" / "capacity.json", capacity_document)
        print(energy_capacity.markdown(capacity_document), end="")
    elif args.group == "energy" and args.step == "series-survey":
        with EntsoeClient.from_env() as client:
            series_document = energy_series_survey.survey(
                client, datetime.now(UTC), {code: energy_exchange.area_of(code) for code in args.countries}
            )
        write_json_atomic(paths.root / "entsoe" / "series-survey.json", series_document)
        print(energy_series_survey.markdown(series_document), end="")
    elif args.group == "energy" and args.step.startswith("capacity-"):
        installed_file = paths.root / "entsoe" / "installed.json"
        if args.step == "capacity-fetch":
            with EntsoeClient.from_env() as client:
                installed = energy_installed.collect(
                    client, datetime.now(UTC), [c.code for c in args.countries]
                )
            write_json_atomic(installed_file, energy_installed.dump(installed), compact=True)
            print(
                json.dumps(
                    {
                        "year": installed.year,
                        "totalMw": {code: years[-1].total for code, years in installed.countries.items()},
                        "lastYear": {code: years[-1].year for code, years in installed.countries.items()},
                        "withheld": [f"{w.country} {w.year}: {w.reason}" for w in installed.withheld],
                    }
                )
            )
        else:
            if not installed_file.exists():
                raise BuildValidationError(
                    [f"{installed_file} not found; run `energymap energy capacity-fetch` first"]
                )
            installed_store: publish.ObjectStore = (
                publish.R2Store.from_env()
                if args.step == "capacity-publish-r2"
                else publish.DirectoryStore(args.out)
            )
            installed_changed = energy_installed.publish_installed(
                installed_store,
                energy_installed.parse(read_json(installed_file)),
                allow_drop=args.allow_drop,
            )
            print(json.dumps({"changed": installed_changed}))
    elif args.group == "energy" and args.step == "pull":
        with make_client() as client:
            print(json.dumps(energy_release.pull(client, args.baseline_url, paths.root / "energy")))
    elif args.group == "energy" and args.step.startswith("prices"):
        now = datetime.now(UTC)
        price_store: publish.ObjectStore = (
            publish.R2Store.from_env() if args.step == "prices-r2" else publish.DirectoryStore(args.out)
        )
        with EntsoeClient.from_env() as client:
            price_document = energy_prices.publish_prices(
                price_store,
                client,
                energy_prices.months_back(now.astimezone(ENERGY_TZ).date(), args.months),
                now,
            )
        price_zones = price_document["zones"]
        print(json.dumps({country: sorted(zone["months"]) for country, zone in price_zones.items()}))
    elif args.group == "energy" and args.step.startswith("exchange-") and args.step != "exchange-survey":
        now = datetime.now(UTC)
        exchange_store: publish.ObjectStore = (
            publish.R2Store.from_env() if args.step == "exchange-r2" else publish.DirectoryStore(args.out)
        )
        chosen = {country.code for country in args.countries}
        with EntsoeClient.from_env() as client:
            exchange_document = energy_exchange_months.publish_exchange(
                exchange_store,
                client,
                energy_exchange_months.months_back(now.astimezone(ENERGY_TZ).date(), args.months),
                now,
                [border for border in energy_exchange_months.BORDERS if chosen & set(border)],
            )
        print(
            json.dumps({"months": len(exchange_document["months"]), "last": exchange_document["months"][-1]})
        )
    elif args.group == "energy" and args.step.startswith("publish"):
        target_store: publish.ObjectStore = (
            publish.R2Store.from_env() if args.step == "publish-r2" else publish.DirectoryStore(args.out)
        )
        pointer = energy_release.release(
            target_store, paths.root / "energy", datetime.now(UTC), allow_drop=args.allow_drop
        )
        print(pointer["updatedAt"])
        # what is usual for each country, from the same daily files; too little data leaves the published one
        try:
            energy_usual.publish_usual(
                target_store, energy_release.local_years(paths.root / "energy"), datetime.now(UTC)
            )
        except energy_usual.UsualDataError as exc:
            logger.warning("usual renewable share not published", extra={"error": str(exc)})
    elif args.group == "energy":
        now = datetime.now(UTC)
        if args.step == "fetch":
            last = args.to_year or now.astimezone(ENERGY_TZ).year
            if args.from_year > last:
                raise BuildValidationError([f"--from-year {args.from_year} is after {last}"])
            start = datetime(args.from_year, 1, 1, tzinfo=ENERGY_TZ)
            end = min(datetime(last + 1, 1, 1, tzinfo=ENERGY_TZ), now)
        else:
            end = now
            start = (now - timedelta(days=args.days)).astimezone(ENERGY_TZ)
            start = start.replace(hour=0, minute=0, second=0, microsecond=0)
        with EntsoeClient.from_env() as client:
            changed = energy_fetch.update(
                client, paths.root / "energy", [c.code for c in args.countries], start, end
            )
        print(json.dumps(changed, sort_keys=True))
    elif args.group == "cities" and args.step == "download":
        with make_client() as client:
            release = cities_read.download(
                client, paths.root / "cities", args.release, datetime.now(UTC).isoformat()
            )
        print(json.dumps({"release": release.release, "files": sorted(release.files)}, sort_keys=True))
    elif args.group == "cities":
        for kind in cities_read.FILE_PREFIXES:
            file = paths.root / "cities" / f"{kind}.xlsx"
            if file.exists():
                print(json.dumps({kind: cities_read.inspect(file)}, ensure_ascii=False, indent=2))
    elif args.group == "marine":
        with make_client() as client:
            counts = emodnet.download(client, paths.root / "marine", datetime.now(UTC))
        print(json.dumps(counts, sort_keys=True))
    elif args.group == "sources" and args.step == "emodnet-upload":
        emodnet_store: publish.ObjectStore = (
            publish.DirectoryStore(args.dir) if args.dir else publish.R2Store.from_env()
        )
        print(sources.upload_emodnet(emodnet_store, paths.root / "marine", datetime.now(UTC)))
    elif args.group == "sources" and args.step == "emodnet-fetch":
        with make_client() as client:
            found_dir = sources.fetch_emodnet(client, args.baseline_url, paths.root / "marine")
        print(found_dir or "")
    elif args.group == "sources":
        with make_client() as client:
            found = sources.fetch_gem(client, args.baseline_url, paths.root / "sources")
        print(found or "")
    elif args.group == "diff":
        build_dir = pipeline.resolve_build(paths.out, args.build)
        text = diff.to_markdown(pipeline.write_diff(build_dir, args.baseline_url))
        if args.summary:
            with args.summary.open("a", encoding="utf-8") as handle:
                handle.write(text)
        else:
            print(text, end="")
    elif args.group == "capacity-check":
        build_dir = pipeline.resolve_build(paths.out, args.build)
        with make_client() as client:
            published = fetch_published(client, args.baseline_url)
            if published is None:
                raise BaselineError(f"nothing is published at {args.baseline_url}")
            response = client.get(published.url(energy_installed.KEY))
            if response.status_code != 200:
                raise BaselineError(f"{energy_installed.KEY} returned HTTP {response.status_code}")
            before = capacity_check.map_sums(iter_layer(client, published, "plants"))
        rows = capacity_check.excesses(
            capacity_check.map_sums(iter_local_layer(build_dir, "plants")),
            before,
            energy_installed.parse(response.json()).countries,
        )
        text = capacity_check.to_markdown(rows)
        if args.summary:
            with args.summary.open("a", encoding="utf-8") as handle:
                handle.write(text)
        else:
            print(text, end="")
        for line in capacity_check.github_warnings(rows):
            print(line)
    elif args.group == "doubles-check":
        # a build without GEM has nothing to compare, and no report
        report = pipeline.resolve_build(paths.out, args.build) / "conflation.json"
        suspects = read_json(report)["suspectedDoubles"] if report.is_file() else []
        text = doubles_check.to_markdown(suspects)
        if args.issue:
            args.issue.write_text(text if suspects else "", encoding="utf-8")
        if args.summary:
            with args.summary.open("a", encoding="utf-8") as handle:
                handle.write(text)
        else:
            print(text, end="")
    elif args.group == "tiles":
        build_dir = pipeline.resolve_build(paths.out, args.build)
        for info in tiles.build_tiles(build_dir, args.tippecanoe).values():
            print(build_dir / info.file)
    elif args.group == "publish":
        build_dir = pipeline.resolve_build(paths.out, args.build)
        store: publish.ObjectStore
        if args.step == "r2":
            store = publish.R2Store.from_env()
        else:
            args.out.mkdir(parents=True, exist_ok=True)
            store = publish.DirectoryStore(args.out)
        print(publish.publish_build(store, build_dir, keep=args.keep).build_id)


def main(argv: Sequence[str] | None = None) -> int:
    args = parser().parse_args(argv)
    log.configure(args.log_level)
    try:
        run(args)
    except BuildValidationError as exc:
        logger.error("build rejected", extra={"problems": exc.problems})
        return EXIT_REJECTED
    except (
        DownloadError,
        BaselineError,
        GemFormatError,
        OverridesError,
        cities_read.CitiesFormatError,
        cities_read.CitiesDownloadError,
        sources.SourceError,
        emodnet.EmodnetError,
        EntsoeError,
        EntsoeParseError,
        EnergyDataError,
        energy_release.EnergyReleaseError,
        energy_live.LiveDataError,
        entsog.EntsogError,
        agsi.AgsiError,
        agsi.StorageDataError,
        entsog.GasDataError,
        gas_flows.FlowDataError,
        GeothermalDataError,
        AirDataError,
        projections.ProjectionsDataError,
        hep_capacity.HepSourceError,
        hep_capacity.HepDataError,
        eurostat_renewables.EurostatSourceError,
        eurostat_renewables.EurostatDataError,
        energy_installed.InstalledDataError,
        wikimedia.ImagesError,
        solar_potential.SolarDataError,
        solar_home.HomeDataError,
        solar_planes.PlanesDataError,
        CountryDataError,
        tiles.TilesError,
        publish.PublishError,
        httpx.HTTPError,
        BotoCoreError,
        ClientError,
        ValidationError,
        OSError,
    ) as exc:
        logger.exception("pipeline failed", extra={"error_type": type(exc).__name__})
        return EXIT_FAILED
    return EXIT_OK


if __name__ == "__main__":
    sys.exit(main())
