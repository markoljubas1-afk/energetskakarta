"""The hand-kept charging stations at rest areas: what the list accepts, and how it meets OpenStreetMap."""

from __future__ import annotations

from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import pytest
import yaml

from energymap import build as pipeline
from energymap import charger_list, config
from energymap.charger_list import ChargerListError, Entry, apply_list, load_list
from energymap.fast_chargers import fast_chargers
from energymap.geo.countries import CountryIndex
from energymap.products import charger_statistics
from energymap.schema import ChargingStation, Provenance, Status
from energymap.tiles import _charger

ROOT = Path(__file__).resolve().parents[2]
READ = datetime(2026, 12, 26, 21, tzinfo=UTC)
TODAY = date(2026, 12, 27)
SCOPE = frozenset({"HR"})
#: a hundred metres of latitude: the other side of the motorway
SIDE = 100 / 111_195

NORTH: dict[str, Any] = {
    "id": "primjer-sjever",
    "name": "Odmorište Primjer sjever",
    "operator": "Petrol",
    "location": [16.0, 45.5 + SIDE],
    "fast": True,
    "maxKw": 200,
    "source": "https://primjer.invalid/objava",
    "checked": TODAY,
}
#: the same, for a station OpenStreetMap has without a power and a plug
BARE = {key: value for key, value in NORTH.items() if key != "location"} | {"completes": ["osm:node/1"]}
SOUTH: dict[str, Any] = NORTH | {
    "id": "primjer-jug",
    "name": "Odmorište Primjer jug",
    "location": [16.0, 45.5],
}


def write(tmp_path: Path, *entries: Any) -> Path:
    path = tmp_path / "chargers.yaml"
    path.write_text(yaml.safe_dump({"chargers": list(entries)}), encoding="utf-8")
    return path


def osm(node: int, lat: float, lon: float = 16.0, **given: Any) -> ChargingStation:
    fields: dict[str, Any] = {
        "id": f"osm:node/{node}",
        "status": Status.OPERATING,
        "operator": None,
        "provenance": (
            Provenance(
                source="openstreetmap", source_id=f"node/{node}", license="ODbL-1.0", retrieved_at=READ
            ),
        ),
        "name": None,
        "points": None,
        "country": "HR",
        "location": (lon, lat),
    }
    return ChargingStation(**(fields | given))


def merged(
    index: CountryIndex, stations: list[ChargingStation], *entries: dict[str, Any], today: date = TODAY
) -> tuple[dict[str, ChargingStation], dict[str, int]]:
    chargers = {station.id: station for station in stations}
    given = [Entry.model_validate(entry) for entry in entries]
    return chargers, apply_list(chargers, given, index=index, scope=SCOPE, today=today)


def test_the_shipped_list_is_valid_and_names_its_sources() -> None:
    entries = load_list(ROOT / "overrides" / "chargers.yaml")
    assert entries
    for entry in entries:
        # the motorway company's table does not say how fast a station is
        if "hac.hr" in entry.source:
            assert entry.fast is None and entry.max_kw is None and entry.operator is None, entry.id
        assert not any(site in entry.source for site in ("goingelectric", "openchargemap", "plugshare"))


def test_no_path_means_no_list_but_a_missing_file_is_an_error(tmp_path: Path) -> None:
    assert load_list(None) == ()
    with pytest.raises(ChargerListError, match="cannot be read"):
        load_list(tmp_path / "absent.yaml")


@pytest.mark.parametrize(
    "change",
    [
        {"source": None},
        {"source": "http://primjer.invalid"},
        {"checked": None},
        {"checked": "nedavno"},
        {"name": " "},
        {"location": [16.0]},
        {"location": [16.0, 145.5]},
        {"id": "Primjer Sjever"},
        {"fast": False},
        {"fast": None},  # 200 kW is fast
        {"maxKw": 22},  # 22 kW is not
        {"completes": ["osm:node/1"]},  # a place of its own and somebody else's
        {"location": None},  # neither
        {"location": None, "completes": ["node/1"]},
        {"location": None, "completes": ["osm:node/1"], "operator": None, "fast": None, "maxKw": None},
        {"kw": 200},
    ],
)
def test_a_bad_entry_fails_the_whole_list(tmp_path: Path, change: dict[str, Any]) -> None:
    bad = {key: value for key, value in (SOUTH | change).items() if value is not None}
    with pytest.raises(ChargerListError):
        load_list(write(tmp_path, NORTH, bad))


