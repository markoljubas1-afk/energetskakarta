"""The years planned plants were to open in, kept from build to build (plan 2026-12-28).

A new release of Global Energy Monitor replaces a plant's year with a newer one, and only the last five
builds stay in the bucket, so a date that moves leaves no trace. Each build takes the published record,
adds a year that is new, and publishes it again as ``plannedyears.json``. The record starts with the first
build that wrote it; what was promised before that day is in ``overrides/promises.yaml``.

A plant keeps its record when it opens and when it disappears from the map (``gone``): both are the point.
A build without a baseline writes no record, a build without GEM passes the published one on as it is.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Mapping
from datetime import date
from typing import Any

import httpx

from energymap.baseline import BaselineError, Published
from energymap.promises import gem_keys
from energymap.schema import PowerPlant, Status

PLANNED_YEARS_VERSION = 1
PLANNED_YEARS_FILE = "plannedyears.json"

type Record = dict[str, Any]


def _places(plant: PowerPlant) -> frozenset[str]:
    return frozenset(key.partition(":")[0] for key in gem_keys(plant))


def empty() -> Record:
    """The record before the first build that keeps one."""
    return {"version": PLANNED_YEARS_VERSION, "since": None, "plants": {}}


def update(
    previous: Mapping[str, Any], plants: Mapping[str, PowerPlant], built: frozenset[str], today: date
) -> Record:
    """The record after this build. ``built`` are the countries the build read; it says nothing about others.

    An id changes when GEM moves a project from planned to construction, or when OpenStreetMap draws it. So a
    plant that was not there before takes over the record of one that vanished from the same GEM location.
    ``beside`` holds the location's other plants: a phase that already stood there is not the vanished one.
    """
    day = today.isoformat()
    left: dict[str, Record] = dict(previous["plants"])
    here = {plant.id: plant for plant in plants.values() if plant.country in built}
    at: defaultdict[str, set[str]] = defaultdict(set)
    for plant in here.values():
        for place in _places(plant):
            at[place].add(plant.id)

    old: dict[str, Record] = {key: left.pop(key) for key in here if key in left}
    # a project still to be built is a likelier heir than a plant that runs
    new = [plant for plant in here.values() if plant.id not in old]
    for plant in sorted(new, key=lambda each: (each.status is Status.OPERATING, each.id)):
        places = _places(plant)
        for key, record in left.items():
            if (
                record["country"] in built
                and record.get("place") in places
                and plant.id not in record["beside"]
            ):
                old[plant.id] = left.pop(key)
                break

    after: dict[str, Record] = {}
    for plant in here.values():
        year = plant.commissioning_year if plant.status is not Status.OPERATING else None
        if plant.id not in old and year is None:
            continue
        years = list(old[plant.id]["years"]) if plant.id in old else []
        if year is not None and (not years or years[-1]["year"] != year):
            years.append({"year": year, "seen": day})
        home = min(_places(plant), default=None)
        after[plant.id] = {
            "name": plant.name,
            "country": plant.country,
            "place": home,
            "beside": sorted(at[home] - {plant.id}) if home is not None else [],
            "years": years,
        }
    for key, record in left.items():
        after[key] = record if "gone" in record or record["country"] not in built else {**record, "gone": day}
    return {
        "version": PLANNED_YEARS_VERSION,
        "since": previous["since"] or day,
        "plants": dict(sorted(after.items())),
    }


def _is_record(data: Any) -> bool:
    return (
        isinstance(data, dict)
        and data.get("version") == PLANNED_YEARS_VERSION
        and isinstance(data.get("since"), str)
        and isinstance(data.get("plants"), dict)
        and all(
            isinstance(r, dict)
            and isinstance(r.get("country"), str)
            and isinstance(r.get("beside"), list)
            and isinstance(r.get("years"), list)
            for r in data["plants"].values()
        )
    )


def fetch(client: httpx.Client, published: Published) -> Record:
    """The published record. It cannot be made again, so a failure to read it stops the build instead of
    starting an empty one."""
    if published.planned_years is None:
        return empty()
    url = published.url(published.planned_years)
    try:
        response = client.get(url)
        response.raise_for_status()
        data = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise BaselineError(f"Cannot read {url}: {exc}") from exc
    if not _is_record(data):
        raise BaselineError(f"{url} is not a record of planned years")
    result: Record = data
    return result
