/**
 * The gas border crossings as arrows of a fixed size on the screen (2026-12-03). An arrow drawn in degrees
 * doubles with every zoom level: a speck over the region, a bar across a town close up. So the crossings
 * come as points with a direction (data/gasFlows.ts `borderOverlay`) and their shape is made here for the
 * zoom the map is at; the map makes it again as the zoom changes (MapView).
 */
import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";

import type { CrossingProperties } from "../data/gasFlows";

/** The arrow's length, its head's length, in screen pixels. */
export const ARROW_PX = 56;
export const HEAD_PX = 12;

/** Width stops, kWh → px: thin when idle, at most 6 px however much went across. */
const WIDTH_STOPS: readonly (readonly [number, number])[] = [
  [0, 2],
  [25_000_000, 2.5],
  [100_000_000, 4],
  [400_000_000, 6],
];

/** The shaft's width in pixels for what went across: linear between the stops, capped at both ends. */
export function crossingWidth(kwh: number): number {
  const first = WIDTH_STOPS[0];
  const last = WIDTH_STOPS[WIDTH_STOPS.length - 1];
  if (!first || !last) return 2;
  if (kwh <= first[0]) return first[1];
  for (let index = 1; index < WIDTH_STOPS.length; index += 1) {
    const [x1, y1] = WIDTH_STOPS[index] ?? last;
    const [x0, y0] = WIDTH_STOPS[index - 1] ?? first;
    if (kwh <= x1) return Math.round((y0 + ((kwh - x0) / (x1 - x0)) * (y1 - y0)) * 100) / 100;
  }
  return last[1];
}

/** Degrees of longitude per screen pixel at `zoom` (MapLibre's 512-pixel tiles). */
export function degreesPerPixel(zoom: number): number {
  return 360 / (512 * 2 ** zoom);
}

export interface ArrowProperties {
  id: string;
  kwh: number;
  /** the shaft's width, px */
  width: number;
  /** on the label point only */
  name?: string;
  detail?: string;
}

/**
 * Each crossing as a shaft from the side the gas came from to the side it went to (so dashes moving along
 * it move with the gas), a head at the far end, and a point at the border for its label. A crossing with
 * nothing across keeps the shaft without a head.
 */
export function arrowShapes(
  crossings: FeatureCollection<Point, CrossingProperties>,
  zoom: number,
): FeatureCollection<LineString | Polygon | Point, ArrowProperties> {
  const features: Feature<LineString | Polygon | Point, ArrowProperties>[] = [];
  const perPixel = degreesPerPixel(zoom);
  for (const crossing of crossings.features) {
    const [lon, lat] = crossing.geometry.coordinates;
    if (lon === undefined || lat === undefined) continue;
    const { id, kwh, east, north, name, detail } = crossing.properties;
    const scale = Math.cos((lat * Math.PI) / 180) || 1;
    // a pixel, in the plane where a degree is as long both ways (degrees of latitude)
    const unit = perPixel * scale;
    const at = (along: number, side = 0): [number, number] => [
      lon + ((east * along - north * side) * unit) / scale,
      lat + (north * along + east * side) * unit,
    ];
    const width = crossingWidth(kwh);
    const properties = { id, kwh, width };
    const half = ARROW_PX / 2;
    const moving = kwh > 0;
    features.push({
      type: "Feature",
      // under a head the shaft stops halfway into it: no butt end shows past the head's sides
      geometry: { type: "LineString", coordinates: [at(-half), at(moving ? half - HEAD_PX / 2 : half)] },
      properties,
    });
    if (moving) {
      const spread = 4 + width;
      features.push({
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [[at(half), at(half - HEAD_PX, spread), at(half - HEAD_PX, -spread), at(half)]],
        },
        properties,
      });
    }
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lon, lat] },
      properties: { ...properties, name, detail },
    });
  }
  return { type: "FeatureCollection", features };
}