@pytest.mark.parametrize("text", ["chargers: [", "chargers:", "[]", "chargers: []\nother: 1"])
def test_a_broken_file_is_refused(tmp_path: Path, text: str) -> None:
    path = tmp_path / "chargers.yaml"
    path.write_text(text, encoding="utf-8")
    with pytest.raises(ChargerListError):
        load_list(path)


def test_duplicate_ids_are_refused(tmp_path: Path) -> None:
    with pytest.raises(ChargerListError, match="duplicate ids"):
        load_list(write(tmp_path, NORTH, NORTH))


def test_a_station_is_completed_by_one_entry_only(tmp_path: Path) -> None:
    with pytest.raises(ChargerListError, match="more than one entry"):
        load_list(write(tmp_path, BARE, BARE | {"id": "drugi"}))


def test_a_station_openstreetmap_lacks_becomes_a_record_of_its_own(index: CountryIndex) -> None:
    chargers, stats = merged(index, [], NORTH)
    station = chargers["ev:primjer-sjever"]
    assert (station.fast, station.max_kw, station.operator, station.country) == (True, 200, "Petrol", "HR")
    assert station.provenance[0].url == NORTH["source"]
    assert station.provenance[0].retrieved_at == datetime(2026, 12, 27, tzinfo=UTC)
    assert (stats["added"], stats["completed"]) == (1, 0)


def test_a_named_station_is_completed_and_keeps_its_id_and_place(index: CountryIndex) -> None:
    bare = osm(1, 45.7)
    beside = osm(2, 45.7 + SIDE)  # the other side, which nobody named
    chargers, stats = merged(index, [bare, beside], BARE)
    assert set(chargers) == {bare.id, beside.id} and chargers[beside.id] == beside
    done = chargers[bare.id]
    assert (done.fast, done.max_kw, done.operator) == (True, 200, "Petrol")
    assert (done.location, done.name) == (bare.location, None)
    assert [p.source for p in done.provenance] == ["openstreetmap", "manual"]
    assert (stats["added"], stats["completed"]) == (0, 1)


def test_what_openstreetmap_states_is_never_changed(
    index: CountryIndex, caplog: pytest.LogCaptureFixture
) -> None:
    slow = osm(1, 45.7, operator="Tesla", max_kw=22.0, fast=False)
    chargers, stats = merged(index, [slow], BARE)
    assert chargers == {slow.id: slow}
    assert stats["completed"] == 0
    assert "not used" in caplog.text


def test_a_station_gone_from_openstreetmap_is_reported_and_skipped(
    index: CountryIndex, caplog: pytest.LogCaptureFixture
) -> None:
    chargers, stats = merged(index, [], BARE)
    assert (chargers, stats["completed"]) == ({}, 0)
    assert "not used" in caplog.text


def test_an_entry_gives_way_once_openstreetmap_has_the_station(
    index: CountryIndex, caplog: pytest.LogCaptureFixture
) -> None:
    mapped = osm(1, NORTH["location"][1] + SIDE / 2)
    chargers, stats = merged(index, [mapped], NORTH)
    assert chargers == {mapped.id: mapped}  # nothing is written into it by nearness
    assert stats["added"] == 0
    assert "is left out" in caplog.text


def test_the_other_side_of_the_motorway_does_not_hide_an_entry(
    index: CountryIndex, caplog: pytest.LogCaptureFixture
) -> None:
    other_side = osm(1, SOUTH["location"][1])
    chargers, _ = merged(index, [other_side], NORTH)
    assert set(chargers) == {other_side.id, "ev:primjer-sjever"}
    assert "check whether it is the same" in caplog.text


