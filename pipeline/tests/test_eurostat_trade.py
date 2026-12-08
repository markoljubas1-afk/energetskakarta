"""Imports and exports by partner against Eurostat's real answers of 2026-12-03.

The fixture holds the ten datasets' answers of that day (CC BY 4.0), trimmed by keeping the last two periods
(yearly: 2023 and 2024; monthly: 2026-09 and 2026-10) and only the cells with a value, re-encoded as the same
JSON-stat. The partner groups (EU27_2020 …) are kept, as Eurostat sends them.
"""

from __future__ import annotations

import copy
import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap import cli, publish
from energymap.eurostat import trade
from energymap.eurostat.renewables import EurostatDataError, EurostatSourceError

NOW = datetime(2026, 12, 3, 20, 0, tzinfo=UTC)
FIXTURE = Path(__file__).parent / "fixtures" / "eurostat_trade.json"


@pytest.fixture
def answers() -> dict[str, dict[str, Any]]:
    loaded: dict[str, dict[str, Any]] = json.loads(FIXTURE.read_text(encoding="utf-8"))
    return loaded


def series(document: trade.Trade, geo: str, commodity: str, flow: str, frequency: str) -> trade.Series:
    found = [
        each
        for each in document.countries[geo]
        if (each.commodity, each.flow, each.frequency) == (commodity, flow, frequency)
    ]
    assert len(found) == 1, f"{geo} {commodity} {flow} {frequency}"
    return found[0]


def test_croatias_trade_by_partner(answers: dict[str, dict[str, Any]]) -> None:
    document = trade.trade_document(answers, NOW)
    electricity = series(document, "HR", "electricity", "import", "year")
    assert electricity.periods == ["2023", "2024"] and electricity.unit == "GWh"
    assert electricity.total[-1] == 13010.2
    assert {code: values[-1] for code, values in electricity.partners.items()} == {
        "BA": 2049.2,
        "HU": 4023.8,
        "RS": 641.4,
        "SI": 6295.8,
    }
    # monthly gas in GWh (7,088.2 TJ / 3.6), provisional, from the United States and Hungary
    gas = series(document, "HR", "gas", "import", "month")
    assert gas.periods == ["2026-09", "2026-10"]
    assert gas.total == [2000.194, 1968.944] and gas.flags == [None, "p"]
    assert {code: values[-1] for code, values in gas.partners.items() if values[-1]} == {
        "HU": 646.306,
        "US": 1322.639,
    }
    # the LNG is the part that came by sea, never more than all the gas
    lng = series(document, "HR", "lng", "import", "month")
    assert lng.total == [2000.194, 1322.639]
    assert all(part <= whole for part, whole in zip(lng.total, gas.total, strict=True))
    crude = series(document, "HR", "crude", "import", "year")
    assert crude.total[-1] == 1807.2 and crude.partners["AZ"][-1] == 1237.7 and crude.unit == "kt"
    assert document.flag_labels == {"p": "provisional"}
    assert document.datasets["nrg_ti_gasm"].url.endswith("/nrg_ti_gasm/default/table")


def test_groups_are_left_out_and_partners_add_up_to_the_total(answers: dict[str, dict[str, Any]]) -> None:
    document = trade.trade_document(answers, NOW)
    codes = {code for each in document.countries.values() for one in each for code in one.partners}
    assert not codes & trade.GROUPS
    # Eurostat's EL and UK are published as ISO codes
    products = series(document, "HR", "products", "import", "year")
    assert products.partners["GR"][-1] == 227.5 and "EL" not in products.partners
    assert "UK" not in codes
    # residual partners keep Eurostat's code, with its name
    assert document.partner_labels["NSP"] == "Not specified"
    # Croatia's crude oil exports are listed under Hungary and under the EU: counted once
    assert series(document, "HR", "crude", "export", "year").partners == {"HU": [286.3, 195.4]}


def test_a_country_has_only_what_eurostat_has(answers: dict[str, dict[str, Any]]) -> None:
    document = trade.trade_document(answers, NOW)
    bosnia = {(each.commodity, each.flow, each.frequency) for each in document.countries["BA"]}
    assert ("gas", "import", "month") not in bosnia and ("electricity", "import", "year") in bosnia
    # Bosnia and Herzegovina's oil ends in 2023
    assert series(document, "BA", "crude", "import", "year").periods == ["2023"]


