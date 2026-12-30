"""Write ``src/energymap/geo/croatian_counties.geojson``: the borders of Croatia's 20 counties and of Zagreb.

They say which county a plant stands in (counties.py). The file is kept in the repository, so a build does not
depend on another server; the borders change once in decades. To make it again, ask an Overpass server for ::

    [out:json][timeout:100];
    rel["ISO3166-2"~"^HR-"][boundary=administrative][admin_level=4];
    out geom;

save the answer and run::

    python scripts/croatian_counties.py answer.json

The borders are simplified together, so two neighbours still share one line, with no gap or overlap between
them. In OpenStreetMap the counties on the coast reach out over the sea: these are borders, not coastlines.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import shapely
from shapely.geometry import LineString, mapping
from shapely.geometry.base import BaseGeometry
from shapely.ops import polygonize, unary_union

TARGET = Path(__file__).parents[1] / "src" / "energymap" / "geo" / "croatian_counties.geojson"
COUNTIES = 21
#: about 50 m; a plant's own point is seldom surer than that
_TOLERANCE_DEG = 0.0005
_DIGITS = 5


def _area(relation: dict[str, Any]) -> BaseGeometry:
    borders = [
        LineString([(point["lon"], point["lat"]) for point in member["geometry"]])
        for member in relation["members"]
        if member["type"] == "way"
    ]
    return unary_union(list(polygonize(unary_union(borders))))


def main(answer: Path) -> int:
    data = json.loads(answer.read_text(encoding="utf-8"))
    relations = sorted(data["elements"], key=lambda relation: relation["tags"]["ISO3166-2"])
    areas = [_area(relation) for relation in relations]
    if len(relations) != COUNTIES or any(area.is_empty for area in areas):
        raise SystemExit(f"expected {COUNTIES} whole counties, got {len(relations)}")
    if not shapely.coverage_is_valid(areas):
        raise SystemExit("the counties overlap or leave gaps between them; look at the answer")
    simplified = shapely.coverage_simplify(areas, _TOLERANCE_DEG)
    features = [
        {
            "type": "Feature",
            "id": relation["tags"]["ISO3166-2"],
            "properties": {"name": relation["tags"]["name"], "osm": f"relation/{relation['id']}"},
            "geometry": json.loads(
                json.dumps(mapping(area)), parse_float=lambda text: round(float(text), _DIGITS)
            ),
        }
        for relation, area in zip(relations, simplified, strict=True)
    ]
    document = {
        "type": "FeatureCollection",
        "license": "ODbL-1.0",
        "attribution": "© OpenStreetMap contributors",
        "retrievedAt": data["osm3s"]["timestamp_osm_base"],
        "features": features,
    }
    TARGET.write_text(
        json.dumps(document, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n"
    )
    print(f"{len(features)} counties, {TARGET.stat().st_size / 1000:.0f} kB")
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1])))
