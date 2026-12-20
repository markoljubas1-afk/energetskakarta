"""Air quality (EEA) and weather (Open-Meteo) on one time axis (tasks/todo.md, Faza Z, Z1).

Fixtures are slices of real files: Slavonski Brod daily PM2.5 (E1a, 5-18 January 2025), Zagreb hourly NO2 at
one sampling point (E1a 30-31 December 2025, E2a 1-2 January 2026) and Open-Meteo ERA5 for Slavonski Brod
(4-19 January 2025).
"""

from __future__ import annotations

import io
import json
from dataclasses import replace
from datetime import UTC, date, datetime
from pathlib import Path
from statistics import fmean
from typing import Any

import pyarrow as pa
import pyarrow.parquet as pq
import pytest

from energymap.air import eea
from energymap.air.eea import Aggregation, AirDataError
from energymap.air.patterns import patterns_document
from energymap.air.publish import (
    PREFIX,
    CityTime,
    Collected,
    Published,
    collect_summary,
    publish_air,
    publish_summary,
    validate,
)
from energymap.air.series import (
    CITIES,
    DAILY_VERSION,
    MIN_HOURS_FOR_DAY,
    daily_document,
    daily_weather,
    day_means,
    eea_day,
    group_series,
    hourly_documents,
)
from energymap.air.weather import read_weather
from energymap.publish import DirectoryStore, MemoryStore, ObjectMeta

NOW = datetime(2026, 12, 17, 12, tzinfo=UTC)
ZAGREB, BROD = CITIES[:2]


@pytest.fixture
def air(fixtures: Path) -> Path:
    return fixtures / "air"


def _bytes(path: Path) -> bytes:
    return path.read_bytes()


def _with_column(path: Path, column: str, row: int, value: Any) -> bytes:
    """The real file with one cell changed, as a reporting country might send it."""
    table = pq.read_table(path)
    values = table[column].to_pylist()
    values[row] = value
    index = table.column_names.index(column)
    changed = table.set_column(index, column, pa.array(values, type=table.schema.field(column).type))
    out = io.BytesIO()
    pq.write_table(changed, out)
    return out.getvalue()


def _weather(air: Path) -> list[Any]:
    return read_weather(json.loads((air / "openmeteo_brod_2025-01.json").read_text(encoding="utf-8")))


def test_a_daily_file_reads_in_utc_with_its_flags(air: Path) -> None:
    read = eea.read_file(_bytes(air / "e1a_day_pm25.parquet"), Aggregation.DAY, eea.Dataset.VERIFIED)
    assert read.not_valid == 0 and len(read.measurements) == 14
    first = read.measurements[0]
    assert first.sampling_point == "HR/HR_DOC_TYPE_D_SPO_749"
    assert (first.pollutant, first.verified) == ("pm25", True)
    # 5 January 2025 00:00 at UTC+1 is 4 January 23:00 UTC, and it is still the EEA day of 5 January
    assert first.start == datetime(2025, 1, 4, 23, tzinfo=UTC)
    assert first.end == datetime(2025, 1, 5, 23, tzinfo=UTC)
    assert eea_day(first.start) == date(2025, 1, 5)
    assert isinstance(first.value, float)


def test_an_unverified_file_says_so(air: Path) -> None:
    read = eea.read_file(_bytes(air / "e2a_hour_no2.parquet"), Aggregation.HOUR, eea.Dataset.UP_TO_DATE)
    assert len(read.measurements) == 48
    assert not any(m.verified for m in read.measurements)


def test_the_dataset_not_the_flag_says_validated(air: Path) -> None:
    # Austria flags whole E1a years "preliminary verified" (2); Italy flags recent E2a days verified (1)
    e1a = _with_column(air / "e1a_hour_no2.parquet", "Verification", 5, 2)
    assert all(m.verified for m in eea.read_file(e1a, Aggregation.HOUR, eea.Dataset.VERIFIED).measurements)
    e2a = _with_column(air / "e2a_hour_no2.parquet", "Verification", 5, 1)
    assert not any(
        m.verified for m in eea.read_file(e2a, Aggregation.HOUR, eea.Dataset.UP_TO_DATE).measurements
    )


def test_a_row_marked_not_valid_is_a_gap_and_is_counted(air: Path) -> None:
    read = eea.read_file(
        _with_column(air / "e1a_hour_no2.parquet", "Validity", 5, -1), Aggregation.HOUR, eea.Dataset.VERIFIED
    )
    assert read.not_valid == 1 and len(read.measurements) == 47


