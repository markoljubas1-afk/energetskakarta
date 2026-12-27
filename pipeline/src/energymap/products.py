"""Small derived products published with every build: the search index, summary statistics, the
plant grid and the country outlines.

All are computed from the validated records, so they can never disagree with the map layers.
"""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from collections.abc import Iterable
from typing import Any

import shapely
from shapely.geometry import LineString, Polygon, box

from energymap.charger_list import ID_PREFIX
from energymap.geo.countries import CountryDataError, CountryIndex
from energymap.schema import (
    ChargingStation,
    CityEnergy,
    DataCenter,
    ExtractionSite,
    PlannedPhase,
    PowerPlant,
    Sector,
    Status,
    Substation,
    TransmissionLine,
)

SEARCH_VERSION = 2
STATS_VERSION = 1
#: operators listed per country; the rest are in the country's ``withOperator``
CHARGER_OPERATORS = 10
PLANT_GRID_VERSION = 1
PLANT_GRID_FILE = "plantgrid.json"
#: Side of a cell in degrees: about 28 km north-south and 20 km east-west at the region's latitudes.
PLANT_GRID_CELL_DEG = 0.25
PLANT_GRID_FIELDS = ("lon", "lat", "technology", "status", "count", "withCapacity", "capacityMw")
CHARGER_GRID_VERSION = 1
CHARGER_GRID_FILE = "chargergrid.json"
SEARCH_FIELDS = ("id", "name", "layer", "country", "lon", "lat", "detail", "nameHr")
OUTLINES_VERSION = 1
OUTLINES_FILE = "outlines.json"
#: About 2 km: the outlines are drawn a few hundred pixels wide on the static pages, never zoomed.
OUTLINE_TOLERANCE_DEG = 0.02
#: Islands smaller than this (about 15 km² at the region's latitudes) are not visible at that size.
OUTLINE_MIN_AREA_DEG2 = 0.002

VoltageClass = str
# One vocabulary for the whole map. "<60" can only occur in the distribution layer, which is why the
# statistics below (transmission only) never produce it.
VOLTAGE_CLASSES: tuple[VoltageClass, ...] = ("380+", "220-379", "110-219", "60-109", "<60", "unknown")


def voltage_class(max_kv: float | None) -> VoltageClass:
    if max_kv is None:
        return "unknown"
    if max_kv >= 380:
        return "380+"
    if max_kv >= 220:
        return "220-379"
    if max_kv >= 110:
        return "110-219"
    if max_kv >= 60:
        return "60-109"
    return "<60"


def _status_suffix(plant: PowerPlant) -> str:
    """An expansion's status in the third field, as before; any other project's in a fourth."""
    if plant.expansion_of is not None:
        return f"|{plant.status.value}"
    if plant.status is not Status.OPERATING:
        return f"||{plant.status.value}"
    return ""


def search_index(
    plants: Iterable[PowerPlant],
    substations: Iterable[Substation],
    datacenters: Iterable[DataCenter] = (),
    cities: Iterable[CityEnergy] = (),
    extraction: Iterable[ExtractionSite] = (),
) -> dict[str, Any]:
    """Compact, row-oriented index of named point assets, sorted by name for stable output.

    ``detail`` is a short machine-readable hint the UI can format per language:
    ``"<technology>|<capacity MW or empty>"`` for plants, with ``|<status>`` added when the record is a
    planned or under-construction part of a plant that already runs (``expansion_of``: the source names
    both alike, so search has to tell them apart), and ``||<status>`` for any other plant that does not run
    yet, so search ranks the plants that run first (Faza V-3; a client reading three fields is unaffected),
    ``"<max kV or empty>"`` for substations and
    ``"<power MW or empty>"`` for data centres, ``"<inventory year>|<electricity MWh>"`` for cities and
    ``"<kind>|<substance>"`` for extraction sites.

    ``nameHr`` (version 2) is a plant's name on the Croatian pages when it differs from ``name``
    (names.py), else null, as for every other layer.

    Distribution assets are deliberately absent: the index is downloaded by everyone who opens the map,
    and distribution coverage is too uneven to be worth that weight.
    """
    rows: list[list[Any]] = []
    for plant in plants:
        if plant.name:
            capacity = "" if plant.capacity_mw is None else f"{plant.capacity_mw:g}"
            rows.append(
                [
                    plant.id,
                    plant.name,
                    "plants",
                    plant.country,
                    *plant.location,
                    f"{plant.technology}|{capacity}" + _status_suffix(plant),
                    plant.name_hr,
                ]
            )
    for station in substations:
        if station.name:
            top = f"{station.voltages_kv[0]:g}" if station.voltages_kv else ""
            rows.append(
                [station.id, station.name, "substations", station.country, *station.location, top, None]
            )
    for centre in datacenters:
        if centre.name:
            power = "" if centre.power_mw is None else f"{centre.power_mw:g}"
            rows.append(
                [centre.id, centre.name, "datacenters", centre.country, *centre.location, power, None]
            )
    for city in cities:
        detail = f"{city.inventory_year}|{city.electricity_mwh:g}"
        rows.append([city.id, city.name, "cities", city.country, *city.location, detail, None])
    for site in extraction:
        if site.name:
            detail = f"{site.kind}|{site.substance}"
            rows.append([site.id, site.name, "extraction", site.country, *site.location, detail, None])
    rows.sort(key=lambda row: (str(row[1]).casefold(), str(row[0])))
    return {"version": SEARCH_VERSION, "fields": list(SEARCH_FIELDS), "rows": rows}