def test_partners_that_do_not_add_up_are_refused(answers: dict[str, dict[str, Any]]) -> None:
    broken = copy.deepcopy(answers)
    answer = broken["nrg_ti_eh"]
    index = answer["dimension"]["partner"]["category"]["index"]
    position = next(
        int(key)
        for key in answer["value"]
        if (int(key) // _stride(answer, "partner")) % len(index) == index["TOTAL"]
    )
    answer["value"][str(position)] += 100.0
    with pytest.raises(EurostatDataError, match="add up"):
        trade.trade_document(broken, NOW)


def _stride(answer: dict[str, Any], name: str) -> int:
    sizes = answer["size"][answer["id"].index(name) + 1 :]
    stride = 1
    for size in sizes:
        stride *= size
    return int(stride)


def test_a_missing_dataset_an_unknown_one_or_an_error_is_refused(answers: dict[str, dict[str, Any]]) -> None:
    without = {name: answer for name, answer in answers.items() if name != "nrg_ti_eh"}
    with pytest.raises(EurostatDataError, match="no yearly electricity import"):
        trade.trade_document(without, NOW)
    with pytest.raises(EurostatSourceError, match="not one of"):
        trade.trade_document({**answers, "nrg_ind_ren": answers["nrg_ti_eh"]}, NOW)
    with pytest.raises(EurostatSourceError, match="error"):
        trade.trade_document({**answers, "nrg_ti_eh": {"error": {"status": 400, "label": "bad"}}}, NOW)


def test_publishes_and_refuses_an_answer_that_lost_data(
    answers: dict[str, dict[str, Any]], tmp_path: Path
) -> None:
    store = publish.DirectoryStore(tmp_path)
    document = trade.trade_document(answers, NOW)
    trade.publish_trade(store, document)
    published = json.loads((tmp_path / trade.KEY).read_text(encoding="utf-8"))
    assert published["countries"]["HR"][0]["commodity"] == "electricity"
    assert trade.parse(published) == document
    shorter = copy.deepcopy(answers)
    del shorter["nrg_ti_gasm"]
    with pytest.raises(EurostatDataError, match="gas import month: gone"):
        trade.publish_trade(store, trade.trade_document(shorter, NOW))
    # the published document is unchanged
    assert json.loads((tmp_path / trade.KEY).read_text(encoding="utf-8")) == published


def test_publishes_over_a_document_of_the_scope_before(
    answers: dict[str, dict[str, Any]], tmp_path: Path
) -> None:
    """Faza AX: the bucket held eight countries when the scope grew to ten (eurostat-update of 2026-12-08)."""
    store = publish.DirectoryStore(tmp_path)
    document = trade.trade_document(answers, NOW)
    trade.publish_trade(store, document)
    before = json.loads((tmp_path / trade.KEY).read_text(encoding="utf-8"))
    for code in ("AL", "XK"):
        del before["countries"][code]
    (tmp_path / trade.KEY).write_text(json.dumps(before), encoding="utf-8")
    with pytest.raises(EurostatDataError, match="countries must be exactly"):
        trade.parse(before)
    trade.publish_trade(store, document)
    assert set(json.loads((tmp_path / trade.KEY).read_text(encoding="utf-8"))["countries"]) == set(trade.GEOS)
    # a country of the old document still counts: one that lost a series is refused
    shorter = copy.deepcopy(answers)
    del shorter["nrg_ti_gasm"]
    (tmp_path / trade.KEY).write_text(json.dumps(before), encoding="utf-8")
    with pytest.raises(EurostatDataError, match="HR gas import month: gone"):
        trade.publish_trade(store, trade.trade_document(shorter, NOW))
    # a published document that is not one at all still stops the publication
    (tmp_path / trade.KEY).write_text('{"countries": {"HR": [{"commodity": "coal"}]}}', encoding="utf-8")
    with pytest.raises(EurostatDataError, match="cannot be read"):
        trade.publish_trade(store, document)


def test_cli_fetches_every_dataset_and_publishes(
    answers: dict[str, dict[str, Any]],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    asked: list[str] = []

    def handle(request: httpx.Request) -> httpx.Response:
        dataset = request.url.path.rsplit("/", 1)[-1]
        asked.append(dataset)
        assert request.url.params.get_list("geo") == list(trade.GEOS)
        since = request.url.params["sinceTimePeriod"]
        assert since == ("2024-01" if dataset.endswith("m") else "2015")
        if dataset.endswith("gas") or dataset.endswith("gasm"):
            assert request.url.params.get_list("unit") == ["TJ_GCV"]
        return httpx.Response(200, json=answers[dataset])

    monkeypatch.setattr(cli, "make_client", lambda: httpx.Client(transport=httpx.MockTransport(handle)))
    monkeypatch.setattr(cli, "datetime", _Frozen)
    data, out = tmp_path / "data", tmp_path / "out"
    assert cli.main(["eurostat", "trade-fetch", "--data-dir", str(data)]) == 0
    assert sorted(asked) == sorted(source.dataset for source in trade.SOURCES)
    summary = json.loads(capsys.readouterr().out)
    assert summary["HR"]["electricity import year"] == "2024: 13010.2 GWh"
    assert cli.main(["eurostat", "trade-publish-dir", "--data-dir", str(data), "--out", str(out)]) == 0
    assert (out / "eurostat" / "trade.json").exists()


class _Frozen(datetime):
    @classmethod
    def now(cls, tz: Any = None) -> _Frozen:
        return cls(2026, 12, 3, 20, 0, tzinfo=tz)
