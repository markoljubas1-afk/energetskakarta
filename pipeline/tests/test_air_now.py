"""The last seven days for "now" on the map: ``air/now/`` (tasks/todo.md, Faza Z, Z2).

Fixtures: Zagreb hourly NO2 at SPO 402 from the EEA up-to-date dataset (1-2 January 2026, UTC+1) and a real
Open-Meteo forecast answer for Slavonski Brod (GFS, past_days=7, 10-17 December 2026), moved in time where a
test needs the two to meet.
"""

from __future__ import annotations

import json
import time
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap.air import eea, iszz, openaq
from energymap.air.eea import Aggregation, AirDataError
from energymap.air.now import (
    FORECAST_MODEL,
    FRESH_HOURS,
    HOUR,
    INDEX_KEY,
    NOW_KEY,
    WEATHER_RETRY_SECONDS,
    WINDOW_HOURS,
    CityRead,
    RecentWeather,
    SecondSource,
    city_key,
    extra_sources,
    fetch_recent_measurements,
    fetch_recent_weather,
    fill_from_openaq,
    measured,
    now_document,
    publish_now,
    split_documents,
    up_to_date,
    validate_now,
    validate_split,
    window,
)
from energymap.air.publish import read_local, write_local
from energymap.air.series import CITIES, HOURLY_CITIES, NOW_CITIES
from energymap.air.weather import WeatherHour, read_weather
from energymap.publish import DirectoryStore, ObjectMeta

ZAGREB, BROD = CITIES[:2]


def _reads(zagreb: CityRead, brod: CityRead | None = None) -> list[CityRead]:
    """Every city once, in order: Zagreb and Slavonski Brod as given, the others with nothing measured."""
    weather = brod.weather if brod is not None else []
    return [
        zagreb,
        brod or CityRead(BROD, [], [], []),
        *(CityRead(c, [], weather, []) for c in NOW_CITIES[2:]),
    ]


# the fixture's newest hour starts 2 January 2026 22:00 UTC (23:00 at UTC+1)
NOW = datetime(2026, 1, 3, 0, 40, tzinfo=UTC)


@pytest.fixture
def air(fixtures: Path) -> Path:
    return fixtures / "air"


def _forecast(air: Path) -> dict[str, Any]:
    doc: dict[str, Any] = json.loads((air / "openmeteo_forecast_brod.json").read_text(encoding="utf-8"))
    return doc


def _no2(air: Path) -> list[eea.Measurement]:
    return eea.read_file(
        (air / "e2a_hour_no2.parquet").read_bytes(), Aggregation.HOUR, eea.Dataset.UP_TO_DATE
    ).measurements


def _weather_until(air: Path, end: datetime) -> list[WeatherHour]:
    """The forecast fixture's 192 hours moved to end at ``end``."""
    hours = read_weather(_forecast(air))
    shift = end - hours[-1].time
    return [replace(h, time=h.time + shift) for h in hours]


def test_the_window_is_the_last_seven_days_of_complete_hours() -> None:
    hours = window(NOW)
    assert len(hours) == WINDOW_HOURS == 168
    # 00:40 on 3 January: the hour 23:00-00:00 is the newest one that has ended
    assert hours[-1] == datetime(2026, 1, 2, 23, tzinfo=UTC)
    assert hours[0] == datetime(2025, 12, 27, tzinfo=UTC)
    assert window(datetime(2026, 1, 3, 1, 40, tzinfo=UTC).astimezone()) == window(
        datetime(2026, 1, 3, 1, 40, tzinfo=UTC)
    )


