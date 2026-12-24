from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from energymap.cli import main
from energymap.doubles_check import to_markdown

ROW: dict[str, Any] = {
    "osm": "osm:way/1",
    "osmName": "Porcari | @someone `x`\n[link](https://example.org)",
    "osmMw": None,
    "gem": "L1:operating",
    "gemName": "Lucca Paper Mill",
    "gemMw": 150.0,
    "country": "IT",
    "technology": "gas",
    "distanceKm": 0.004,
}


def test_a_name_cannot_break_the_table_or_notify_anyone() -> None:
    row = to_markdown([ROW]).splitlines()[-1]
    assert row == (
        "| IT | gas | `Lucca Paper Mill` | 150 | `Porcari / @someone 'x' [link](https://example.org)` | - "
        "| 0.004 | `osm:way/1` | `L1:operating` |"
    )


def build(tmp_path: Path, report: dict[str, Any] | None) -> list[str]:
    folder = tmp_path / "out" / "builds" / "20261224T000000Z"
    folder.mkdir(parents=True)
    (tmp_path / "out" / "LATEST").write_text(folder.name, encoding="utf-8")
    if report is not None:
        (folder / "conflation.json").write_text(json.dumps(report), encoding="utf-8")
    return ["doubles-check", "--data-dir", str(tmp_path), "--summary", str(tmp_path / "summary.md"),
            "--issue", str(tmp_path / "doubles.md")]  # fmt: skip


def test_the_list_goes_to_the_summary_and_the_issue(tmp_path: Path) -> None:
    main(build(tmp_path, {"suspectedDoubles": [ROW]}))
    assert "1 pairs" in (tmp_path / "summary.md").read_text(encoding="utf-8")
    assert "Lucca Paper Mill" in (tmp_path / "doubles.md").read_text(encoding="utf-8")


@pytest.mark.parametrize("report", [{"suspectedDoubles": []}, None])
def test_an_empty_list_leaves_the_issue_file_empty(tmp_path: Path, report: dict[str, Any] | None) -> None:
    main(build(tmp_path, report))
    assert "None." in (tmp_path / "summary.md").read_text(encoding="utf-8")
    assert (tmp_path / "doubles.md").read_text(encoding="utf-8") == ""
