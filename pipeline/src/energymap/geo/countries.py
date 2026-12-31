"""Assign countries to points and lines using Natural Earth borders.

Why geometry and not the source extract: Geofabrik extracts overlap along borders, so the same line
appears in two files. Its country (or countries, for interconnectors) must come from where it is,
not from which file it was read.

Natural Earth is generalised: along Croatia it is up to 2.8 km off. A country whose exact area is known may be
given as ``exact``; it decides for points on land (``country_of_point``) and moves the land border for lines
(``line_shares``). ``distance_km`` and the drawn outline keep the generalised borders: the tolerance for GEM's
points was measured on them.
"""

from __future__ import annotations

import json
import math
from collections.abc import Iterable
from dataclasses import dataclass
from functools import cached_property
from itertools import pairwise
from pathlib import Path
from typing import Any

import shapely
import shapely.geometry
import shapely.ops
from shapely.geometry import LineString, Point, box, shape
from shapely.geometry.base import BaseGeometry
from shapely.strtree import STRtree

EARTH_RADIUS_M = 6_371_008.8
#: side of the squares in which land at a tripoint is shared out, degrees (150 to 220 m)
_SHARE_CELL_DEG = 0.002
_INVALID_ISO = frozenset({"-99", ""})


class CountryDataError(ValueError):
    """The borders file is missing, malformed or empty for the requested area."""


def haversine_m(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = phi2 - phi1
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlmb / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(a))


def length_m(geometry: BaseGeometry) -> float:
    """Great-circle length of every linear part of ``geometry``; non-linear parts count as zero."""
    total = 0.0
    for part in shapely.get_parts(geometry):
        if isinstance(part, LineString):
            total += sum(haversine_m(a[0], a[1], b[0], b[1]) for a, b in pairwise(part.coords))
        elif part.geom_type in {"MultiLineString", "GeometryCollection"}:
            total += length_m(part)
    return total


@dataclass(frozen=True, slots=True)
class _Areas:
    geometries: tuple[BaseGeometry, ...]
    tree: STRtree


def _polygons(geometry: BaseGeometry) -> list[BaseGeometry]:
    return [part for part in shapely.get_parts(geometry) if part.geom_type == "Polygon"]


def _shared_out(part: BaseGeometry, neighbours: dict[int, BaseGeometry]) -> list[tuple[int, BaseGeometry]]:
    """``part`` by the neighbour it falls to: the nearest one. Land that touches several of them, as at a
    tripoint, is shared out in small squares, for one neighbour would take what is the other's."""
    if sum(geometry.distance(part) < 1e-9 for geometry in neighbours.values()) > 1:
        west, south, east, north = part.bounds
        columns = math.ceil((east - west) / _SHARE_CELL_DEG)
        rows = math.ceil((north - south) / _SHARE_CELL_DEG)
        xs = [west + i * _SHARE_CELL_DEG for i in range(columns + 1)]
        ys = [south + i * _SHARE_CELL_DEG for i in range(rows + 1)]
        squares = [box(x0, y0, x1, y1) for x0, x1 in pairwise(xs) for y0, y1 in pairwise(ys)]
        pieces = [piece for square in squares for piece in _polygons(part.intersection(square))]
    else:
        pieces = [part]
    shared = []
    for piece in pieces:
        spot = piece.representative_point()
        shared.append((min(neighbours, key=lambda i: neighbours[i].distance(spot)), piece))
    return shared


def _with_land_border(
    codes: tuple[str, ...], geometries: tuple[BaseGeometry, ...], exact: tuple[str, BaseGeometry]
) -> tuple[BaseGeometry, ...]:
    """The countries' polygons with the land border of one of them put right. Only land changes hands: what
    the exact area has of a neighbour's comes over, and what lies outside it goes to the nearest neighbour.
    Coasts stay, though the exact area may reach out over the sea."""
    code, area = exact
    own = shapely.union_all([g for c, g in zip(codes, geometries, strict=True) if c == code])
    neighbours = {
        i: geometry
        for i, geometry in enumerate(geometries)
        if codes[i] != code and (geometry.intersects(area) or geometry.intersects(own))
    }
    if not neighbours:
        return geometries
    gained = [part for g in neighbours.values() for part in _polygons(g.intersection(area))]
    lost: dict[int, list[BaseGeometry]] = {i: [] for i in neighbours}
    for part in _polygons(own.difference(area)):
        for i, piece in _shared_out(part, neighbours):
            lost[i].append(piece)
    changed = {i: _polygons(g.difference(area)) + lost[i] for i, g in neighbours.items()}
    kept = _polygons(own.intersection(area)) + gained
    result = [
        shapely.union_all(kept if codes[i] == code else changed[i])
        if codes[i] == code or i in changed
        else geometry
        for i, geometry in enumerate(geometries)
    ]
    for geometry in result:
        shapely.prepare(geometry)
    return tuple(result)


