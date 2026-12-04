"""The survey of LNG terminals on GIE ALSI (plan "LNG", step LNG-1) against a mocked platform.

The listing follows the shape of AGSI's (manual v007, 2.1), with LNG operators; the row's fields are
deliberately ones the survey does not know, since finding out which fields come is its purpose. Operators,
codes and figures are invented, to test the survey, not to describe real terminals.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import httpx
import pytest

from energymap.gas import agsi, alsi

NOW = datetime(2026, 12, 2, 21, 0, tzinfo=UTC)
SCOPE = frozenset({"HR", "IT"})
KEY = "test-key-not-a-real-one"

LISTING: dict[str, Any] = {
    "LSO": {"Europe": {
        "Croatia": [
            {"name": "LNG Primjer d.o.o.", "short_name": "LNG Primjer", "type": "LSO",
             "eic": "31X-LNGPRIMJER-A", "country": "hr", "url": "/api?country=hr&company=31X-LNGPRIMJER-A",
             "facilities": [
                 {"name": "Terminal Primjer", "type": "LNG Terminal", "eic": "31W-TERMINAL---B",
                  "country": "hr",
                  "url": "/api?country=hr&company=31X-LNGPRIMJER-A&facility=31W-TERMINAL---B"},
             ]},
        ],
        "Spain": [
            {"name": "Terminal Ejemplo", "short_name": "Ejemplo", "type": "LSO", "eic": "18X-EJEMPLO----C",
             "country": "es", "url": "/api?country=es&company=18X-EJEMPLO----C", "facilities": []},
        ],
        "Italy": [
            {"name": "Esempio GNL", "short_name": "Esempio", "type": "LSO", "eic": "26X-ESEMPIO----D",
             "country": "it", "url": "/api?country=it&company=26X-ESEMPIO----D",
             "facilities": [
                 # a terminal the listing gives no address for is reported, and the survey goes on
                 {"name": "FSRU Esempio", "type": "LNG Terminal", "eic": "26W-FSRU-------E", "country": "it",
                  "url": ""},
             ]},
        ],
    }},
    "SSO": {"Europe": {"Croatia": [
        {"name": "Skladiste Primjer", "short_name": "Skladiste", "type": "SSO", "eic": "31X-SKLADISTE--F",
         "country": "hr", "url": "/api?country=hr&company=31X-SKLADISTE--F", "facilities": []},
    ]}},
}  # fmt: skip

ROW = {
    "name": "Terminal Primjer", "code": "31W-TERMINAL---B", "gasDayStart": "2026-12-01",
    "inventory": {"lng": "120.5", "gwh": "805.1"}, "sendOut": "98.7", "dtmi": {"lng": "140", "gwh": "935"},
    "dtrs": "180.2", "status": "C",
}  # fmt: skip


def platform(request: httpx.Request) -> httpx.Response:
    assert request.url.host == "alsi.gie.eu"
    if request.headers.get("x-key") != KEY:
        return httpx.Response(401, json={"error": "access denied"})
    if request.url.path == "/api/about":
        assert request.url.params["show"] == "listing"
        return httpx.Response(200, json=LISTING)
    assert request.url.path == "/api" and request.url.params["size"] == "1"
    # the dataset's own query survives the added parameter
    assert request.url.params["company"] in ("31X-LNGPRIMJER-A", "26X-ESEMPIO----D")
    return httpx.Response(200, json={"last_page": 400, "total": 1, "gas_day": "2026-12-01", "data": [ROW]})


def client() -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(platform))


def test_lists_the_lng_terminals_in_scope_and_keeps_one_whole_row_of_each(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(agsi.KEY_ENV, KEY)
    document = alsi.survey(client(), NOW, SCOPE)

    found = [(d["country"], d["company"], d["facility"], d["kind"]) for d in document["datasets"]]
    assert found == [
        ("HR", "LNG Primjer", "", "company"),
        ("HR", "LNG Primjer", "Terminal Primjer", "LNG Terminal"),
        ("IT", "Esempio", "", "company"),
        ("IT", "Esempio", "FSRU Esempio", "LNG Terminal"),
    ]  # storage is not an LNG terminal, and Spain is out of scope
    terminal = document["datasets"][1]
    # the whole row, nested figures included: which fields come is what the survey is for
    assert terminal["latest"] == ROW
    assert document["rowFields"] == sorted(ROW)
    assert document["answerFields"] == ["data", "gas_day", "last_page", "total"]
    assert document["datasets"][3]["latest"] is None
    assert "no address" in document["datasets"][3]["error"]

    table = alsi.markdown(document)
    assert '"inventory":{"lng":"120.5","gwh":"805.1"}' in table
    assert "| IT | Esempio | FSRU Esempio | LNG Terminal | `` | greška: " in table
    assert alsi.ATTRIBUTION in table
    assert KEY not in table and KEY not in str(document)


def test_a_long_row_is_cut_in_the_table_but_kept_whole_in_the_document(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(agsi.KEY_ENV, KEY)
    document = alsi.survey(client(), NOW, SCOPE)
    document["datasets"][1]["latest"] = {**ROW, "info": "x" * 1000}
    line = next(line for line in alsi.markdown(document).splitlines() if "| Terminal Primjer |" in line)
    assert "…" in line and len(line) < alsi.SHOWN_CHARS + 200


def test_a_refused_key_and_an_empty_listing_are_errors(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(agsi.KEY_ENV, "wrong")
    with pytest.raises(agsi.AgsiError, match="HTTP 401"):
        alsi.survey(client(), NOW, SCOPE)
    monkeypatch.setenv(agsi.KEY_ENV, KEY)
    with pytest.raises(agsi.AgsiError, match="no LNG terminal for ME"):
        alsi.survey(client(), NOW, frozenset({"ME"}))


def test_an_answer_without_rows_says_why(monkeypatch: pytest.MonkeyPatch) -> None:
    def empty(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/about":
            return httpx.Response(200, json=LISTING)
        return httpx.Response(
            200,
            json={"data": [], "dataset": "", "error": "", "message": "no data for this period", "total": 0,
                  "last_page": 0},
        )  # fmt: skip

    monkeypatch.setenv(agsi.KEY_ENV, KEY)
    document = alsi.survey(httpx.Client(transport=httpx.MockTransport(empty)), NOW, SCOPE)
    reasons = [entry["error"] for entry in document["datasets"] if entry["url"]]
    assert reasons and all("message='no data for this period', total=0, last_page=0" in r for r in reasons)
