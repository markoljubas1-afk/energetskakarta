"""Daily gas storage by country (S-1) against a mocked AGSI; operators and figures are invented."""

from __future__ import annotations

import json
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap import publish
from energymap.gas import agsi, storage_days

NOW = datetime(2026, 12, 3, 20, 0, tzinfo=UTC)
KEY = "test-key-not-a-real-one"
SCOPE = frozenset({"HR", "AT"})


def facility(name: str, eic: str, country: str) -> dict[str, Any]:
    return {
        "name": name, "type": "DSR", "eic": eic, "country": country, "company": f"{country}-SSO",
        "url": f"https://agsi.gie.eu/api?country={country}&company={country}-SSO&facility={eic}",
    }  # fmt: skip


LISTING = [
    {
        "name": "Skladiste Primjer", "short_name": "Primjer", "type": "SSO", "eic": "HR-SSO", "country": "HR",
        "url": "https://agsi.gie.eu/api?country=HR&company=HR-SSO",
        "facilities": [facility("UGS Primjer", "HR-UGS", "HR")],
    },
    {
        "name": "Speicher Beispiel", "short_name": "Beispiel", "type": "SSO", "eic": "AT-SSO",
        "country": "AT",
        "url": "https://agsi.gie.eu/api?country=AT&company=AT-SSO",
        "facilities": [facility("Speicher Eins", "AT-ONE", "AT"), facility("Speicher Zwei", "AT-TWO", "AT")],
    },
]  # fmt: skip


def row(
    day: str, stored: str, capacity: str, inj: str = "0", wd: str = "0", status: str = "C"
) -> dict[str, Any]:
    full = "-" if stored == "-" else f"{float(stored) / float(capacity) * 100:.2f}"
    return {
        "gasDayStart": day,
        "full": full,
        "gasInStorage": stored,
        "workingGasVolume": capacity,
        "injection": inj,
        "withdrawal": wd,
        "status": status,
    }


# newest first, as the platform answers
ROWS: dict[str, list[dict[str, Any]]] = {
    "HR-UGS": [
        row("2026-12-02", "3.5", "4.77", wd="40", status="E"),
        row("2026-12-01", "3.55", "4.77", wd="38"),
        row("2025-12-02", "3.2", "4.77", wd="30"),
        row("2025-09-30", "4.7", "4.77"),  # before the window: dropped
    ],
    "AT-ONE": [row("2026-12-02", "10", "20", wd="100"), row("2026-12-01", "10.1", "20", wd="90")],
    # the second facility did not report 1 December: Austria has no total that day
    "AT-TWO": [row("2026-12-02", "30", "60", wd="200")],
}