@dataclass(frozen=True)
class CountryIndex:
    codes: tuple[str, ...]
    geometries: tuple[BaseGeometry, ...]
    tree: STRtree
    min_segment_m: float
    coastal_tolerance_deg: float
    #: a country's code and its exact area, prepared; territorial sea may be part of it
    exact: tuple[str, BaseGeometry] | None = None

    @classmethod
    def from_geojson(
        cls,
        path: Path,
        *,
        bbox: tuple[float, float, float, float] | None,
        min_segment_m: float,
        coastal_tolerance_deg: float,
        exact: tuple[str, BaseGeometry] | None = None,
    ) -> CountryIndex:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise CountryDataError(f"Cannot read country borders from {path}: {exc}") from exc

        area = box(*bbox) if bbox else None
        codes: list[str] = []
        geometries: list[BaseGeometry] = []
        for feature in data.get("features", []):
            code = str(feature.get("properties", {}).get("ISO_A2_EH", "")).strip()
            if code in _INVALID_ISO:
                continue
            geometry = shape(feature["geometry"])
            if area is not None and not geometry.intersects(area):
                continue
            shapely.prepare(geometry)
            codes.append(code)
            geometries.append(geometry)

        if not geometries:
            raise CountryDataError(f"No usable country polygons in {path} for bbox {bbox}")
        if exact is not None:
            if exact[0] not in codes:
                raise CountryDataError(f"No polygon for {exact[0]} in {path}, though its exact area is given")
            shapely.prepare(exact[1])
        return cls(
            tuple(codes), tuple(geometries), STRtree(geometries), min_segment_m, coastal_tolerance_deg, exact
        )

    def country_of_point(self, lon: float, lat: float, *, tolerance_deg: float | None = None) -> str | None:
        """The country containing the point, or the nearest one within ``tolerance_deg`` (default: the
        coastal tolerance). A wider tolerance is for things that stand at sea, such as offshore platforms,
        where the nearest coast is the best proxy for jurisdiction the borders file can give.

        On land the ``exact`` area corrects the generalised borders both ways. At sea and on a coast outside
        every polygon it says nothing: there the nearest coast decides, as for every country."""
        point = Point(lon, lat)
        hits = sorted(self.codes[int(i)] for i in self.tree.query(point, predicate="intersects"))
        if hits:
            return self._corrected(hits[0], point)
        return self._nearest(point, self.coastal_tolerance_deg if tolerance_deg is None else tolerance_deg)

    @cached_property
    def _for_lines(self) -> _Areas:
        if self.exact is None:
            return _Areas(self.geometries, self.tree)
        geometries = _with_land_border(self.codes, self.geometries, self.exact)
        return _Areas(geometries, STRtree(geometries))

    def _corrected(self, code: str, point: Point) -> str:
        """``code``, unless the exact area has the point in the other country."""
        if self.exact is None:
            return code
        exact_code, area = self.exact
        if area.intersects(point):
            return exact_code
        if code != exact_code:
            return code
        others = zip(self.codes, self.geometries, strict=True)
        away = [(geometry.distance(point), other) for other, geometry in others if other != exact_code]
        return min(away)[1] if away else code

    def is_in_or_near(self, code: str, lon: float, lat: float) -> bool:
        """Whether the point lies in country ``code`` or within the coastal tolerance of it. For a source
        that names the country itself: the borders are generalised, so a town on a border or a coast may
        fall just outside its own polygon, but never far from it."""
        distance = self.distance_deg(code, lon, lat)
        return distance is not None and distance <= self.coastal_tolerance_deg

    def distance_deg(self, code: str, lon: float, lat: float) -> float | None:
        """Degrees from the point to country ``code`` (0 inside it); None when the index has no such
        country. The containment test runs first, on prepared polygons, so the common case is cheap."""
        point = Point(lon, lat)
        own = [geometry for c, geometry in zip(self.codes, self.geometries, strict=True) if c == code]
        if not own:
            return None
        if any(geometry.intersects(point) for geometry in own):
            return 0.0
        return min(geometry.distance(point) for geometry in own)

    def distance_km(self, code: str, lon: float, lat: float) -> float | None:
        """Great-circle kilometres from the point to the nearest edge of country ``code`` (0 inside it); None
        when the index has no such country. Degrees of longitude shrink with latitude, so a border tolerance
        in kilometres is measured here rather than read from ``distance_deg``."""
        return self._kilometres(self.geometries, code, Point(lon, lat))

    def border_km(self, code: str, lon: float, lat: float) -> float | None:
        """The same by the borders that lines are measured with: the exact land border, where it is known."""
        return self._kilometres(self._for_lines.geometries, code, Point(lon, lat))

    def _kilometres(self, geometries: tuple[BaseGeometry, ...], code: str, point: Point) -> float | None:
        own = [geometry for c, geometry in zip(self.codes, geometries, strict=True) if c == code]
        if not own:
            return None
        if any(geometry.intersects(point) for geometry in own):
            return 0.0
        nearest = [shapely.ops.nearest_points(geometry, point)[0] for geometry in own]
        return min(haversine_m(point.x, point.y, p.x, p.y) for p in nearest) / 1000

    def bounds_of(self, codes: Iterable[str]) -> tuple[float, float, float, float] | None:
        """West, south, east, north of the given countries together (6 decimals); None when the index has
        none of them. The extent of the scope, not of the data: a pipeline that runs on into a country
        outside it (BRUA into Romania) does not widen it."""
        wanted = frozenset(codes)
        own = [geometry for code, geometry in zip(self.codes, self.geometries, strict=True) if code in wanted]
        if not own:
            return None
        west, south, east, north = shapely.total_bounds(own)
        return (round(float(west), 6), round(float(south), 6), round(float(east), 6), round(float(north), 6))

    def line_shares(self, line: LineString) -> dict[str, float]:
        """Metres of ``line`` inside each country it intersects (before any threshold)."""
        shares: dict[str, float] = {}
        areas = self._for_lines
        for i in areas.tree.query(line, predicate="intersects"):
            code = self.codes[int(i)]
            inside = length_m(line.intersection(areas.geometries[int(i)]))
            shares[code] = max(shares.get(code, 0.0), inside)
        return shares

    def countries_of_line(self, line: LineString) -> tuple[str, ...]:
        """Countries the line meaningfully runs through, longest share first.

        A country counts if at least ``min_segment_m`` of the line lies inside it. If none reaches the
        threshold, the country holding the longest share is used. Endpoints that fall outside every
        polygon (typically submarine cable landfalls) add the nearest country within tolerance.
        """
        lengths = self.line_shares(line)
        kept = {code: m for code, m in lengths.items() if m >= self.min_segment_m}
        if not kept and lengths:
            best = max(lengths.items(), key=lambda item: (item[1], item[0]))
            kept = {best[0]: best[1]}

        for lon, lat in (line.coords[0], line.coords[-1]):
            point = Point(lon, lat)
            if len(self.tree.query(point, predicate="intersects")) == 0:
                nearest = self._nearest(point, self.coastal_tolerance_deg)
                if nearest is not None:
                    kept.setdefault(nearest, 0.0)

        return tuple(code for code, _ in sorted(kept.items(), key=lambda item: (-item[1], item[0])))

    def joins_countries(self, line: LineString, countries: tuple[str, ...]) -> bool:
        """Whether a line through ``countries`` leads from one to another. One that only cuts a neighbour's
        corner, and ends in the country it began in, does not."""
        if len(countries) < 2:
            return False
        first, last = (self.country_of_point(*line.coords[i][:2]) for i in (0, -1))
        return first is None or first != last

    def boundary_features(
        self, bbox: tuple[float, float, float, float], scope: frozenset[str]
    ) -> list[dict[str, Any]]:
        """Country polygons clipped to ``bbox`` as GeoJSON features (fallback basemap and region outline)."""
        area = box(*bbox)
        features: list[dict[str, Any]] = []
        for code, geometry in sorted(zip(self.codes, self.geometries, strict=True), key=lambda item: item[0]):
            clipped = shapely.set_precision(geometry.intersection(area), 1e-5)
            if clipped.is_empty or clipped.geom_type not in {"Polygon", "MultiPolygon"}:
                continue
            features.append(
                {
                    "type": "Feature",
                    "id": f"country:{code}",
                    "geometry": shapely.geometry.mapping(clipped),
                    "properties": {"code": code, "inScope": code in scope},
                }
            )
        return features

    def _nearest(self, point: Point, max_distance_deg: float) -> str | None:
        index = self.tree.query_nearest(point, max_distance=max_distance_deg, all_matches=False)
        return self.codes[int(index[0])] if len(index) else None


def codes_in(index: CountryIndex, wanted: Iterable[str]) -> frozenset[str]:
    """Which of ``wanted`` exist in the index — used to fail early on a wrong borders file."""
    return frozenset(index.codes) & frozenset(wanted)
