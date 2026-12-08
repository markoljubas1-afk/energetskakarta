"""The ENTSO-E survey of generation, load and prices per area and year (Faza AX, step AX-0)."""

from __future__ import annotations

import argparse
import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from energymap import cli, config
from energymap.entsoe import series_survey
from energymap.entsoe.client import AREAS, EntsoeClient, EntsoeError, NoData
from energymap.entsoe.exchange import OUTSIDE, area_of
from energymap.entsoe.parse import Interval, Series

NOW = datetime(2017, 3, 1, tzinfo=UTC)
ALBANIA = area_of("AL")


def hourly(
    start: datetime, values: list[float], psr: str | None = None, *, consumption: bool = False
) -> Series:
    step = timedelta(hours=1)
    intervals = tuple(Interval(start + i * step, start + (i + 1) * step, v) for i, v in enumerate(values))
    return Series(psr, consumption, intervals)


class FakePlatform:
    """Albania: generation from 2016 (hydro, and pumping that is not generation), its load in 2016 split over
    two repeated series, prices only in 2017, and a failing load request for 2017."""

    def __init__(self) -> None:
        self.asked: list[tuple[str, str, datetime, datetime]] = []

    def generation(self, area: str, start: datetime, end: datetime) -> list[Series]:
        self.asked.append(("generation", area, start, end))
        if start.year < 2016:
            raise NoData("no matching data")
        return [hourly(start, [500.0, 700.0], "B12"), hourly(start, [80.0], "B10", consumption=True)]

    def load(self, area: str, start: datetime, end: datetime) -> list[Series]:
        self.asked.append(("load", area, start, end))
        if start.year == 2017:
            raise EntsoeError("HTTP 503 after 4 attempts")
        if start.year < 2016:
            raise NoData("no matching data")
        first = hourly(start, [900.0, 1100.0])
        return [first, first]  # the platform repeats a period: counted once

    def prices(self, zone: str, start: datetime, end: datetime) -> list[Series]:
        self.asked.append(("prices", zone, start, end))
        if start.year < 2017:
            raise NoData("no matching data")
        return [hourly(start, [40.0, -5.0, 120.0])]


def test_each_year_is_asked_once_per_item_and_summarised() -> None:
    platform = FakePlatform()
    result = series_survey.survey(platform, NOW, {"AL": ALBANIA})
    assert result["years"] == [2015, 2016, 2017]
    albania = result["countries"]["AL"]
    assert albania["eic"] == ALBANIA
    # pumping is consumption, not generation
    assert albania["generation"]["years"]["2016"] == {"gwh": {"B12": 1.2}, "hours": {"B12": 2.0}}
    assert albania["generation"]["noData"] == [2015]
    # a period the platform repeats is counted once
    assert albania["load"]["years"]["2016"] == {"gwh": 2.0, "hours": 2.0}
    assert albania["load"]["errors"] == {"2017": "HTTP 503 after 4 attempts"}
    assert albania["prices"]["years"] == {"2017": {"hours": 3.0, "mean": 51.67, "min": -5.0, "max": 120.0}}
    assert albania["prices"]["noData"] == [2015, 2016]
    assert len(platform.asked) == 9  # three items, three years
    # the running year ends now, not on 1 January of the next
    assert {(item, end) for item, _, start, end in platform.asked if start.year == 2017} == {
        ("generation", NOW),
        ("load", NOW),
        ("prices", NOW),
    }


def test_the_tables_name_what_is_missing() -> None:
    table = series_survey.markdown(series_survey.survey(FakePlatform(), NOW, {"AL": ALBANIA}))
    assert f"### AL · `{ALBANIA}`" in table
    assert "| 2016 | 1 | Hydro reservoir 1 (2 h) |" in table
    assert "Potrošnja: Greška 2017: HTTP 503 after 4 attempts" in table
    assert "Cijene: Bez podataka za godine: 2015, 2016." in table
    assert "| 2016 | 2 | 2 | — | — | — | — |" in table
    assert "| 2017 | — | — | 3 | 51.67 | -5.00 | 120.00 |" in table


def test_an_area_is_found_in_scope_or_outside_the_map() -> None:
    assert area_of("HR") == AREAS["HR"]
    assert area_of("XK") == AREAS["XK"]  # inside the map since AX-2
    assert area_of("MK") == OUTSIDE["MK"]
    with pytest.raises(KeyError):
        area_of("DE")  # Germany answers under several codes; no single area


def test_survey_codes_take_areas_outside_the_map_but_nothing_else() -> None:
    assert cli._survey_codes("al, xk,RS,AL") == ["AL", "XK", "RS"]
    with pytest.raises(argparse.ArgumentTypeError, match="ZZ"):
        cli._survey_codes("AL,ZZ")
    # every other command takes only the map's countries
    with pytest.raises(argparse.ArgumentTypeError, match="ZZ"):
        cli._countries("ZZ")


def test_entsoe_commands_ask_only_for_countries_with_an_entsoe_area(monkeypatch: pytest.MonkeyPatch) -> None:
    """A country joins the map's other sources first and ENTSO-E when its areas are set (Albania and Kosovo:
    AX-1, then AX-2): until then the daily jobs, which run without --countries, must not ask for it."""
    assert [c.code for c in cli.ENTSOE_COUNTRIES] == [c.code for c in config.COUNTRIES]  # all ten since AX-2
    monkeypatch.delitem(AREAS, "XK")  # the dict the CLI checks against
    with pytest.raises(argparse.ArgumentTypeError, match="no ENTSO-E area yet for XK"):
        cli._entsoe_countries("HR,XK")
    monkeypatch.undo()
    parser = cli.parser()
    for command in (
        ["energy", "fetch", "--from-year", "2024"],
        ["energy", "refresh"],
        ["energy", "exchange-r2"],
        ["energy", "exchange-dir", "--out", "x"],
        ["energy", "capacity-fetch"],
    ):
        chosen = [c.code for c in parser.parse_args(command).countries]
        assert chosen and set(chosen) <= set(AREAS), command
    # the survey asks also for areas outside the map, but by default only for those inside
    assert parser.parse_args(["energy", "exchange-survey"]).countries == [
        c.code for c in cli.ENTSOE_COUNTRIES
    ]


def test_cli_series_survey(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    platform = FakePlatform()

    class Client:
        def __enter__(self) -> FakePlatform:
            return platform

        def __exit__(self, *exc: object) -> None:
            return None

    monkeypatch.setattr(EntsoeClient, "from_env", classmethod(lambda cls: Client()))
    assert cli.main(["energy", "series-survey", "--data-dir", str(tmp_path), "--countries", "AL,XK"]) == 0
    written = json.loads((tmp_path / "entsoe" / "series-survey.json").read_text(encoding="utf-8"))
    assert set(written["countries"]) == {"AL", "XK"}
    assert written["countries"]["XK"]["eic"] == AREAS["XK"]
    assert {area for _, area, _, _ in platform.asked} == {AREAS["AL"], AREAS["XK"]}
    assert "## ENTSO-E: proizvodnja, potrošnja i cijene po godini" in capsys.readouterr().out
