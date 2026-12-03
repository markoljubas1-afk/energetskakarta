"""The border survey (R-2a): monthly energy from flow intervals, the candidate pairs, Eurostat's reference."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest

from energymap import cli
from energymap.entsoe import client as ec
from energymap.entsoe import exchange
from energymap.entsoe.client import NoData
from energymap.entsoe.parse import Interval, Series
from energymap.eurostat import trade

NOW = datetime(2026, 12, 3, 20, tzinfo=UTC)
FIXTURE = Path(__file__).parent / "fixtures" / "eurostat_trade.json"


def steady(start: datetime, end: datetime, mw: float, step: timedelta = timedelta(hours=1)) -> Series:
    intervals = []
    cursor = start
    while cursor < end:
        intervals.append(Interval(cursor, min(cursor + step, end), mw))
        cursor += step
    return Series(None, False, tuple(intervals))


def test_monthly_energy_is_split_at_local_months_and_counts_each_intervals_length() -> None:
    # March 2024 in Zagreb has 743 hours (clocks go forward on the 31st)
    start, end = exchange.month_bounds("2024-03")
    assert (end - start).total_seconds() / 3600 == 743
    # 100 MW from the last hour of February to the end of March, in 15-minute steps
    series = steady(start - timedelta(hours=1), end, 100.0, timedelta(minutes=15))
    months = exchange.monthly(series.intervals)
    assert months["2024-02"] == exchange.Month(gwh=0.1, coverage=round(1 / 696, 4))
    assert months["2024-03"] == exchange.Month(gwh=74.3, coverage=1.0)


def test_a_gap_lowers_coverage_and_overlapping_series_show_above_one() -> None:
    start, end = exchange.month_bounds("2024-06")
    half = start + (end - start) / 2
    assert exchange.monthly(steady(start, half, 50.0).intervals)["2024-06"].coverage == 0.5
    doubled = [*steady(start, end, 50.0).intervals, *steady(start, end, 50.0).intervals]
    assert exchange.monthly(doubled)["2024-06"].coverage == 2.0


def test_candidates_cover_the_changes_of_areas() -> None:
    assert set(exchange.candidates("DE", "AT")) >= {"DE-LU", "DE", "DE-AT-LU"}
    assert exchange.candidates("AT", "DE") == {"AT": ec.AREAS["AT"]}
    assert exchange.candidates("IT", "GR") == {
        "IT": ec.AREAS["IT"],
        "IT-Brindisi": "10Y1001A1001A699",
        "IT-GR": "10Y1001A1001A66F",
        "IT-South": "10Y1001A1001A788",
    }
    assert exchange.candidates("XK", "RS") == {"XK": "10Y1001C--00100H"}
    # every country of the map reaches each of its borders, those outside the map included
    touching = {country for border in exchange.ALL_BORDERS for country in border}
    assert touching >= set(trade.GEOS)
    assert ("AT", "DE") in exchange.ALL_BORDERS and ("HR", "SI") not in exchange.ALL_BORDERS


def test_eurostats_reference_prefers_the_exporters_figure() -> None:
    answers = json.loads(FIXTURE.read_text(encoding="utf-8"))
    countries: dict[str, list[trade.Series]] = {}
    for source in trade.SOURCES[:2]:
        for geo, series in trade.series_of(source, answers[source.dataset]).items():
            countries.setdefault(geo, []).extend(series)
    reference = exchange.eurostat_2024(countries)
    # Slovenia → Croatia: Slovenia's exports (6,295.777), not Croatia's imports (6,295.8)
    assert reference[("SI", "HR")] == 6295.777
    assert reference[("HR", "SI")] == 2565.0
    # Germany is outside the map: Austria's imports from it and exports to it
    assert reference[("DE", "AT")] == 8916.301 and reference[("AT", "DE")] == 8510.891


class Platform:
    """AT→DE flows under DE-LU only; the reverse under DE-LU and the country code; IT-GR fails."""

    def __init__(self) -> None:
        self.asked: list[tuple[str, str]] = []

    def flows(self, sender: str, receiver: str, start: datetime, end: datetime) -> list[Series]:
        self.asked.append((sender, receiver))
        names = {**{v: k for k, v in ec.AREAS.items()}, **exchange.OUTSIDE}
        names.update(
            {eic: name for options in exchange.ALTERNATIVES.values() for name, eic in options.items()}
        )
        pair = (names.get(sender, sender), names.get(receiver, receiver))
        if pair == ("AT", "DE-LU"):
            return [steady(start, end, 1000.0)]
        if pair in (("DE-LU", "AT"), ("DE", "AT")):
            return [steady(start, end, 2000.0)]
        if "10YGR-HTSO-----Y" in (sender, receiver):
            raise ec.EntsoeError("HTTP 503")
        raise NoData("nothing")


def test_the_survey_asks_every_pair_both_ways_and_tabulates_it() -> None:
    platform = Platform()
    result = exchange.survey(platform, NOW, ["AT"], {("AT", "DE"): 8700.0})
    borders = {border["border"]: border for border in result["borders"]}
    assert set(borders) == {"AT-HU", "AT-IT", "AT-SI", "AT-CH", "AT-CZ", "AT-DE"}
    assert result["windows"] == ["2024", "2016-03", "2018-09", "2018-11", "2021-06", "2023-03", "2026-11"]
    germany = {(pair["a"], pair["b"]): pair for pair in borders["AT-DE"]["pairs"]}
    assert len(germany) == len(exchange.ALTERNATIVES["DE"])
    forward = germany[("AT", "DE-LU")]["forward"]
    # 2024 has 8,784 hours: 1,000 MW is 8,784 GWh, next to Eurostat's 8,700
    assert forward["eurostat2024"] == 8700.0
    assert forward["windows"]["2024"]["gwh"] == 8784.0 and forward["windows"]["2024"]["coverage"] == 1.0
    assert germany[("AT", "DE")]["forward"]["windows"]["2024"] == {"noData": True}
    assert germany[("AT", "DE")]["backward"]["windows"]["2024"]["gwh"] == 17568.0
    table = exchange.markdown(result)
    assert "| AT · DE-LU | AT→DE | 8,700 | 8,784 |" in table
    # Eurostat's figure belongs to the direction, so every pair shows it
    assert "| AT · DE | AT→DE | 8,700 | — |" in table
    # Italy's side is asked as a country and as the zone the line lands in
    italy = {(pair["a"], pair["b"]) for pair in borders["AT-IT"]["pairs"]}
    assert italy == {("AT", "IT"), ("AT", "IT-North")}


def test_a_failing_request_is_written_down_and_the_survey_goes_on() -> None:
    result = exchange.survey(Platform(), NOW, ["IT"], {})
    greece = next(border for border in result["borders"] if border["border"] == "IT-GR")
    assert all(
        "error" in answer for pair in greece["pairs"] for answer in pair["forward"]["windows"].values()
    )
    assert "greška" in exchange.markdown(result)


def test_cli_exchange_survey(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    answers = json.loads(FIXTURE.read_text(encoding="utf-8"))
    platform = Platform()
    monkeypatch.setattr(ec.EntsoeClient, "from_env", classmethod(lambda cls: _Closing(platform)))
    monkeypatch.setattr(
        cli,
        "make_client",
        lambda: httpx.Client(
            transport=httpx.MockTransport(
                lambda request: httpx.Response(200, json=answers[request.url.path.rsplit("/", 1)[-1]])
            )
        ),
    )
    assert cli.main(["energy", "exchange-survey", "--data-dir", str(tmp_path), "--countries", "SI"]) == 0
    written = json.loads((tmp_path / "entsoe" / "exchange-survey.json").read_text(encoding="utf-8"))
    assert {border["border"] for border in written["borders"]} == {"AT-SI", "HU-SI", "SI-HR", "SI-IT"}
    slovenia = next(border for border in written["borders"] if border["border"] == "SI-HR")
    assert slovenia["pairs"][0]["forward"]["eurostat2024"] == 6295.777


class _Closing:
    def __init__(self, platform: Platform) -> None:
        self.platform = platform

    def __enter__(self) -> Platform:
        return self.platform

    def __exit__(self, *exc: object) -> None:
        return None