def platform(request: httpx.Request, rows: dict[str, list[dict[str, Any]]] = ROWS) -> httpx.Response:
    if request.headers.get("x-key") != KEY:
        return httpx.Response(401, json={"error": "access denied"})
    if request.url.path == "/api/about":
        return httpx.Response(200, json=LISTING)
    size = int(request.url.params["size"])
    page = int(request.url.params.get("page", "1"))
    found = rows[request.url.params["facility"]]
    pages = max(1, -(-len(found) // size))
    return httpx.Response(200, json={"last_page": pages, "data": found[(page - 1) * size : page * size]})


def client(rows: dict[str, list[dict[str, Any]]] = ROWS) -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(lambda request: platform(request, rows)))


@pytest.fixture(autouse=True)
def _key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(agsi.KEY_ENV, KEY)


def test_the_window_starts_with_the_previous_gas_year() -> None:
    assert storage_days.window_start(date(2026, 12, 3)) == date(2025, 10, 1)
    assert storage_days.window_start(date(2026, 9, 30)) == date(2024, 10, 1)
    assert storage_days.window_start(date(2026, 10, 1)) == date(2025, 10, 1)


def test_a_country_day_adds_its_facilities_up_and_needs_all_of_them() -> None:
    found = storage_days.collect(client(), SCOPE, 400, date(2025, 10, 1))
    hr = found["HR"]
    assert sorted(hr) == ["2025-12-02", "2026-12-01", "2026-12-02"]
    assert hr["2026-12-02"].estimated and hr["2026-12-02"].withdrawal_gwh == 40
    # 40 of 80 TWh; withdrawals added up; 1 December is missing one facility, so Austria has no total
    assert sorted(found["AT"]) == ["2026-12-02"]
    at = found["AT"]["2026-12-02"]
    assert (at.full, at.stored_twh, at.withdrawal_gwh, at.estimated) == (50.0, 40.0, 300.0, False)


def test_a_facility_that_cannot_be_read_leaves_its_country_out() -> None:
    def failing(request: httpx.Request) -> httpx.Response:
        if request.url.params.get("facility") == "AT-TWO":
            return httpx.Response(500)
        return platform(request)

    found = storage_days.collect(
        httpx.Client(transport=httpx.MockTransport(failing)), SCOPE, 400, date(2025, 10, 1)
    )
    assert sorted(found) == ["HR"]


def test_the_document_runs_day_by_day_and_a_correction_replaces_the_published_day(tmp_path: Path) -> None:
    store = publish.DirectoryStore(tmp_path)
    first = storage_days.publish_days(store, client(), SCOPE, NOW, days=400)
    assert first.start == "2025-10-01" and first.days[0] == "2025-12-02" and first.days[-1] == "2026-12-02"
    assert len(first.days) == 366  # every day from the first to the last, empty where nothing was reported
    hr = first.countries["HR"]
    assert hr.full[-1] == round(3.5 / 4.77 * 100, 2) and hr.estimated[-1]
    assert hr.full[1] is None
    # the next morning the platform confirms 2 December with another figure, and the old days stay
    corrected = {**ROWS, "HR-UGS": [row("2026-12-02", "3.49", "4.77", wd="41")]}
    second = storage_days.publish_days(store, client(corrected), SCOPE, NOW, days=14)
    hr = second.countries["HR"]
    assert hr.withdrawal_gwh[-1] == 41 and not hr.estimated[-1]
    assert hr.full[0] == round(3.2 / 4.77 * 100, 2)
    published = json.loads((tmp_path / "gas" / "storage-days.json").read_text(encoding="utf-8"))
    assert published["attribution"] == agsi.ATTRIBUTION and "storedTwh" in published["countries"]["HR"]


def test_days_before_the_window_are_dropped_from_what_is_published(tmp_path: Path) -> None:
    store = publish.DirectoryStore(tmp_path)
    storage_days.publish_days(store, client(), SCOPE, NOW, days=400)
    # a year on, the window starts on 1 October 2026: December 2025 falls out
    later = datetime(2027, 12, 3, 20, 0, tzinfo=UTC)
    fresh = {
        "HR-UGS": [row("2027-12-02", "3.6", "4.77")],
        "AT-ONE": [row("2027-12-02", "10", "20")],
        "AT-TWO": [row("2027-12-02", "30", "60")],
    }
    document = storage_days.publish_days(store, client(fresh), SCOPE, later, days=14)
    assert document.start == "2026-10-01" and document.days[0] == "2026-12-01"


def test_a_run_reads_the_whole_window_only_when_the_published_document_does_not_reach_it() -> None:
    today = date(2026, 12, 3)
    assert storage_days.days_to_read({}, today, None) == 429
    assert storage_days.days_to_read({}, today, 20) == 20
    reached = storage_days.published_days(
        {
            "version": 1, "generatedAt": "x", "start": "2025-10-01", "days": ["2025-10-01"],
            "countries": {"HR": {"full": [80.0], "storedTwh": [3.8], "injectionGwh": [0.0],
                                 "withdrawalGwh": [0.0], "estimated": [False]}},
        }
    )  # fmt: skip
    assert storage_days.days_to_read(reached, today, None) == storage_days.RECENT_DAYS


def test_nothing_is_published_when_the_latest_day_is_stale(tmp_path: Path) -> None:
    store = publish.DirectoryStore(tmp_path)
    late = datetime(2026, 12, 20, 20, 0, tzinfo=UTC)
    with pytest.raises(storage_days.StorageDaysError, match="too old"):
        storage_days.publish_days(store, client(), SCOPE, late, days=400)
    assert not (tmp_path / "gas" / "storage-days.json").exists()


def test_nothing_is_published_when_no_country_reported(tmp_path: Path) -> None:
    store = publish.DirectoryStore(tmp_path)
    silent: dict[str, list[dict[str, Any]]] = {"HR-UGS": [], "AT-ONE": [], "AT-TWO": []}
    with pytest.raises(storage_days.StorageDaysError, match="no country"):
        storage_days.publish_days(store, client(silent), SCOPE, NOW, days=14)
    assert not (tmp_path / "gas" / "storage-days.json").exists()


def test_a_document_whose_series_do_not_match_its_days_is_refused() -> None:
    with pytest.raises(ValueError, match="does not match"):
        storage_days.StorageDays.model_validate(
            {
                "generatedAt": "x", "start": "2025-10-01", "days": ["2025-10-01", "2025-10-02"],
                "countries": {"HR": {"full": [80.0], "storedTwh": [3.8], "injectionGwh": [0.0],
                                     "withdrawalGwh": [0.0], "estimated": [False]}},
            }
        )  # fmt: skip