def test_a_city_carries_its_series_and_the_weather_at_each_hours_end(air: Path) -> None:
    weather = _weather_until(air, datetime(2026, 1, 3, tzinfo=UTC))
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), weather, []), CityRead(BROD, [], weather, [])), NOW)
    validate_now(doc)
    assert (doc["firstHour"], doc["hours"], doc["weatherModel"]) == (
        "2025-12-27T00:00:00Z",
        168,
        "gfs_seamless",
    )
    zagreb, brod = doc["cities"][:2]
    [series] = zagreb["series"]
    assert series["samplingPoint"] == "HR/HR_DOC_TYPE_D_SPO_402" and series["pollutant"] == "no2"
    values = series["values"]
    assert sum(v is not None for v in values) == 48
    # the window's last hour (23:00-00:00) is not in the file yet; the newest measured one starts at 22:00
    assert values[-1] is None and values[-2] is not None
    assert zagreb["latestHour"] == "2026-01-02T22:00:00Z"
    at = {h.time: h for h in weather}
    end = at[datetime(2026, 1, 3, tzinfo=UTC)].boundary_layer_m
    assert end is not None and zagreb["weather"]["boundaryLayer"][-1] == round(end)
    # a city with nothing measured in the window is still there, grey on the map, never missing
    assert brod["series"] == [] and brod["latestHour"] is None
    assert brod["point"] == [BROD.lon, BROD.lat]


def test_a_station_that_stopped_is_left_out(air: Path) -> None:
    old = eea.Measurement(
        "HR/HR_DOC_TYPE_D_SPO_414",
        "pm10",
        Aggregation.HOUR,
        datetime(2014, 3, 1, tzinfo=UTC),
        datetime(2014, 3, 1, 1, tzinfo=UTC),
        40.0,
        False,
    )
    doc = now_document(_reads(CityRead(ZAGREB, [*_no2(air), old], [], [])), NOW)
    assert [s["samplingPoint"] for s in doc["cities"][0]["series"]] == ["HR/HR_DOC_TYPE_D_SPO_402"]
    # no weather (the service failed to answer for these hours): gaps, not zeros
    assert set(doc["cities"][0]["weather"]["temperature"]) == {None}


def test_the_forecast_hours_still_to_come_are_cut(air: Path) -> None:
    asked: list[httpx.URL] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url)
        return httpx.Response(200, json=_forecast(air))

    now = datetime(2026, 12, 17, 22, 49, tzinfo=UTC)
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        hours = fetch_recent_weather(client, BROD, now)
    [url] = asked
    assert url.params["models"] == FORECAST_MODEL and url.params["past_days"] == "7"
    assert url.params["timezone"] == "UTC" and url.params["wind_speed_unit"] == "ms"
    assert hours[0].time == datetime(2026, 12, 10, tzinfo=UTC)
    assert hours[-1].time == datetime(2026, 12, 17, 22, tzinfo=UTC)
    assert all(h.boundary_layer_m is not None for h in hours)


def test_only_the_up_to_date_hourly_files_are_read_and_their_publication_noted(air: Path) -> None:
    queries: list[dict[str, Any]] = []
    parquet = (air / "e2a_hour_no2.parquet").read_bytes()

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST":
            queries.append(json.loads(request.content))
            return httpx.Response(200, text="﻿ParquetFileUrl\r\nhttps://eea.test/SPO_402.parquet\r\n")
        return httpx.Response(
            200, content=parquet, headers={"Last-Modified": "Thu, 17 Dec 2026 22:44:44 GMT"}
        )

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        measurements, published = fetch_recent_measurements(client, ZAGREB)
    [query] = queries
    assert (query["dataset"], query["aggregationType"], query["cities"]) == (1, "hour", ["Zagreb"])
    assert len(measurements) == 48 and published == ["Thu, 17 Dec 2026 22:44:44 GMT"]


def test_a_broken_document_is_not_published(air: Path, tmp_path: Path) -> None:
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), [], [])), NOW)
    short = json.loads(json.dumps(doc))
    short["cities"][0]["series"][0]["values"].pop()
    with pytest.raises(AirDataError, match="zagreb has columns of lengths"):
        publish_now(DirectoryStore(tmp_path), short)
    one_city = {**doc, "cities": doc["cities"][:1]}
    with pytest.raises(AirDataError, match="expected \\['zagreb', 'slavonski-brod', 'split'"):
        validate_now(one_city)
    assert list(tmp_path.iterdir()) == []
    publish_now(DirectoryStore(tmp_path), doc)
    assert json.loads((tmp_path / city_key("zagreb")).read_text(encoding="utf-8"))["hours"] == 168


