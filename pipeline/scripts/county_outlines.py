"""Write ``web/src/seo/countyOutlines.json``: the counties as the static pages draw them, without the sea.

    python scripts/county_outlines.py ne_10m_admin_0_countries.geojson

The borders are those of geo/croatian_counties.geojson (© OpenStreetMap contributors, ODbL). On the coast
they reach out over the sea: what is no land in Natural Earth's countries (public domain) is cut away, while
between two counties and between two countries nothing is. The result is a picture: which county a plant
stands in is decided from the whole borders (counties.py). To be made again only when those borders are.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import shapely
from shapely.geometry import Polygon, box, shape
from shapely.ops import unary_union

from energymap.counties import BORDERS_FILE, croatian_counties

TARGET = Path(__file__).parents[2] / "web" / "src" / "seo" / "countyOutlines.json"
#: about 300 m: less than a pixel in a county's picture, some 700 pixels wide
_TOLERANCE_DEG = 0.003
_DIGITS = 3
#: islets under about 1 km² are left out
_MIN_AREA_DEG2 = 0.0001


def main(countries: Path) -> int:
    borders = croatian_counties()
    around = box(*unary_union([county.area for county in borders.counties]).bounds)
    features = json.loads(countries.read_text(encoding="utf-8"))["features"]
    land = unary_union(
        [area for feature in features if (area := shape(feature["geometry"]).buffer(0)).intersects(around)]
    )
    simple = shapely.coverage_simplify([county.area for county in borders.counties], _TOLERANCE_DEG)
    outlines: dict[str, list[list[list[float]]]] = {}
    for county, area in zip(borders.counties, simple, strict=True):
        parts = shapely.get_parts(area.intersection(land).simplify(_TOLERANCE_DEG))
        rings = [part for part in parts if isinstance(part, Polygon) and part.area >= _MIN_AREA_DEG2]
        rings.sort(key=lambda part: -part.area)
        outlines[county.code] = [
            [[round(x, _DIGITS), round(y, _DIGITS)] for x, y in part.exterior.coords] for part in rings
        ]
    document = {
        "source": BORDERS_FILE.name,
        "bordersRetrievedAt": borders.retrieved_at,
        "counties": outlines,
    }
    TARGET.write_text(json.dumps(document, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(outlines)} counties, {TARGET.stat().st_size / 1000:.0f} kB")
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1])))
