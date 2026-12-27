"""The file the website finds the nearest fast charging station in."""

from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

import pytest

from conftest import BuildFactory
from energymap.fast_chargers import FAST_CHARGERS_FILE, FIELDS, fast_chargers
from energymap.schema import ChargingStation


def station(number: int, *, read: str = "2026-12-27T12:00:00Z", **given: Any) -> ChargingStation:
    return ChargingStation.model_validate(
        {
            "id": f"osm:node/{number}",
            "name": None,
            "operator": None,
            "points": None,
            "country": "HR",
            "location": (16.4412345, 43.5112345),
            "status": "operating",
            "provenance": [
                {
                    "source": "openstreetmap",
                    "source_id": f"node/{number}",
                    "license": "ODbL-1.0",
                    "retrieved_at": read,
                }
            ],
            **given,
        }
    )


def test_a_fast_station_brings_what_its_row_says() -> None:
    result = fast_chargers(
        [
            station(
                1,
                fast=True,
                name="Kaufland",
                operator="ELEN",
                max_kw=50,
                access="customers",
                sockets=[{"kind": "ccs", "count": 2}, {"kind": "type2", "count": None}],
            )
        ]
    )
    assert result["fields"] == list(FIELDS)
    assert result["stations"] == [
        ["osm:node/1", 16.44123, 43.51123, "Kaufland", "ELEN", 50.0, "ccs:2,type2:", "customers", "HR"]
    ]
    assert result["unknown"] == []


def test_what_is_not_stated_stays_empty() -> None:
    """Fast by its plug alone: the page then says that the power is not given."""
    row = fast_chargers([station(1, fast=True)])["stations"][0]
    assert dict(zip(FIELDS, row, strict=True)) == {
        "id": "osm:node/1", "lon": 16.44123, "lat": 43.51123, "name": None, "operator": None,
        "maxKw": None, "sockets": None, "access": None, "country": "HR",
    }  # fmt: skip


def test_a_station_of_unknown_speed_is_only_a_place_and_a_slow_one_is_left_out() -> None:
    result = fast_chargers([station(1, fast=None, name="Hotel"), station(2, fast=False)])
    assert result["stations"] == []
    assert result["unknown"] == [[16.441, 43.511]]


@pytest.mark.parametrize("fast", [True, None])
@pytest.mark.parametrize("given", [{"status": "planned"}, {"access": "private"}])
def test_nobody_is_sent_where_they_cannot_charge(fast: bool | None, given: dict[str, str]) -> None:
    result = fast_chargers([station(1, fast=fast, **given)])
    assert result["stations"] == [] and result["unknown"] == []


def test_the_file_says_where_it_is_from_and_when_it_was_read() -> None:
    result = fast_chargers(
        [station(1, fast=True), station(2, fast=None, read="2026-12-27T13:00:00Z"), station(3, fast=True)]
    )
    assert (result["version"], result["source"], result["license"]) == (1, "openstreetmap", "ODbL-1.0")
    assert result["attribution"] == "© OpenStreetMap contributors"
    assert result["retrievedAt"] == "2026-12-27T13:00:00+00:00"
    assert fast_chargers([])["retrievedAt"] is None


def test_every_build_has_the_file(make_build: BuildFactory) -> None:
    build = make_build(datetime(2026, 9, 16, 12, tzinfo=UTC))
    content = json.loads((build / FAST_CHARGERS_FILE).read_text(encoding="utf-8"))
    lines = (build / "chargers.ndjson").read_text(encoding="utf-8").splitlines()
    stations = [json.loads(line)["properties"] for line in lines if line.strip()]
    usable = [p for p in stations if p["status"] == "operating" and p["access"] != "private"]
    assert usable, "the fixture has a charging station in use"
    assert [row[0] for row in content["stations"]] == [p["id"] for p in usable if p["fast"] is True]
    assert len(content["unknown"]) == sum(p["fast"] is None for p in usable)