# ------------------------------- the summary and a file per city (tasks/todo.md, „Satna datoteka zraka”)


def test_the_summary_has_each_series_newest_value_and_the_city_file_its_week(air: Path) -> None:
    weather = _weather_until(air, datetime(2026, 1, 3, tzinfo=UTC))
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), weather, []), CityRead(BROD, [], weather, [])), NOW)
    files = split_documents(doc)
    validate_split(doc, files)
    # one file per city, the summary after them
    assert list(files) == [*(city_key(c.id) for c in NOW_CITIES), INDEX_KEY]
    index = files[INDEX_KEY]
    assert set(index) == {"version", "generatedAt", "unit", "cities", "sources"}
    zagreb, brod = index["cities"][:2]
    values = doc["cities"][0]["series"][0]["values"]
    # the newest measured hour starts at 22:00, so it ends at 23:00
    assert zagreb["series"] == [
        {
            "samplingPoint": "HR/HR_DOC_TYPE_D_SPO_402",
            "pollutant": "no2",
            "source": "eea",
            "value": values[-2],
            "hourEnd": "2026-01-02T23:00:00Z",
        }
    ]
    assert zagreb["latestHour"] == "2026-01-02T22:00:00Z" and "weather" not in zagreb
    # a city with nothing measured is in the summary all the same
    assert brod == {**{k: v for k, v in doc["cities"][1].items() if k != "weather"}, "series": []}
    whole = files[city_key("zagreb")]
    assert whole["city"] == doc["cities"][0]
    assert (whole["firstHour"], whole["hours"], whole["weatherModel"], whole["unit"]) == (
        doc["firstHour"],
        168,
        FORECAST_MODEL,
        "µg/m³",
    )
    # the summary is a small part of what the map read before
    size = {key: len(json.dumps(part, separators=(",", ":"))) for key, part in files.items()}
    assert size[INDEX_KEY] < size[city_key("zagreb")]


def test_the_cities_are_published_before_the_summary_and_nothing_else(
    air: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), [], [])), NOW)
    keys: list[str] = []
    put = DirectoryStore.put_bytes

    def recorded(store: DirectoryStore, key: str, data: bytes, meta: ObjectMeta) -> None:
        keys.append(key)
        put(store, key, data, meta)

    monkeypatch.setattr(DirectoryStore, "put_bytes", recorded)
    publish_now(DirectoryStore(tmp_path), doc)
    assert keys == [*(city_key(c.id) for c in NOW_CITIES), INDEX_KEY]
    # the whole document, `air/now.json`, was published too until the map read the files by city
    assert not (tmp_path / NOW_KEY).exists()
    assert json.loads((tmp_path / INDEX_KEY).read_text(encoding="utf-8"))["unit"] == "µg/m³"


def test_a_summary_that_disagrees_with_a_citys_file_is_refused(air: Path) -> None:
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), [], [])), NOW)
    files = split_documents(doc)
    wrong = json.loads(json.dumps(files))
    wrong[INDEX_KEY]["cities"][0]["series"][0]["hourEnd"] = "2026-01-02T22:00:00Z"
    with pytest.raises(AirDataError, match="zagreb HR/HR_DOC_TYPE_D_SPO_402 says"):
        validate_split(doc, wrong)
    missing = {key: part for key, part in files.items() if key != city_key("split")}
    with pytest.raises(AirDataError, match="expected one per city and the summary last"):
        validate_split(doc, missing)


def test_the_full_publish_leaves_now_alone(air: Path, tmp_path: Path) -> None:
    """``now.json`` is the hourly run's own; the full rebuild must not publish a copy left beside it."""
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), [], [])), NOW)
    write_local(tmp_path, {NOW_KEY: doc, "air/index.json": {"version": 1}})
    assert list(read_local(tmp_path)) == ["air/index.json"]


def test_the_window_moves_with_the_clock() -> None:
    later = window(NOW + timedelta(hours=1))
    assert later[0] == window(NOW)[1] and later[-1] == window(NOW)[-1] + timedelta(hours=1)


# -------------------------------------------- a second source (tasks/todo.md, „Zrak, korak B”)


