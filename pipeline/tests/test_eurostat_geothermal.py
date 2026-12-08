"""Geothermal statistics (Faza G, step G-1) against the three answers the Statistics API gave on 2026-12-08.

The fixtures are Eurostat's real answers of that day (CC BY 4.0) for the ten countries, asked for from 2021:
gross electricity production (``nrg_bal_peh``), net capacity (``nrg_inf_epcrw``) and direct heat use
(``nrg_bal_c``) of geothermal energy, all to 2024. Countries without geothermal energy are an explicit 0.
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
from energymap.eurostat import geothermal, solar_capita
from energymap.eurostat.renewables import EurostatDataError, EurostatSourceError

NOW = datetime(2026, 12, 8, 18, 0, tzinfo=UTC)
FIXTURES = Path(__file__).parent / "fixtures"


def answer(name: str) -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads((FIXTURES / f"eurostat_geothermal_{name}.json").read_text("utf-8"))
    return loaded


def drop(body: dict[str, Any], geo: str, years: tuple[str, ...] | None = None) -> None:
    """Take a country's cells (some years, or all) out of an answer; geo and time are its last dimensions."""
    geos = body["dimension"]["geo"]["category"]["index"]
    times = body["dimension"]["time"]["category"]["index"]
    for year, t in times.items():
        if years is None or year in years:
            body["value"].pop(str(geos[geo] * len(times) + t), None)


@pytest.fixture
def answers() -> tuple[dict[str, Any], dict[str, Any], dict[str, Any]]:
    return answer("generation"), answer("capacity"), answer("heat")


def test_joins_the_three_figures_for_the_year_all_countries_share(
    answers: tuple[dict[str, Any], dict[str, Any], dict[str, Any]],
) -> None:
    document = geothermal.geothermal_document(*answers, NOW)
    assert document.year == 2024 and document.behind == []
    latest = {geo: years[-1] for geo, years in document.countries.items()}
    assert {geo: (each.gwh, each.mw, each.heat_tj) for geo, each in latest.items()} == {
        # Velika 1 stopped in May 2023: its 10 MW are still listed, its production is 0
        "HR": (0.0, 10.0, 172.8),
        "SI": (0.0, 0.0, 563.86),
        "HU": (12.0, 3.0, 3764.0),
        "RS": (0.0, 0.0, 66.534),
        "BA": (0.0, 0.0, 0.0),
        "ME": (0.0, 0.0, 0.0),
        "IT": (5674.966, 771.79, 4452.032),
        "AT": (0.0, 0.25, 559.299),
        "AL": (0.0, 0.0, 0.0),
        "XK": (0.0, 0.0, 0.0),
    }
    # a country without geothermal energy is a 0 for every year, never missing
    assert [each.year for each in document.countries["XK"]] == [2021, 2022, 2023, 2024]
    assert [each.gwh for each in document.countries["HR"]] == [89.7, 72.7, 20.6, 0.0]
    assert document.capacity.dataset == "nrg_inf_epcrw" and document.capacity.updated is not None
    published = geothermal.dump(document)
    assert published["countries"]["HU"][-1] == {
        "year": 2024,
        "gwh": 12.0,
        "mw": 3.0,
        "heatTj": 3764.0,
        "generationFlag": None,
        "capacityFlag": None,
        "heatFlag": None,
    }
    assert geothermal.parse(published) == document


def test_a_late_country_holds_the_year_back_and_one_far_behind_does_not(
    answers: tuple[dict[str, Any], dict[str, Any], dict[str, Any]],
) -> None:
    generation, capacity, heat = answers
    # Serbia's heat one year late: Eurostat's releases do not all come at once, so the year waits
    drop(heat, "RS", ("2024",))
    assert geothermal.geothermal_document(generation, capacity, heat, NOW).year == 2023
    # and Kosovo's capacity ending in 2022 as well: two years behind the newest, shown with its own year,
    # although the year of comparison is 2023 (the check once measured behind from that year and refused it)
    drop(capacity, "XK", ("2023", "2024"))
    both = geothermal.geothermal_document(generation, capacity, heat, NOW)
    assert both.year == 2023 and both.behind == ["XK"] and both.countries["XK"][-1].year == 2022
    assert geothermal.parse(geothermal.dump(both)) == both
    # Serbia on time again: the year goes on, Kosovo stays behind
    late = copy.deepcopy(answers)
    late_capacity = copy.deepcopy(late[1])
    drop(late_capacity, "XK", ("2023", "2024"))
    document = geothermal.geothermal_document(answer("generation"), late_capacity, answer("heat"), NOW)
    assert document.year == 2024 and document.behind == ["XK"]
    drop(heat, "RS")
    with pytest.raises(EurostatDataError, match="RS has no year"):
        geothermal.geothermal_document(generation, capacity, heat, NOW)