def _nested() -> defaultdict[str, Any]:
    return defaultdict(_nested)


def _plain(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in sorted(value.items())}
    return value


def charger_grid(chargers: Iterable[ChargingStation]) -> dict[str, Any]:
    """Charging stations added up by cell, country and status, as GeoJSON the map draws at zooms where single
    stations are not in the tiles.

    Stations are in the tiles only from a close zoom (there are tens of thousands), so at the zoom the map
    opens at the layer would show nothing. A feature is a point at the mean position of a cell's stations
    in one country and status (a circle then sits where they are, not on a grid corner). ``count`` is how
    many stations it stands for and ``points`` the sum of their stated charging points, over those that
    state one; ``fastCount`` is how many of them are known to be fast, for the map's "fast only" filter.
    Country and status are kept apart so the map's filters apply to the circles as they do to
    the stations. Cells are the plant grid's. The counts add up to the number of stations in the build.
    """
    cells: dict[tuple[int, int, str, str], list[float]] = defaultdict(lambda: [0.0, 0.0, 0, 0, 0])
    for charger in chargers:
        lon, lat = charger.location
        bucket = cells[
            (
                math.floor(lon / PLANT_GRID_CELL_DEG),
                math.floor(lat / PLANT_GRID_CELL_DEG),
                charger.country,
                charger.status.value,
            )
        ]
        bucket[0] += lon
        bucket[1] += lat
        bucket[2] += 1
        bucket[3] += charger.points or 0
        bucket[4] += charger.fast is True
    return {
        "type": "FeatureCollection",
        "version": CHARGER_GRID_VERSION,
        "cellDeg": PLANT_GRID_CELL_DEG,
        "features": [
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [round(lon / count, 4), round(lat / count, 4)]},
                "properties": {
                    "country": country,
                    "status": status,
                    "count": int(count),
                    "points": int(points),
                    "fastCount": int(fast),
                },
            }
            for (_, _, country, status), (lon, lat, count, points, fast) in sorted(cells.items())
        ],
    }


def plant_grid(plants: Iterable[PowerPlant]) -> dict[str, Any]:
    """Plants added up by cell, technology and status, so the website can say what is in the part of the
    map on screen.

    Neither of the other products can answer that: tiles at a low zoom do not carry small plants, and the
    search index has only the named ones and no status. A row is ``[lon, lat, technology, status, count,
    withCapacity, capacityMw]``, where ``lon, lat`` is the south-west corner of a cell of
    ``PLANT_GRID_CELL_DEG`` degrees. The totals over all cells equal those of ``statistics`` over all
    countries; the tests hold the two together.
    """
    cells: dict[tuple[int, int, str, str], list[float]] = defaultdict(lambda: [0, 0, 0.0])
    for plant in plants:
        lon, lat = plant.location
        key = (
            math.floor(lon / PLANT_GRID_CELL_DEG),
            math.floor(lat / PLANT_GRID_CELL_DEG),
            plant.technology.value,
            plant.status.value,
        )
        bucket = cells[key]
        bucket[0] += 1
        if plant.capacity_mw is not None:
            bucket[1] += 1
            bucket[2] += plant.capacity_mw
    rows = [
        [
            round(ix * PLANT_GRID_CELL_DEG, 2),
            round(iy * PLANT_GRID_CELL_DEG, 2),
            technology,
            status,
            int(count),
            int(with_capacity),
            round(capacity, 3),
        ]
        for (ix, iy, technology, status), (count, with_capacity, capacity) in sorted(cells.items())
    ]
    return {
        "version": PLANT_GRID_VERSION,
        "cellDeg": PLANT_GRID_CELL_DEG,
        "fields": list(PLANT_GRID_FIELDS),
        "rows": rows,
    }