def _iszz_answer(fixtures: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = json.loads(
        (fixtures / "air" / "iszz_zagreb3_pm25.json").read_text(encoding="utf-8")
    )
    return rows


ISZZ_NOW = datetime(2026, 12, 21, 16, 30, tzinfo=UTC)


def test_every_series_says_where_it_comes_from_and_the_document_names_each_source(fixtures: Path) -> None:
    extra = iszz.read_rows(_iszz_answer(fixtures), iszz.STATIONS["zagreb"], "pm25")
    doc = now_document(_reads(CityRead(ZAGREB, extra, [], [])), ISZZ_NOW)
    validate_now(doc)
    [series] = doc["cities"][0]["series"]
    assert (series["source"], series["station"], series["pollutant"]) == ("iszz", "ZAGREB-3", "pm25")
    assert series["samplingPoint"] == "iszz:ZAGREB-3"
    # the service's time is the hour's end: 16:00 UTC is the hour that starts at 15:00, the window's last
    assert series["values"][-1] == 23.9 and doc["cities"][0]["latestHour"] == "2026-12-21T15:00:00Z"
    assert iszz.SOURCE in doc["sources"]


def test_a_document_without_the_second_source_names_only_its_own(air: Path) -> None:
    doc = now_document(_reads(CityRead(ZAGREB, _no2(air), [], [])), NOW)
    [series] = doc["cities"][0]["series"]
    assert series["source"] == "eea" and "station" not in series
    assert iszz.SOURCE not in doc["sources"]


def test_the_second_source_is_asked_only_for_what_the_window_lacks(air: Path, fixtures: Path) -> None:
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.params["polutant"])
        return httpx.Response(200, json=_iszz_answer(fixtures))

    # NO2 measured a year ago is not NO2 in this window: it is asked for again
    assert measured(_no2(air), window(ISZZ_NOW)) == set()
    assert measured(_no2(air), window(NOW)) == {"no2"}
    assert up_to_date(_no2(air), NOW) == {"no2"}
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        found, failed = SecondSource(client, NOW, pause=0).of(ZAGREB, _no2(air))
    assert failed is None and asked == ["5", "28"]
    assert {m.pollutant for m in found} == {"pm10", "pm25"}


def test_a_second_source_that_fails_is_reported_and_takes_nothing_else_down(
    air: Path, caplog: pytest.LogCaptureFixture
) -> None:
    def down(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503)

    def odd(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"error": "maintenance"})

    for handler, said in ((down, "503"), (odd, "not a list")):
        with httpx.Client(transport=httpx.MockTransport(handler)) as client:
            found, failed = SecondSource(client, NOW, pause=0).of(ZAGREB, _no2(air))
        # nothing half-read is kept, and the run goes on with what EEA gave
        assert found == [] and failed is not None and failed.startswith("iszz:") and said in failed
    assert "second source failed" in caplog.text


def test_a_second_source_that_does_not_answer_is_left_alone_after_two_towns() -> None:
    # 1 January 2027: iszz.azo.hr took no connections, and waiting for it in every town kept EEA's hours back
    towns = [city for city in NOW_CITIES if city.id in iszz.STATIONS]
    asked: list[float] = []

    def run(answers: list[httpx.Response | None]) -> list[str | None]:
        asked.clear()

        def handler(request: httpx.Request) -> httpx.Response:
            asked.append(request.extensions["timeout"]["connect"])
            answer = answers.pop(0) if answers else None
            if answer is None:
                raise httpx.ConnectTimeout("timed out", request=request)
            return answer

        with httpx.Client(transport=httpx.MockTransport(handler)) as client:
            portal = SecondSource(client, ISZZ_NOW, pause=0)
            return [portal.of(town, [])[1] for town in towns]

    said = run([])
    assert said[:2] == ["iszz: timed out"] * 2 and asked == [10, 10]
    assert len(said) > 3 and all(why is not None and "not asked" in why for why in said[2:])
    # an answer in between, even a refusal, shows that the service is up
    said = run([None, httpx.Response(503), None, None])
    assert said[0] == said[2] == said[3] == "iszz: timed out" and "503" in (said[1] or "")
    assert len(asked) == 4 and "not asked" in (said[4] or "")


