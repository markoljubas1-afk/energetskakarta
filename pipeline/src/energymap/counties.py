"""What stands in each Croatian county: its plants, the high-voltage substations and the charging stations.

For the counties' own pages (plan „dosje županije”). The county is a matter of geometry: the record's point
against borders kept in the repository (geo/croatian_counties.geojson, made by scripts/croatian_counties.py).
The same borders say which records near the border are Croatian (``Counties.country``, geo/countries.py). One
that is Croatian for another reason, such as GEM's word, and yet in no county is listed under ``outside``,
never given to the nearest county.

What goes in, per county:

* ``plants``: every plant with what its row on the page says, in the order of ``plantFields``. A plant whose
  place is approximate may belong to the neighbouring county, so the row says that it is;
* ``substations``: how many in operation, by their highest voltage, from 110 kV up. Most of the smaller ones
  have no voltage written down, so a number of them would mean little;
* ``chargers``: stations in operation that are not private: known to be fast, known not to be, and unknown.

Capacities are not added up here: the page does that, and says how many plants have none.
"""

from __future__ import annotations

import json
import logging
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Any

import shapely
from shapely.geometry import Point, shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import nearest_points

from energymap.geo.countries import haversine_m
from energymap.schema import ChargingStation, LocationAccuracy, PowerPlant, Status, Substation

log = logging.getLogger("energymap")

COUNTIES_VERSION = 1
COUNTIES_FILE = "counties.json"
COUNTRY = "HR"
BORDERS_FILE = Path(__file__).parent / "geo" / "croatian_counties.geojson"
#: what the simplification of the borders may take from a county, and no more
MAX_DISTANCE_KM = 0.1
#: the voltage classes of the transmission grid, kV
VOLTAGES = (400, 220, 110)
PLANT_FIELDS = (
    "id", "name", "nameHr", "technology", "capacityMw", "status", "plannedPhase", "year", "approximate",
)  # fmt: skip


@dataclass(frozen=True, slots=True)
class County:
    code: str
    name: str
    area: BaseGeometry


@dataclass(frozen=True, slots=True)
class Counties:
    counties: tuple[County, ...]
    retrieved_at: str

    @classmethod
    def read(cls, path: Path) -> Counties:
        data = json.loads(path.read_text(encoding="utf-8"))
        found = tuple(
            County(feature["id"], feature["properties"]["name"], shape(feature["geometry"]))
            for feature in data["features"]
        )
        for county in found:
            shapely.prepare(county.area)
        return cls(found, data["retrievedAt"])

    def country(self) -> BaseGeometry:
        """The counties as one area: Croatia by its exact borders, with its territorial sea."""
        return shapely.union_all([county.area for county in self.counties])

    def of(self, lon: float, lat: float) -> str | None:
        """The code of the county the point is in, or of one whose border it all but touches."""
        point = Point(lon, lat)
        for county in self.counties:
            if county.area.intersects(point):
                return county.code
        distance, code = min((_distance_km(county.area, point), county.code) for county in self.counties)
        return code if distance <= MAX_DISTANCE_KM else None


def _distance_km(area: BaseGeometry, point: Point) -> float:
    edge = nearest_points(area, point)[0]
    return haversine_m(edge.x, edge.y, point.x, point.y) / 1000


@cache
def croatian_counties() -> Counties:
    return Counties.read(BORDERS_FILE)


def _plant_row(plant: PowerPlant) -> list[Any]:
    return [
        plant.id,
        plant.name,
        plant.name_hr,
        plant.technology.value,
        plant.capacity_mw,
        plant.status.value,
        plant.planned_phase.value if plant.planned_phase else None,
        plant.commissioning_year,
        plant.location_accuracy is not LocationAccuracy.EXACT,
    ]


def _voltage(substation: Substation) -> int | None:
    """The class of the substation's highest voltage; None below 110 kV and where none is written down."""
    highest = max(substation.voltages_kv, default=0.0)
    return next((level for level in VOLTAGES if highest >= level), None)


def _speed(station: ChargingStation) -> str:
    return "unknown" if station.fast is None else "fast" if station.fast else "slow"


def counties(
    plants: Sequence[PowerPlant],
    substations: Iterable[Substation],
    chargers: Iterable[ChargingStation],
    borders: Counties | None = None,
) -> dict[str, Any]:
    """The file's content: a county for every Croatian record, in the order of the counties' codes."""
    borders = borders or croatian_counties()
    rows: dict[str, list[list[Any]]] = {county.code: [] for county in borders.counties}
    grid: dict[str, Counter[int]] = {county.code: Counter() for county in borders.counties}
    speeds: dict[str, Counter[str]] = {county.code: Counter() for county in borders.counties}
    outside: list[str] = []

    def place(record: PowerPlant | Substation | ChargingStation) -> str | None:
        code = borders.of(*record.location)
        if code is None:
            outside.append(record.id)
        return code

    for plant in plants:
        if plant.country == COUNTRY and (code := place(plant)):
            rows[code].append(_plant_row(plant))
    for substation in substations:
        if substation.country != COUNTRY or substation.status is not Status.OPERATING:
            continue
        if (level := _voltage(substation)) and (code := place(substation)):
            grid[code][level] += 1
    for station in chargers:
        if station.country != COUNTRY or station.status is not Status.OPERATING:
            continue
        if station.access != "private" and (code := place(station)):
            speeds[code][_speed(station)] += 1

    if outside:
        log.warning("Croatian records outside every county", extra={"ids": sorted(outside)})
    return {
        "version": COUNTIES_VERSION,
        "license": "ODbL-1.0",
        "bordersRetrievedAt": borders.retrieved_at,
        "plantFields": list(PLANT_FIELDS),
        "counties": [
            {
                "code": county.code,
                "name": county.name,
                "plants": rows[county.code],
                "substations": {str(level): grid[county.code][level] for level in VOLTAGES},
                "chargers": {speed: speeds[county.code][speed] for speed in ("fast", "slow", "unknown")},
            }
            for county in borders.counties
        ],
        "outside": sorted(outside),
    }