def test_a_station_another_entry_completes_does_not_hide_one(
    index: CountryIndex, caplog: pytest.LogCaptureFixture
) -> None:
    chargers, stats = merged(index, [osm(1, SOUTH["location"][1])], BARE, SOUTH)
    assert set(chargers) == {"osm:node/1", "ev:primjer-jug"}
    assert (stats["added"], stats["completed"], caplog.text) == (1, 1, "")


def test_another_companys_station_does_not_hide_an_entry(index: CountryIndex) -> None:
    tesla = osm(1, NORTH["location"][1], operator="Tesla")
    assert "ev:primjer-sjever" in merged(index, [tesla], NORTH)[0]
    # an entry that names no company gives way to any station, and alone says only that cars can charge there
    table = {k: v for k, v in NORTH.items() if k not in {"operator", "fast", "maxKw"}}
    assert merged(index, [tesla], table)[0] == {tesla.id: tesla}
    alone = merged(index, [], table)[0]["ev:primjer-sjever"]
    assert (alone.fast, alone.max_kw, alone.operator) == (None, None, None)


def test_a_station_still_being_built_does_not_hide_an_entry(index: CountryIndex) -> None:
    building = osm(1, NORTH["location"][1], status=Status.CONSTRUCTION)
    assert "ev:primjer-sjever" in merged(index, [building], NORTH)[0]


def test_an_entry_outside_the_region_is_left_out(index: CountryIndex) -> None:
    assert merged(index, [], NORTH | {"location": [18.0, 45.5]})[0] == {}


def test_an_entry_unchecked_for_a_year_is_reported_and_kept(
    index: CountryIndex, caplog: pytest.LogCaptureFixture
) -> None:
    assert merged(index, [], NORTH, today=date(2027, 12, 27))[1]["to_check"] == 0
    chargers, stats = merged(index, [], NORTH, today=date(2027, 12, 28))
    assert stats["to_check"] == 1 and "ev:primjer-sjever" in chargers
    assert "not checked for a year" in caplog.text


def test_the_products_say_what_came_from_the_list(index: CountryIndex) -> None:
    table = {k: v for k, v in SOUTH.items() if k not in {"operator", "fast", "maxKw"}}
    chargers, _ = merged(index, [osm(1, 45.7), osm(2, 45.9)], BARE, table)
    croatia = charger_statistics(chargers.values())["HR"]
    assert croatia["handKept"] == {"added": 1, "completed": 1}
    assert (croatia["count"], croatia["fast"], croatia["unknownSpeed"]) == (3, 1, 2)

    document = fast_chargers(chargers.values())
    assert document["retrievedAt"] == READ.isoformat()  # when OpenStreetMap was read, not the list
    assert "hand-kept" in document["attribution"]
    assert "hand-kept" not in fast_chargers([osm(3, 45.9)])["attribution"]

    tile = _charger(chargers["osm:node/1"].to_feature()["properties"])
    assert (tile["sourceUrl"], tile["sourceChecked"]) == (NORTH["source"], "2026-12-27")
    assert tile["sources"] == "manual,openstreetmap"
    plain = _charger(osm(3, 45.9).to_feature()["properties"])
    assert (plain["sources"], plain["sourceUrl"], plain["sourceChecked"]) == (None, None, None)


def test_a_build_uses_the_list_and_credits_it(make_build: Any, tmp_path: Path) -> None:
    make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))
    built = pipeline.build(
        config.Paths(tmp_path / "data"),
        [config.COUNTRY_BY_CODE["HR"]],
        now=datetime(2026, 12, 27, 12, tzinfo=UTC),
        allow_drop=True,
        chargers_by_hand=write(tmp_path, NORTH),
    )
    assert "ev:primjer-sjever" in (built / "chargers.ndjson").read_text(encoding="utf-8")
    manifest = (built / "manifest.json").read_text(encoding="utf-8")
    assert '"manual"' in manifest and '"charger_list_added": 1' in manifest
    assert charger_list.ID_PREFIX == "ev:"