def test_the_switch_names_the_sources_and_a_typo_stops_the_run() -> None:
    assert extra_sources(None) == extra_sources("") == frozenset({"iszz", "openaq"})
    assert extra_sources(" ISZZ ") == frozenset({"iszz"})
    assert extra_sources("openaq,iszz") == frozenset({"iszz", "openaq"})
    assert extra_sources("none") == frozenset()
    with pytest.raises(AirDataError, match="iszzz"):
        extra_sources("iszzz")


def test_sarajevo_gets_its_pm25_through_openaq_named_as_what_it_is(fixtures: Path) -> None:
    sarajevo = next(city for city in CITIES if city.id == "sarajevo")
    answer = json.loads((fixtures / "air" / "openaq_sarajevo_hours.json").read_text(encoding="utf-8"))
    now = datetime(2026, 12, 21, 17, 30, tzinfo=UTC)
    with httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(200, json=answer))) as c:
        found, failed = fill_from_openaq(c, sarajevo, [], now, "k")
    assert failed is None and len(found) == 6
    reads = [CityRead(city, found if city is sarajevo else [], [], []) for city in NOW_CITIES]
    doc = now_document(reads, now)
    validate_now(doc)
    [series] = next(city for city in doc["cities"] if city["id"] == "sarajevo")["series"]
    assert (series["source"], series["station"], series["pollutant"]) == (
        "openaq",
        "Sarajevo (AirNow)",
        "pm25",
    )
    assert series["values"][-1] == 10.0
    assert openaq.SOURCE in doc["sources"] and iszz.SOURCE not in doc["sources"]


def test_without_a_key_sarajevo_is_skipped_and_the_report_says_so(caplog: pytest.LogCaptureFixture) -> None:
    sarajevo = next(city for city in CITIES if city.id == "sarajevo")

    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"unexpected request {request.url}")

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        found, failed = fill_from_openaq(client, sarajevo, [], NOW, None)
    assert found == [] and failed == "openaq: no OPENAQ_API_KEY"
    assert "second source skipped" in caplog.text


def test_a_pollutant_eea_has_not_published_for_hours_is_asked_for_at_the_second_source(
    air: Path, fixtures: Path
) -> None:
    # found on 22 December 2026: EEA's PM2.5 for Kutina was 18 hours old and the portal's two; the city showed
    # "no fresh measurement" because the portal was asked only for what EEA lacked altogether
    newest = max(m.end for m in _no2(air))
    late = newest + HOUR * (FRESH_HOURS + 1) + (NOW - NOW.replace(minute=0))
    assert up_to_date(_no2(air), newest + HOUR * FRESH_HOURS) == {"no2"}
    assert up_to_date(_no2(air), late) == set()
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.params["polutant"])
        return httpx.Response(200, json=[])

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        SecondSource(client, late, pause=0).of(ZAGREB, _no2(air))
    # NO2 too now: both series are kept, each under its own source, and the fresh one colours the city
    assert asked == ["1", "5", "28"]


def test_a_town_with_hourly_data_only_is_in_the_file_marked_as_having_no_winters(fixtures: Path) -> None:
    # owner, 22 December 2026: the five largest Croatian towns the map lacked, from the portal alone
    assert [city.id for city in HOURLY_CITIES] == ["zadar", "velika-gorica", "pula", "karlovac", "varazdin"]
    assert (*CITIES, *HOURLY_CITIES) == NOW_CITIES
    zadar = HOURLY_CITIES[0]
    found = iszz.read_rows(_iszz_answer(fixtures), iszz.STATIONS["zadar"], "pm25")
    reads = [CityRead(city, found if city is zadar else [], [], []) for city in NOW_CITIES]
    doc = now_document(reads, ISZZ_NOW)
    validate_now(doc)
    by_id = {city["id"]: city for city in doc["cities"]}
    assert by_id["zadar"]["winters"] is False and by_id["zagreb"]["winters"] is True
    [series] = by_id["zadar"]["series"]
    assert (series["source"], series["station"]) == ("iszz", "Luka Zadar 1")
    # the file must list both kinds, in order: one missing is a broken file
    with pytest.raises(AirDataError, match="expected"):
        validate_now({**doc, "cities": doc["cities"][: len(CITIES)]})