@pytest.mark.parametrize(
    ("column", "value", "message"),
    [
        ("Validity", 7, "unknown validity flag 7"),
        ("Verification", 9, "unknown verification flag 9"),
        ("Pollutant", 1, "unknown pollutant code 1"),
        ("Unit", "mg.m-3", "unit 'mg.m-3'"),
    ],
)
def test_anything_unknown_fails_loudly(air: Path, column: str, value: Any, message: str) -> None:
    data = _with_column(air / "e1a_hour_no2.parquet", column, 0, value)
    with pytest.raises(AirDataError, match=message):
        eea.read_file(data, Aggregation.HOUR, eea.Dataset.VERIFIED)


def test_rows_of_another_aggregation_are_left_out_and_counted(air: Path) -> None:
    # Maribor's hourly NO2 file carries "var" rows, Trieste's PM10 file hourly and daily rows (2026-12-19)
    mixed = eea.read_file(
        _with_column(air / "e1a_hour_no2.parquet", "AggType", 5, "var"),
        Aggregation.HOUR,
        eea.Dataset.VERIFIED,
    )
    assert mixed.other_aggregation == 1 and len(mixed.measurements) == 47
    whole = eea.read_file(_bytes(air / "e1a_day_pm25.parquet"), Aggregation.HOUR, eea.Dataset.VERIFIED)
    assert whole.other_aggregation == 14 and whole.measurements == []


def test_an_unknown_aggregation_fails_loudly(air: Path) -> None:
    with pytest.raises(AirDataError, match="unknown aggregation 'dymax'"):
        eea.read_file(
            _with_column(air / "e1a_hour_no2.parquet", "AggType", 0, "dymax"),
            Aggregation.HOUR,
            eea.Dataset.VERIFIED,
        )


def test_verified_values_win_where_both_datasets_have_the_hour(air: Path) -> None:
    verified = eea.read_file(
        _bytes(air / "e1a_hour_no2.parquet"), Aggregation.HOUR, eea.Dataset.VERIFIED
    ).measurements
    preliminary = [replace(m, value=m.value + 100, verified=False) for m in verified[:3]]
    merged = eea.merge(verified, preliminary)
    assert len(merged) == 48 and all(m.verified for m in merged)
    assert [m.value for m in merged[:3]] == [m.value for m in verified[:3]]


def test_one_series_runs_from_verified_into_unverified(air: Path) -> None:
    measurements = eea.merge(
        eea.read_file(
            _bytes(air / "e1a_hour_no2.parquet"), Aggregation.HOUR, eea.Dataset.VERIFIED
        ).measurements,
        eea.read_file(
            _bytes(air / "e2a_hour_no2.parquet"), Aggregation.HOUR, eea.Dataset.UP_TO_DATE
        ).measurements,
    )
    [series] = group_series(measurements)
    assert len(series.values) == 96
    assert series.unverified_from == datetime(2025, 12, 31, 23, tzinfo=UTC)
    assert series.verified_after_boundary == 0
    # a value flagged verified after the unverified ones begin does not move the boundary (Ljubljana, 2026)
    late = max(series.values)
    series.values[late] = replace(series.values[late], verified=True)
    assert series.unverified_from == datetime(2025, 12, 31, 23, tzinfo=UTC)
    assert series.verified_after_boundary == 1


def test_a_day_of_an_hourly_series_needs_three_quarters_of_its_hours(air: Path) -> None:
    measurements = eea.read_file(
        _bytes(air / "e1a_hour_no2.parquet"), Aggregation.HOUR, eea.Dataset.VERIFIED
    ).measurements
    [series] = group_series(measurements)
    means = day_means(series)
    assert sorted(means) == [date(2025, 12, 30), date(2025, 12, 31)]
    dec30 = [m.value for m in measurements if eea_day(m.start) == date(2025, 12, 30)]
    assert means[date(2025, 12, 30)] == pytest.approx(fmean(dec30))
    short = [m for m in measurements if eea_day(m.start) != date(2025, 12, 30)][: MIN_HOURS_FOR_DAY - 1]
    [few] = group_series(short)
    assert day_means(few) == {}


def test_weather_reads_era5_in_utc_and_checks_units(air: Path) -> None:
    hours = _weather(air)
    assert len(hours) == 16 * 24
    assert hours[0].time == datetime(2025, 1, 4, tzinfo=UTC)
    doc = json.loads((air / "openmeteo_brod_2025-01.json").read_text(encoding="utf-8"))
    doc["hourly_units"]["wind_speed_10m"] = "km/h"
    with pytest.raises(AirDataError, match="wind_speed_10m: unit 'km/h'"):
        read_weather(doc)
    doc["utc_offset_seconds"] = 3600
    with pytest.raises(AirDataError, match="not in UTC"):
        read_weather(doc)


