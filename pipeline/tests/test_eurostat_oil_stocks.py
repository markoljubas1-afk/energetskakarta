"""Oil stocks against Eurostat's real answers of 2026-12-27.

The fixture holds the two datasets' answers of that day (CC BY 4.0) for July to October 2026, re-encoded as
the same JSON-stat.
"""

from __future__ import annotations

import copy
import json
import math
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from energymap import cli, publish
from energymap.eurostat import oil_stocks as oil
from energymap.eurostat.renewables import EurostatDataError, EurostatSourceError

NOW = datetime(2026, 12, 27, 20, 0, tzinfo=UTC)
FIXTURE = Path(__file__).parent / "fixtures" / "eurostat_oil_stocks.json"
MONTHS = ["2026-07", "2026-08", "2026-09", "2026-10"]

Answers = dict[str, dict[str, Any]]


@pytest.fixture
def answers() -> Answers:
    loaded: Answers = json.loads(FIXTURE.read_text(encoding="utf-8"))
    return loaded


def put(answers: Answers, dataset: str, value: float | None, flag: str | None = None, **codes: str) -> None:
    """Change one cell of an answer; dimensions with a single category need no code."""
    answer = answers[dataset]
    position = 0
    for name, size in zip(answer["id"], answer["size"], strict=True):
        index = answer["dimension"][name]["category"]["index"]
        code = codes.get(name) or next(iter(index))
        assert name in codes or len(index) == 1, f"{name} not given"
        position = position * size + index[code]
    answer["value"].pop(str(position), None)
    if value is not None:
        answer["value"][str(position)] = value
    if flag is not None:
        answer["status"][str(position)] = flag


def test_the_newest_figures_of_croatia(answers: Answers) -> None:
    document = oil.oil_stocks_document(answers, NOW)
    assert document.months == MONTHS
    home = document.countries["HR"]
    assert home.days == [75.399, 76.658, 76.054, None]  # October is not reported yet: a gap, not a zero
    assert home.minimum is not None and home.minimum[2] == 772.067
    assert home.daily_net_imports is not None and home.daily_net_imports[2] == 8.579
    assert home.emergency is not None and home.emergency[2] == 687.4
    assert home.stocks is not None and home.stocks[2] == 1625.9
    assert home.crude is not None and home.crude[2] == 1109.9
    assert home.products is not None and home.products[2] == 459.6
    assert oil.latest(document, "HR", "days") == "2026-09"
    assert oil.latest(document, "AT", "days") == "2026-10"
    assert document.datasets["nrg_stk_oem"].url.endswith("/nrg_stk_oem/default/table")


def test_a_zero_that_means_no_obligation_is_not_a_stock_of_zero_days(answers: Answers) -> None:
    document = oil.oil_stocks_document(answers, NOW)
    # Montenegro stores oil but has no obligation; Albania reports only zeros; the others nothing
    assert set(document.countries) == {"HR", "SI", "HU", "RS", "ME", "IT", "AT"}
    montenegro = document.countries["ME"]
    assert (montenegro.days, montenegro.minimum, montenegro.emergency) == (None, None, None)
    assert montenegro.stocks is not None and montenegro.stocks[2] == 71.758
    # a country without a refinery really has no crude oil
    assert document.countries["SI"].crude == [0.0, 0.0, 0.0, None]
    # Serbia before 2023: zeros until the obligation started
    for flow in ("STK_EUE_DIR", "STK_MIN_CAL"):
        unit = "NR" if flow == "STK_EUE_DIR" else "THS_T"
        put(answers, oil.DAYS, 0, stk_flow=flow, unit=unit, geo="RS", time="2026-07")
    serbia = oil.oil_stocks_document(answers, NOW).countries["RS"]
    assert serbia.days is not None and serbia.days[:2] == [None, 56.047]
    assert serbia.emergency is not None and serbia.emergency[0] is None
    assert serbia.stocks is not None and serbia.stocks[0] is not None


def test_flags_are_kept_with_eurostats_words(answers: Answers) -> None:
    put(answers, oil.DAYS, 90.2, "p", stk_flow="STK_EUE_DIR", unit="NR", geo="HU", time="2026-09")
    document = oil.oil_stocks_document(answers, NOW)
    assert document.countries["HU"].flags["days"] == {"2026-09": "p"}
    assert document.flag_labels == {"p": "provisional"}


def test_a_gap_in_croatias_days_is_refused_and_elsewhere_kept(answers: Answers) -> None:
    put(answers, oil.DAYS, None, stk_flow="STK_EUE_DIR", unit="NR", geo="HU", time="2026-08")
    hungary = oil.oil_stocks_document(answers, NOW).countries["HU"]
    assert hungary.days is not None and hungary.days[1] is None
    put(answers, oil.DAYS, None, stk_flow="STK_EUE_DIR", unit="NR", geo="HR", time="2026-08")
    with pytest.raises(EurostatDataError, match="gap"):
        oil.oil_stocks_document(answers, NOW)