def charger_statistics(chargers: Iterable[ChargingStation]) -> dict[str, Any]:
    """Charging stations in operation by country, with how much is not known.

    A station whose ``fast`` is None names neither a power nor a plug: it is in ``unknownSpeed``, never among
    the slow. ``sockets`` counts stations that have the plug, not plugs. ``operators`` are
    [name, stations, fast ones], the largest first.
    """
    by_country: dict[str, list[ChargingStation]] = defaultdict(list)
    for charger in chargers:
        if charger.status is Status.OPERATING:
            by_country[charger.country].append(charger)

    totals: dict[str, Any] = {}
    for country, stations in sorted(by_country.items()):
        operators = Counter(s.operator for s in stations if s.operator)
        fast = Counter(s.operator for s in stations if s.fast)
        plugs = Counter(kind for s in stations for kind in {socket.kind.value for socket in s.sockets})
        largest = sorted(operators.items(), key=lambda item: (-item[1], item[0]))[:CHARGER_OPERATORS]
        totals[country] = {
            "count": len(stations),
            "fast": sum(s.fast is True for s in stations),
            "unknownSpeed": sum(s.fast is None for s in stations),
            "withFee": sum(s.fee is not None for s in stations),
            "withOperator": operators.total(),
            "sockets": dict(sorted(plugs.items())),
            "operators": [[name, count, fast[name]] for name, count in largest],
            # from the hand-kept list (charger_list.py): stations of its own, and OpenStreetMap's it completed
            "handKept": {
                "added": sum(s.id.startswith(ID_PREFIX) for s in stations),
                "completed": sum(
                    not s.id.startswith(ID_PREFIX) and any(p.source == "manual" for p in s.provenance)
                    for s in stations
                ),
            },
        }
    return totals


def statistics(
    plants: Iterable[PowerPlant],
    substations: Iterable[Substation],
    lines: Iterable[TransmissionLine],
    index: CountryIndex,
    scope: frozenset[str],
    datacenters: Iterable[DataCenter] = (),
    chargers: Iterable[ChargingStation] = (),
) -> dict[str, Any]:
    """Per-country totals.

    plants[country][technology][status]      = {count, capacityMw, withCapacity}; "planned" also has
                                               phaseMw = {pre_construction, announced}: what is left of its
                                               capacityMw is of plants whose phase no source tells
    substations[country][voltageClass]       = count (operating and planned together)
    lineKm[country][voltageClass][status]    = kilometres, interconnectors split by the share in each country
    datacenters[country][status]             = {count, powerMw, withPower}
    chargers[country]                        = see ``charger_statistics``; in operation only

    Only the transmission grid is counted: distribution coverage in OSM is too uneven for a per-country
    total to mean anything, and a number on a page reads as a measurement.
    """
    plant_stats = _nested()
    for plant in plants:
        bucket = plant_stats[plant.country][plant.technology.value][plant.status.value]
        bucket["count"] = bucket.get("count", 0) + 1
        if plant.capacity_mw is not None:
            bucket["capacityMw"] = round(bucket.get("capacityMw", 0.0) + plant.capacity_mw, 3)
            bucket["withCapacity"] = bucket.get("withCapacity", 0) + 1
        else:
            bucket.setdefault("capacityMw", 0.0)
            bucket.setdefault("withCapacity", 0)
        if plant.status is Status.PLANNED:
            phases = bucket.setdefault("phaseMw", {phase.value: 0.0 for phase in PlannedPhase})
            if plant.planned_phase is not None:
                phases[plant.planned_phase.value] = round(
                    phases[plant.planned_phase.value] + (plant.capacity_mw or 0.0), 3
                )

    station_stats = _nested()
    for station in substations:
        klass = voltage_class(station.voltages_kv[0] if station.voltages_kv else None)
        station_stats[station.country][klass] = station_stats[station.country].get(klass, 0) + 1

    line_stats = _nested()
    for line in lines:
        klass = voltage_class(line.voltages_kv[0] if line.voltages_kv else None)
        for code, metres in index.line_shares(LineString(line.geometry)).items():
            if code not in scope or metres <= 0:
                continue
            bucket = line_stats[code][klass]
            bucket[line.status.value] = round(bucket.get(line.status.value, 0.0) + metres / 1000, 3)

    centre_stats = _nested()
    for centre in datacenters:
        bucket = centre_stats[centre.country][centre.status.value]
        bucket["count"] = bucket.get("count", 0) + 1
        # a data centre without a published power still counts; withPower says how many had one
        if centre.power_mw is not None:
            bucket["powerMw"] = round(bucket.get("powerMw", 0.0) + centre.power_mw, 3)
            bucket["withPower"] = bucket.get("withPower", 0) + 1
        else:
            bucket.setdefault("powerMw", 0.0)
            bucket.setdefault("withPower", 0)

    return {
        "version": STATS_VERSION,
        "voltageClasses": list(VOLTAGE_CLASSES),
        "note": "OpenStreetMap coverage; capacity is summed only where stated (see withCapacity).",
        "plants": _plain(plant_stats),
        "substations": _plain(station_stats),
        "lineKm": _plain(line_stats),
        "datacenters": _plain(centre_stats),
        "chargers": charger_statistics(chargers),
    }


