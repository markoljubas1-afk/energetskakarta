"""LNG terminals, from GIE's ALSI platform (Aggregated LNG Storage Inventory): a survey before the layer.

ALSI is AGSI's sister platform for LNG terminals: per terminal and gas day, LNG in the tanks, what was sent
out into the grid, and the declared capacities (user manual "API access to AGSI / ALSI", v007). The same
conditions apply: free use on condition that GIE is named as the source wherever the data is shown.

The fields of a terminal's row are not assumed here: ``survey`` asks the listing which LNG operators and
terminals exist for the countries of the map and keeps one day's whole row of each, so that the layer is
built against the platform's real answer (the plan "LNG", step LNG-1). It publishes nothing. ALSI needs its
own key: the AGSI key lists the terminals but is refused their rows ("Invalid or missing API key", run of
2026-12-04). A refusal is reported, not hidden. The key is never written anywhere.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any

import httpx

from energymap.gas.agsi import (
    LNG_OPERATORS,
    AgsiError,
    _get,
    api_key,
    datasets,
    latest_row,
)

log = logging.getLogger("energymap")

BASE_URL = "https://alsi.gie.eu/api"
LISTING_URL = f"{BASE_URL}/about"
SOURCE = "GIE ALSI"
KEY_ENV = "ALSI_API_KEY"
ATTRIBUTION = "GIE (Gas Infrastructure Europe), ALSI platform"
#: how much of a row the job summary shows; the whole row is in the JSON artifact
SHOWN_CHARS = 400


def survey(client: httpx.Client, now: datetime, scope: frozenset[str]) -> dict[str, Any]:
    """What ALSI has for the countries in ``scope``: each LNG operator and terminal, with one day's row."""
    key = api_key(KEY_ENV, "alsi.gie.eu")
    listing = _get(client, LISTING_URL, key, {"show": "listing"})
    found = datasets(listing, scope, LNG_OPERATORS)
    if not found:
        raise AgsiError(
            f"the ALSI listing has no LNG terminal for {', '.join(sorted(scope))}: "
            "empty, or its shape changed"
        )
    row_fields: set[str] = set()
    answer_fields: set[str] = set()
    entries: list[dict[str, Any]] = []
    for dataset in found:
        entry: dict[str, Any] = {
            "country": dataset.country,
            "company": dataset.company,
            "companyEic": dataset.company_eic,
            "facility": dataset.facility,
            "facilityEic": dataset.facility_eic,
            "kind": dataset.kind,
            "url": dataset.url,
            "latest": None,
            "error": None,
        }
        # one terminal that fails is noted and the survey goes on (L-058)
        try:
            if not dataset.url:
                raise AgsiError("the listing gives no address for this dataset")
            row, top = latest_row(client, key, dataset.url, BASE_URL)
            row_fields.update(row)
            answer_fields.update(top)
            entry["latest"] = row
        except AgsiError as exc:
            log.warning("ALSI dataset unavailable", extra={"dataset": dataset.url, "error": str(exc)})
            # the reason comes after the address: long enough to keep both
            entry["error"] = str(exc)[:400]
        entries.append(entry)
    log.info(
        "surveyed LNG terminals",
        extra={"datasets": len(entries), "with_data": sum(1 for e in entries if e["latest"] is not None)},
    )
    return {
        "generatedAt": now.isoformat(),
        "source": SOURCE,
        "attribution": ATTRIBUTION,
        "listingShape": type(listing).__name__
        + (": " + ", ".join(sorted(map(str, listing))[:12]) if isinstance(listing, dict) else ""),
        "answerFields": sorted(answer_fields),
        "rowFields": sorted(row_fields),
        "datasets": entries,
    }


def markdown(document: dict[str, Any]) -> str:
    """The survey as a table for the job summary: one line per operator and terminal, its row as JSON."""
    lines = [
        "## LNG terminali na ALSI-ju (pregled prije izrade sloja)",
        "",
        f"Izvor: {document['attribution']}. Oblik popisa: `{document['listingShape']}`.",
        "",
        "Polja odgovora: " + ", ".join(f"`{name}`" for name in document["answerFields"]),
        "",
        "Polja retka: " + ", ".join(f"`{name}`" for name in document["rowFields"]),
        "",
        "| Zemlja | Operator | Terminal | Vrsta | Adresa | Zadnji redak (JSON) |",
        "|---|---|---|---|---|---|",
    ]
    for entry in document["datasets"]:
        if entry["error"] is None:
            row = json.dumps(entry["latest"], ensure_ascii=False, separators=(",", ":"))
            shown = row if len(row) <= SHOWN_CHARS else row[:SHOWN_CHARS] + "…"
        else:
            shown = f"greška: {entry['error']}"
        cells = [
            entry["country"],
            entry["company"],
            entry["facility"] or "(sve)",
            entry["kind"],
            f"`{entry['url']}`",
            f"`{shown}`" if entry["error"] is None else shown,
        ]
        lines.append("| " + " | ".join(cell.replace("|", "/") for cell in cells) + " |")
    return "\n".join(lines) + "\n"
