"""Thermal springs for the geothermal layer (Faza G, step G-4): a small product of the OSM build.

OpenStreetMap's ``natural=hot_spring`` in the ten countries (187 on 2026-12-08: about 117 in Italy, 40 in
Albania, a handful in each other country). A tile layer of their own would carry a whole feature kind
(archive, selection, details, search) for under 200 points, so they go out as one compact file, like
nearby.json, listed in current.json as ``springs`` and read by the website only while the geothermal
layer is on.

Rows rather than GeoJSON: ``[lon, lat, country, name, temperatureC, id]``, with ``fields`` naming them.
Licence ODbL, as every OSM-derived product of the build.
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from energymap.schema import HotSpring

SPRINGS_VERSION = 1
SPRINGS_FILE = "springs.json"
FIELDS = ("lon", "lat", "country", "name", "temperatureC", "id")


def springs(records: Iterable[HotSpring]) -> dict[str, Any]:
    """The springs as published, ordered by id so that a rebuild of the same data is the same file."""
    ordered = sorted(records, key=lambda spring: spring.id)
    retrieved = max((p.retrieved_at for s in ordered for p in s.provenance), default=None)
    return {
        "version": SPRINGS_VERSION,
        "source": "OpenStreetMap",
        "license": "ODbL-1.0",
        "retrievedAt": retrieved.isoformat() if retrieved else None,
        "fields": list(FIELDS),
        "springs": [
            [s.location[0], s.location[1], s.country, s.name, s.temperature_c, s.id] for s in ordered
        ],
    }