def city_register(cities: Iterable[CityEnergy]) -> dict[str, Any]:
    """The register behind the /gradovi/ pages: one compact row per city, electricity by sector.

    Sectors are listed once in ``sectors`` and each row carries electricity per sector in that order
    (null where the city did not report the sector), so the file stays small for a few thousand cities.
    """
    sectors = [sector.value for sector in Sector]
    rows: list[list[Any]] = []
    for city in sorted(cities, key=lambda c: (-c.electricity_mwh, c.id)):
        per_sector = [round(city.sectors[s].electricity_mwh) if s in city.sectors else None for s in Sector]
        rows.append(
            [
                city.id,
                city.name,
                city.country,
                round(city.location[0], 5),
                round(city.location[1], 5),
                city.population,
                city.inventory_year,
                city.baseline,
                round(city.electricity_mwh),
                round(city.total_mwh),
                city.baseline_year,
                None if city.baseline_electricity_mwh is None else round(city.baseline_electricity_mwh),
                per_sector,
            ]
        )
    return {
        "version": 1,
        "fields": [
            "id",
            "name",
            "country",
            "lon",
            "lat",
            "population",
            "inventoryYear",
            "baseline",
            "electricityMwh",
            "totalMwh",
            "baselineYear",
            "baselineElectricityMwh",
            "electricityBySector",
        ],
        "sectors": sectors,
        "rows": rows,
    }


def _outline_ring(polygon: Polygon) -> list[list[float]] | None:
    """The outer ring rounded to the outlines' precision, without repeated points; None when nothing is left
    of it."""
    ring: list[list[float]] = []
    for x, y in polygon.exterior.coords:
        point = [round(x, 2), round(y, 2)]
        if not ring or ring[-1] != point:
            ring.append(point)
    return ring if len(ring) >= 4 and ring[0] == ring[-1] else None


def outlines(
    index: CountryIndex, bbox: tuple[float, float, float, float], scope: frozenset[str]
) -> dict[str, Any]:
    """Simplified outlines of every country in ``bbox``, for the small maps of the static pages.

    A country is a list of polygons, each its outer ring of ``[lon, lat]`` rounded to two decimals; holes are
    left out (at this size they are enclaves of a few pixels). Every country of ``scope`` must have one:
    a page without its own country would draw only the neighbours.
    """
    area = box(*bbox)
    countries: dict[str, list[list[list[float]]]] = {}
    for code, geometry in sorted(zip(index.codes, index.geometries, strict=True), key=lambda item: item[0]):
        clipped = geometry.intersection(area).simplify(OUTLINE_TOLERANCE_DEG, preserve_topology=True)
        rings = [
            ring
            for part in shapely.get_parts(clipped)
            if isinstance(part, Polygon) and part.area >= OUTLINE_MIN_AREA_DEG2
            for ring in [_outline_ring(part)]
            if ring is not None
        ]
        if rings:
            countries.setdefault(code, []).extend(rings)
    missing = sorted(scope - countries.keys())
    if missing:
        raise CountryDataError(f"No outline for {', '.join(missing)} in {bbox}")
    return {
        "version": OUTLINES_VERSION,
        "source": "Natural Earth",
        "toleranceDeg": OUTLINE_TOLERANCE_DEG,
        "bbox": list(bbox),
        "scope": sorted(scope),
        "countries": countries,
    }
