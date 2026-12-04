"""LNG terminals per gas day (plan "LNG", step LNG-2) against a mocked ALSI.

The rows have the fields the live survey of 2026-12-04 returned; operators, codes and figures are invented.
"""

from __future__ import annotations

import json
import logging
from datetime import UTC, date, datetime, timedelta
from typing import Any

import httpx
import pytest

from energymap import publish
from energymap.gas import alsi, lng

NOW = datetime(2026, 12, 3, 20, 0, tzinfo=UTC)
KEY = "test-key-not-a-real-one"
SCOPE = frozenset({"HR", "IT"})
LATEST = date(2026, 12, 2)


def facility(name: str, eic: str, country: str, company: str, kind: str) -> dict[str, Any]:
    return {
        "name": name, "type": kind, "eic": eic, "country": country,
        "url": f"/api?country={country}&company={company}&facility={eic}",
    }  # fmt: skip


def operator(name: str, eic: str, country: str, facilities: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "name": name, "short_name": name, "type": "LSO", "eic": eic, "country": country,
        "url": f"/api?country={country}&company={eic}", "facilities": facilities,
    }  # fmt: skip


LISTING = {
    "LSO": {"Europe": {
        "Croatia": [
            operator("LNG Primjer", "HR-LSO", "hr", [
                facility("Terminal Primjer", "HR-T", "hr", "HR-LSO", "FSRU"),
            ]),
        ],
        "Italy": [
            # the same terminal under its former operator, whose history ended long before the window
            operator("Vecchio GNL", "IT-OLD", "it", [
                facility("Esempio (historical)", "IT-P", "it", "IT-OLD", "LAND"),
            ]),
            operator("Nuovo GNL", "IT-NEW", "it", [
                facility("Esempio", "IT-P", "it", "IT-NEW", "LAND"),
                facility("Altro", "IT-A", "it", "IT-NEW", "FSRU"),
            ]),
        ],
    }},
}  # fmt: skip


def row(
    day: date, name: str, *, send_out: float = 90.0, inventory: float = 120.0, status: str = "C"
) -> dict[str, Any]:
    return {
        "name": name, "type": "FSRU",
        "gasDayStart": day.isoformat(), "gasDayEnd": (day + timedelta(1)).isoformat(),
        "inventory": {"lng": str(inventory), "gwh": str(round(inventory * 6.44, 1))},
        "sendOut": str(send_out), "dtmi": {"lng": "140", "gwh": "901.6"}, "dtrs": "102.4",
        "contractedCapacity": "94.5", "availableCapacity": "7.9", "status": status,
        "latitude": "45.032", "longitude": "14.5747", "updatedAt": "2026-12-03 08:38:23", "info": [],
    }  # fmt: skip