def test_another_unit_an_error_or_an_implausible_figure_is_refused(
    answers: tuple[dict[str, Any], dict[str, Any], dict[str, Any]],
) -> None:
    generation, capacity, heat = answers
    other = copy.deepcopy(heat)
    other["dimension"]["unit"]["category"]["index"] = {"GWH": 0}
    with pytest.raises(EurostatSourceError, match="unexpected unit"):
        geothermal.geothermal_document(generation, capacity, other, NOW)
    # all three kinds of capacity instead of the net one asked for
    alternating = copy.deepcopy(capacity)
    alternating["dimension"]["plant_tec"]["category"]["index"] = {"CAP_NET_ELC_AC": 0}
    with pytest.raises(EurostatSourceError, match="unexpected plant_tec"):
        geothermal.geothermal_document(generation, alternating, heat, NOW)
    with pytest.raises(EurostatSourceError, match="error"):
        geothermal.geothermal_document({"error": [{"status": 400}]}, capacity, heat, NOW)
    # heat in gigajoules instead of terajoules
    inflated = copy.deepcopy(heat)
    inflated["value"] = {position: value * 1000 for position, value in inflated["value"].items()}
    with pytest.raises(EurostatDataError, match="heat_tj"):
        geothermal.geothermal_document(generation, capacity, inflated, NOW)
    tampered = geothermal.dump(geothermal.geothermal_document(*answers, NOW))
    tampered["countries"]["HR"][-1]["mw"] = -1
    with pytest.raises(EurostatDataError, match="not a geothermal statistics document"):
        geothermal.parse(tampered)


def test_publishes_over_an_older_scope_and_refuses_a_year_that_went_back(
    answers: tuple[dict[str, Any], dict[str, Any], dict[str, Any]], tmp_path: Path
) -> None:
    store = publish.DirectoryStore(tmp_path)
    # a published document of another scope (a country fewer) is read for its year only (L-101)
    store.put_bytes(
        geothermal.KEY, json.dumps({"version": 1, "year": 2023, "countries": {}}).encode(), geothermal.META
    )
    document = geothermal.geothermal_document(*answers, NOW)
    geothermal.publish_geothermal(store, document)
    raw = store.get_bytes(geothermal.KEY)
    assert raw is not None and json.loads(raw)["year"] == 2024
    generation, capacity, heat = answers
    drop(generation, "RS", ("2024",))
    older = geothermal.geothermal_document(generation, capacity, heat, NOW)
    with pytest.raises(EurostatDataError, match="went back from 2024 to 2023"):
        geothermal.publish_geothermal(store, older)
    kept = store.get_bytes(geothermal.KEY)
    assert kept is not None and json.loads(kept)["year"] == 2024


def test_cli_fetches_the_three_datasets_and_publishes(
    answers: tuple[dict[str, Any], dict[str, Any], dict[str, Any]],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    generation, capacity, heat = answers
    asked: list[str] = []

    def handle(request: httpx.Request) -> httpx.Response:
        dataset = request.url.path.rsplit("/", 1)[-1]
        asked.append(dataset)
        assert request.url.params["siec"] == "RA200" and request.url.params["sinceTimePeriod"] == "2015"
        assert request.url.params.get_list("geo") == list(solar_capita.GEOS)
        if dataset == "nrg_bal_peh":
            assert request.url.params["nrg_bal"] == "GEP" and request.url.params["unit"] == "GWH"
            return httpx.Response(200, json=generation)
        if dataset == "nrg_inf_epcrw":
            assert request.url.params["plant_tec"] == "CAP_NET_ELC" and request.url.params["unit"] == "MW"
            return httpx.Response(200, json=capacity)
        assert dataset == "nrg_bal_c" and request.url.params["nrg_bal"] == "FC_E"
        return httpx.Response(200, json=heat)

    monkeypatch.setattr(cli, "make_client", lambda: httpx.Client(transport=httpx.MockTransport(handle)))
    data, out = tmp_path / "data", tmp_path / "out"
    assert cli.main(["eurostat", "geothermal-fetch", "--data-dir", str(data)]) == 0
    assert asked == ["nrg_bal_peh", "nrg_inf_epcrw", "nrg_bal_c"]
    summary = json.loads(capsys.readouterr().out)
    assert summary["year"] == 2024 and summary["gwh"] == {"HU": 12.0, "IT": 5674.966}
    assert summary["mw"]["HR"] == 10.0 and "XK" not in summary["heatTj"] and summary["behind"] == {}
    assert cli.main(["eurostat", "geothermal-publish-dir", "--data-dir", str(data), "--out", str(out)]) == 0
    assert (
        json.loads((out / "eurostat" / "geothermal.json").read_text())["countries"]["SI"][-1]["heatTj"]
        == 563.86
    )
    assert (
        cli.main(
            ["eurostat", "geothermal-publish-dir", "--data-dir", str(tmp_path / "none"), "--out", str(out)]
        )
        == 1
    )