@pytest.mark.parametrize(
    ("flow", "unit", "value", "message"),
    [
        ("STK_EUE_DIR", "NR", 760.0, "400"),
        ("STK_MIN_CAL", "THS_T", 523.0, "not 90"),  # 61 days of consumption: another rule
    ],
)
def test_a_figure_that_cannot_be_right_is_refused(
    answers: Answers, flow: str, unit: str, value: float, message: str
) -> None:
    put(answers, oil.DAYS, value, stk_flow=flow, unit=unit, geo="HR", time="2026-09")
    with pytest.raises(EurostatDataError, match=message):
        oil.oil_stocks_document(answers, NOW)


def test_an_answer_that_has_not_moved_for_half_a_year_is_refused(answers: Answers) -> None:
    oil.oil_stocks_document(answers, datetime(2027, 3, 31, tzinfo=UTC))
    with pytest.raises(EurostatDataError, match="2026-09, today is 2027-04"):
        oil.oil_stocks_document(answers, datetime(2027, 4, 1, tzinfo=UTC))


def test_a_changed_unit_or_a_missing_dataset_is_refused(answers: Answers) -> None:
    other = copy.deepcopy(answers)
    unit = other[oil.TONNES]["dimension"]["unit"]["category"]
    unit["index"], unit["label"] = {"MIO_T": 0}, {"MIO_T": "Million tonnes"}
    with pytest.raises(EurostatSourceError, match="MIO_T"):
        oil.oil_stocks_document(other, NOW)
    with pytest.raises(EurostatSourceError, match="nrg_stk_oilm: no answer"):
        oil.oil_stocks_document({oil.DAYS: answers[oil.DAYS]}, NOW)


def test_the_document_survives_the_way_to_the_bucket_and_back(answers: Answers) -> None:
    document = oil.oil_stocks_document(answers, NOW)
    raw = json.loads(json.dumps(oil.dump(document)))
    assert oil.parse(raw) == document
    assert "dailyNetImports" in raw["countries"]["HR"]
    raw["countries"]["HR"]["days"].pop()
    with pytest.raises(EurostatDataError, match="one value per month"):
        oil.parse(raw)


def test_months_are_consecutive_over_a_new_year() -> None:
    assert oil.month_range("2025-11", "2026-02") == ["2025-11", "2025-12", "2026-01", "2026-02"]


def test_publishing_refuses_an_answer_that_lost_a_month_and_takes_a_revision(
    answers: Answers, tmp_path: Path
) -> None:
    store = publish.DirectoryStore(tmp_path)
    oil.publish_oil_stocks(store, oil.oil_stocks_document(answers, NOW))
    cut = copy.deepcopy(answers)
    put(cut, oil.DAYS, None, stk_flow="STK_EUE_DIR", unit="NR", geo="AT", time="2026-10")
    with pytest.raises(EurostatDataError, match="AT days: 2026-10 → 2026-09"):
        oil.publish_oil_stocks(store, oil.oil_stocks_document(cut, NOW))
    put(answers, oil.DAYS, 77.0, stk_flow="STK_EUE_DIR", unit="NR", geo="HR", time="2026-09")
    oil.publish_oil_stocks(store, oil.oil_stocks_document(answers, NOW))
    published = json.loads((tmp_path / oil.KEY).read_text(encoding="utf-8"))
    assert published["countries"]["HR"]["days"][2] == 77.0


def test_the_command_fetches_and_publishes(
    answers: Answers, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        dataset = request.url.path.rsplit("/", 1)[-1]
        asked.append(dataset)
        assert request.url.params.get_list("geo") == list(oil.GEOS)
        return httpx.Response(200, json=answers[dataset])

    class Clock(datetime):
        @classmethod
        def now(cls, tz: Any = None) -> Clock:
            return cls(2026, 12, 27, 20, tzinfo=tz)

    monkeypatch.setattr(cli, "datetime", Clock)
    monkeypatch.setattr(cli, "make_client", lambda: httpx.Client(transport=httpx.MockTransport(handler)))
    data = ["--data-dir", str(tmp_path / "data")]
    assert cli.main(["eurostat", "oil-stocks-fetch", *data]) == 0
    assert asked == ["nrg_stk_oem", "nrg_stk_oilm"]
    printed = json.loads(capsys.readouterr().out)
    assert printed["HR"] == {"emergency": "2026-09: 76.054 days", "stored": "2026-09: 1625.9 kt"}
    assert printed["XK"] == {"emergency": None, "stored": None}
    out = tmp_path / "bucket"
    assert cli.main(["eurostat", "oil-stocks-publish-dir", *data, "--out", str(out)]) == 0
    days = json.loads((out / oil.KEY).read_text(encoding="utf-8"))["countries"]["HR"]["days"]
    assert days[2] is not None and math.isclose(days[2], 76.054)


def test_an_error_of_the_source_is_told() -> None:
    client = httpx.Client(
        transport=httpx.MockTransport(lambda _: httpx.Response(413, json={"error": [{"label": "too big"}]}))
    )
    with pytest.raises(EurostatSourceError, match=r"nrg_stk_oem: HTTP 413: .*too big"):
        oil.collect(client, NOW)