class Platform:
    """A mocked ALSI: each facility's rows newest first, paged like the platform."""

    def __init__(self, rows: dict[str, list[dict[str, Any]]], failing: frozenset[str] = frozenset()) -> None:
        self.rows = rows
        self.failing = failing
        self.asked: dict[str, int] = {}

    def __call__(self, request: httpx.Request) -> httpx.Response:
        assert request.url.host == "alsi.gie.eu"
        if request.headers.get("x-key") != KEY:
            return httpx.Response(
                200, json={"error": "access denied", "message": "Invalid or missing API key"}
            )
        if request.url.path == "/api/about":
            return httpx.Response(200, json=LISTING)
        params = request.url.params
        terminal = f"{params['company']}/{params['facility']}"
        if terminal in self.failing:
            return httpx.Response(500)
        size, page = int(params["size"]), int(params["page"])
        self.asked[terminal] = self.asked.get(terminal, 0) + size
        rows = self.rows.get(terminal, [])
        pages = max(1, -(-len(rows) // size))
        return httpx.Response(
            200,
            json={"last_page": pages, "total": len(rows), "data": rows[(page - 1) * size : page * size]},
        )


def history(name: str, newest: date, count: int, **figures: Any) -> list[dict[str, Any]]:
    return [row(newest - timedelta(n), name, **figures) for n in range(count)]


def rows_for(newest: date = LATEST) -> dict[str, list[dict[str, Any]]]:
    return {
        "HR-LSO/HR-T": history("Terminal Primjer", newest, 450),
        "IT-OLD/IT-P": history("Esempio (historical)", date(2025, 2, 28), 300),
        "IT-NEW/IT-P": history("Esempio", newest, 450),
        "IT-NEW/IT-A": history("Altro", newest, 450),
    }


@pytest.fixture(autouse=True)
def key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(alsi.KEY_ENV, KEY)


def run(store: publish.ObjectStore, platform: Platform, now: datetime = NOW) -> lng.LngDays:
    with httpx.Client(transport=httpx.MockTransport(platform)) as client:
        return lng.publish_lng(store, client, SCOPE, now)


def test_a_first_run_keeps_the_whole_window_and_one_terminal_per_code() -> None:
    store = publish.MemoryStore()
    platform = Platform(rows_for())
    document = run(store, platform)
    assert platform.asked["HR-LSO/HR-T"] >= lng.WINDOW_DAYS
    assert document.days[0] == lng.window_start(NOW.date()).isoformat() and document.days[-1] == "2026-12-02"
    assert len(document.days) == lng.WINDOW_DAYS - 1  # the window ends today; the latest gas day is yesterday
    # Panigaglia's former operator is not a second terminal: its days are all before the window
    assert [t.id for t in document.terminals] == ["HR-T", "IT-A", "IT-P"]
    krk = document.terminals[0]
    assert (krk.name, krk.kind, krk.country, krk.operator, krk.lon, krk.lat) == (
        "Terminal Primjer", "FSRU", "HR", "LNG Primjer", 14.5747, 45.032,
    )  # fmt: skip
    assert (krk.inventory_lng[-1], krk.send_out_gwh[-1], krk.dtmi_lng[-1], krk.dtrs_gwh[-1]) == (
        120,
        90,
        140,
        102.4,
    )
    published = json.loads(store.get_bytes(lng.KEY) or b"")
    assert published["attribution"] == alsi.ATTRIBUTION
    assert published["units"]["sendOutGwh"] == "GWh/d"
    assert set(published["terminals"][0]) >= {"id", "operatorId", "inventoryLng", "sendOutGwh", "dtrsGwh"}


def test_an_impossible_figure_is_dropped_and_logged_and_the_rest_published(
    caplog: pytest.LogCaptureFixture,
) -> None:
    rows = rows_for()
    rows["HR-LSO/HR-T"][3] = row(LATEST - timedelta(3), "Terminal Primjer", send_out=500.0)
    rows["IT-NEW/IT-A"][5] = row(LATEST - timedelta(5), "Altro", inventory=-1.0)
    with caplog.at_level(logging.WARNING):
        document = run(publish.MemoryStore(), Platform(rows))
    krk, altro = document.terminals[0], document.terminals[1]
    assert krk.send_out_gwh[-4] is None and krk.inventory_lng[-4] == 120
    # a negative inventory is negative in both units: both are dropped
    assert altro.inventory_lng[-6] is None and altro.inventory_gwh[-6] is None
    assert sum("implausible ALSI figure dropped" in r.message for r in caplog.records) == 3
    # and the model itself refuses one, so nothing impossible is ever published
    payload = document.model_dump(mode="json", by_alias=True)
    payload["terminals"][0]["sendOutGwh"][-1] = 900
    with pytest.raises(ValueError, match="implausible"):
        lng.LngDays.model_validate(payload)


def test_a_later_run_reads_two_weeks_corrects_days_and_keeps_a_silent_terminal() -> None:
    store = publish.MemoryStore()
    run(store, Platform(rows_for()))
    later = NOW + timedelta(days=1)
    rows = rows_for(LATEST + timedelta(days=1))
    # yesterday's estimate is corrected the next morning
    rows["HR-LSO/HR-T"][1] = row(LATEST, "Terminal Primjer", send_out=95.5)
    platform = Platform(rows, failing=frozenset({"IT-NEW/IT-A"}))
    document = run(store, platform, later)
    assert platform.asked["HR-LSO/HR-T"] == lng.RECENT_DAYS
    assert (
        document.days[-1] == "2026-12-03" and document.days[0] == lng.window_start(later.date()).isoformat()
    )
    krk = next(t for t in document.terminals if t.id == "HR-T")
    assert krk.send_out_gwh[-2] == 95.5
    # the terminal that did not answer keeps what was published, and its new day is empty
    altro = next(t for t in document.terminals if t.id == "IT-A")
    assert altro.send_out_gwh[-2] == 90 and altro.send_out_gwh[-1] is None


def test_stale_or_unreadable_data_publishes_nothing() -> None:
    store = publish.MemoryStore()
    run(store, Platform(rows_for()))
    before = store.get_bytes(lng.KEY)
    with pytest.raises(lng.LngDataError, match="too old"):
        run(publish.MemoryStore(), Platform(rows_for(LATEST - timedelta(days=10))))
    failing = frozenset({"HR-LSO/HR-T", "IT-NEW/IT-P", "IT-NEW/IT-A"})
    with pytest.raises(lng.LngDataError, match="no terminal has a day"):
        run(publish.MemoryStore(), Platform(rows_for(), failing=failing))
    # a published document is never replaced by a failed run
    with pytest.raises(lng.LngDataError):
        run(store, Platform(rows_for(LATEST - timedelta(days=10))), NOW + timedelta(days=12))
    assert store.get_bytes(lng.KEY) == before


def test_the_alsi_key_is_required(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(alsi.KEY_ENV)
    with pytest.raises(Exception, match="ALSI_API_KEY is not set"):
        run(publish.MemoryStore(), Platform(rows_for()))