def test_a_town_with_hourly_data_only_is_not_asked_for_at_eea(fixtures: Path) -> None:
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.host)
        if request.url.host == "iszz.azo.hr":
            return httpx.Response(200, json=_iszz_answer(fixtures))
        raise AssertionError(f"unexpected request {request.url}")

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        measurements, published = fetch_recent_measurements(client, HOURLY_CITIES[0])
    assert measurements == [] and published == [] and asked == []


# --------------------------------------------------------------- Open-Meteo refuses (24 December 2026)

WEATHER_NOW = datetime(2026, 12, 17, 22, 49, tzinfo=UTC)


def _service(answers: list[httpx.Response], kept: dict[str, Any] | None, asked: list[str]) -> httpx.Client:
    """Open-Meteo giving ``answers`` in turn, and the data bucket with one city's published file."""

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.host)
        if request.url.host == "data.test":
            return httpx.Response(404) if kept is None else httpx.Response(200, json=kept)
        return answers.pop(0)

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_open_meteo_is_asked_once_more_after_a_refusal(air: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    slept: list[float] = []
    monkeypatch.setattr(time, "sleep", slept.append)
    asked: list[str] = []
    answers = [httpx.Response(429), *(httpx.Response(200, json=_forecast(air)) for _ in range(2))]
    with _service(answers, None, asked) as client:
        recent = RecentWeather(client, WEATHER_NOW, "https://data.test")
        for city in (ZAGREB, BROD):
            hours, why = recent.of(city)
            assert why is None and hours[-1].time == datetime(2026, 12, 17, 22, tzinfo=UTC)
    assert slept == [WEATHER_RETRY_SECONDS] and asked == ["api.open-meteo.com"] * 3


def test_refused_twice_the_cities_keep_the_weather_last_published(
    air: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    slept: list[float] = []
    monkeypatch.setattr(time, "sleep", slept.append)
    # what the run an hour earlier published
    earlier = WEATHER_NOW - HOUR
    weather = [h for h in read_weather(_forecast(air)) if h.time <= earlier]
    before = now_document(_reads(CityRead(ZAGREB, [], weather, [])), earlier)
    kept = split_documents(before)[city_key("zagreb")]
    asked: list[str] = []
    refusals = [httpx.Response(429, headers={"Retry-After": "7"}), httpx.Response(429)]
    with _service(refusals, kept, asked) as client:
        recent = RecentWeather(client, WEATHER_NOW, "https://data.test/")
        hours, why = recent.of(ZAGREB)
        _, second = recent.of(BROD)
    assert why is not None and "429" in why and second == why
    # the second city is not asked of the service again
    assert slept == [7.0] and asked == ["api.open-meteo.com"] * 2 + ["data.test"] * 2
    now = now_document(_reads(CityRead(ZAGREB, [], hours, [])), WEATHER_NOW)
    validate_now(now)
    was, now_is = (doc["cities"][0]["weather"] for doc in (before, now))
    # the window moved by an hour: the same hours one place earlier, and the newest hour is a gap
    for column, values in now_is.items():
        assert values == [*was[column][1:], None]
    assert was["temperature"][-1] is not None


@pytest.mark.parametrize("kept", [None, {"firstHour": "x"}, {"unexpected": 1}])
def test_without_a_readable_published_file_the_weather_is_a_gap(kept: dict[str, Any] | None) -> None:
    asked: list[str] = []
    with _service([httpx.Response(503)], kept, asked) as client:
        hours, why = RecentWeather(client, WEATHER_NOW, "https://data.test").of(ZAGREB)
    assert hours == [] and why is not None and "503" in why
    with _service([httpx.Response(503)], kept, asked) as client:
        assert RecentWeather(client, WEATHER_NOW, None).of(ZAGREB)[0] == []
    assert asked == ["api.open-meteo.com", "data.test", "api.open-meteo.com"]