def test_the_weather_of_a_day_is_taken_over_the_eea_day(air: Path) -> None:
    hours = _weather(air)
    days = daily_weather(hours)
    start, end = datetime(2025, 1, 4, 23, tzinfo=UTC), datetime(2025, 1, 5, 23, tzinfo=UTC)
    window = [h for h in hours if start <= h.time < end]
    assert len(window) == 24
    assert days["temperatureMean"][date(2025, 1, 5)] == pytest.approx(fmean(h.temperature_c for h in window))
    assert days["boundaryLayerMin"][date(2025, 1, 5)] == min(h.boundary_layer_m for h in window)
    # the highest the layer got: how far the day mixed the air up (Z3 regimes; the lowest is the night's)
    assert days["boundaryLayerMax"][date(2025, 1, 5)] == max(h.boundary_layer_m for h in window)
    assert days["boundaryLayerMax"][date(2025, 1, 5)] > days["boundaryLayerMin"][date(2025, 1, 5)]
    # 4 January lacks its first hour (3 January 23:00): no value rather than a mean of 23 hours
    assert date(2025, 1, 4) not in days["temperatureMean"]


def test_a_missing_variable_leaves_only_its_own_column_empty(air: Path) -> None:
    hours = [replace(h, boundary_layer_m=None) if h.time.day == 10 else h for h in _weather(air)]
    days = daily_weather(hours)
    assert date(2025, 1, 10) in days["temperatureMean"]
    assert date(2025, 1, 10) not in days["boundaryLayerMin"]


def test_the_daily_document_lines_up_pm_and_weather(air: Path) -> None:
    pm = eea.read_file(
        _bytes(air / "e1a_day_pm25.parquet"), Aggregation.DAY, eea.Dataset.VERIFIED
    ).measurements
    doc = daily_document(BROD, group_series(pm), _weather(air), NOW)
    assert (doc["firstDay"], doc["days"]) == ("2025-01-05", 14)
    [series] = doc["series"]
    assert series["kind"] == "day" and series["unverifiedFrom"] is None
    assert series["values"][0] == round(pm[0].value, 1)
    assert all(len(column) == 14 for column in doc["weather"].values())
    assert None not in doc["weather"]["boundaryLayerMin"]
    assert None not in doc["weather"]["boundaryLayerMax"]
    # the daily file has its own version: now.json and the hourly files stay at theirs
    assert doc["version"] == DAILY_VERSION == 2
    validate(_city_files(doc) | {f"{PREFIX}/index.json": {}})


def test_hourly_documents_follow_the_eea_year_and_pair_weather_with_the_hours_end(air: Path) -> None:
    measurements = eea.merge(
        eea.read_file(
            _bytes(air / "e1a_hour_no2.parquet"), Aggregation.HOUR, eea.Dataset.VERIFIED
        ).measurements,
        eea.read_file(
            _bytes(air / "e2a_hour_no2.parquet"), Aggregation.HOUR, eea.Dataset.UP_TO_DATE
        ).measurements,
    )
    # the fixture's hours moved to start at 1 January 2026, so the hourly NO2 has weather at its hours' ends
    shift = datetime(2026, 1, 1, tzinfo=UTC) - datetime(2025, 1, 4, tzinfo=UTC)
    weather = [replace(h, time=h.time + shift) for h in _weather(air)]
    docs = hourly_documents(ZAGREB, group_series(measurements), weather, NOW)
    assert sorted(docs) == [2025, 2026]
    assert docs[2026]["firstHour"] == "2025-12-31T23:00:00Z" and docs[2026]["hours"] == 48
    assert docs[2025]["hours"] == 48
    at_end = {h.time: h for h in weather}[datetime(2026, 1, 1, tzinfo=UTC)].temperature_c
    assert at_end is not None
    # the first 2026 hour is 31 December 23:00 to 1 January 00:00 UTC: the weather at its end
    assert docs[2026]["weather"]["temperature"][0] == round(at_end, 1)
    # 2025 ends before the weather begins: gaps, not values borrowed from elsewhere
    assert set(docs[2025]["weather"]["temperature"]) == {None}


def _city_files(daily: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """One daily document and its patterns under every pilot city's keys."""
    files: dict[str, dict[str, Any]] = {}
    for city in CITIES:
        files[f"{PREFIX}/{city.id}/daily.json"] = daily
        files[f"{PREFIX}/{city.id}/patterns.json"] = patterns_document(daily, NOW)
    return files


def test_publishing_checks_first_and_puts_the_index_last(air: Path, tmp_path: Path) -> None:
    pm = eea.read_file(
        _bytes(air / "e1a_day_pm25.parquet"), Aggregation.DAY, eea.Dataset.VERIFIED
    ).measurements
    doc = daily_document(BROD, group_series(pm), _weather(air), NOW)
    files = _city_files(doc)
    files[f"{PREFIX}/index.json"] = {"version": 1}
    broken = json.loads(json.dumps(files))
    broken[f"{PREFIX}/zagreb/daily.json"]["weather"]["windMean"].pop()
    with pytest.raises(AirDataError, match="different lengths"):
        publish_air(DirectoryStore(tmp_path), broken)
    assert not (tmp_path / PREFIX).exists()
    publish_air(DirectoryStore(tmp_path), files)
    assert (tmp_path / PREFIX / "index.json").exists()
    assert (tmp_path / PREFIX / "zagreb" / "daily.json").exists()
    assert (tmp_path / PREFIX / "zagreb" / "patterns.json").exists()
    # a city without its patterns is not published
    missing = {k: v for k, v in files.items() if k != f"{PREFIX}/zagreb/patterns.json"}
    with pytest.raises(AirDataError, match="no patterns document"):
        validate(missing)


def _publishable(air: Path) -> dict[str, dict[str, Any]]:
    pm = eea.read_file(
        _bytes(air / "e1a_day_pm25.parquet"), Aggregation.DAY, eea.Dataset.VERIFIED
    ).measurements
    files = _city_files(daily_document(BROD, group_series(pm), _weather(air), NOW))
    files[f"{PREFIX}/index.json"] = {"version": 1}
    return files


def test_publishing_side_by_side_still_puts_the_index_last(air: Path) -> None:
    files = _publishable(air)
    store = MemoryStore()
    published = publish_air(store, files, workers=4)
    assert store.writes[-1] == f"{PREFIX}/index.json"
    assert sorted(store.writes) == sorted(files)
    assert published.files == len(files)
    assert published.bytes == sum(len(data) for data, _ in store.objects.values())


def test_publishing_side_by_side_writes_what_one_by_one_writes(air: Path, tmp_path: Path) -> None:
    files = _publishable(air)
    publish_air(DirectoryStore(tmp_path / "one"), files, workers=1)
    publish_air(DirectoryStore(tmp_path / "eight"), files, workers=8)

    def tree(root: Path) -> dict[str, bytes]:
        return {p.relative_to(root).as_posix(): p.read_bytes() for p in root.rglob("*") if p.is_file()}

    assert tree(tmp_path / "eight") == tree(tmp_path / "one")
    assert len(tree(tmp_path / "one")) == len(files)


class _FailingStore(MemoryStore):
    def put_bytes(self, key: str, data: bytes, meta: ObjectMeta) -> None:
        if key in {f"{PREFIX}/split/patterns.json", f"{PREFIX}/graz/daily.json"}:
            raise OSError(f"upload of {key} refused")
        super().put_bytes(key, data, meta)


def test_a_failed_upload_names_its_keys_and_keeps_the_old_index(air: Path) -> None:
    store = _FailingStore()
    with pytest.raises(AirDataError, match=r"2 of \d+ air uploads failed") as caught:
        publish_air(store, _publishable(air), workers=4)
    assert f"{PREFIX}/split/patterns.json" in str(caught.value)
    assert f"{PREFIX}/graz/daily.json" in str(caught.value)
    assert isinstance(caught.value.__cause__, OSError)
    assert f"{PREFIX}/index.json" not in store.writes


def test_run_summaries_list_the_slowest_city_first() -> None:
    collected = Collected(
        {"air/a.json": {}, "air/b.json": {}, "air/index.json": {}},
        [CityTime("zagreb", 12.4, 3, 1), CityTime("wien", 301.6, 9, 14)],
    )
    text = collect_summary(collected)
    assert text.index("| wien | 302 | 9 | 14 |") < text.index("| zagreb | 12 | 3 | 1 |")
    # the years asked from Open-Meteo: the rest came from earlier runs (Z4b)
    assert "| **all 2** | **314** | **3** | **15** |" in text
    assert publish_summary(Published(199, 137_400_000, 61.2)) == (
        "### Air quality: published\n\n199 files, 137.4 MB in 61 s\n"
    )
