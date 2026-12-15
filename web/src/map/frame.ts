/**
 * How far out a flight must go for some places to stay in view: a step of a guided story names its view for
 * a fair-sized map, and on a phone, with the story's card over the bottom of the map, the places the step is
 * about (its marks) can fall outside. The flight keeps the step's centre and takes the step's zoom, or less
 * when the places would not fit in the part of the map no panel hides; never more.
 *
 * Web Mercator, as MapLibre draws it: a world 512 px wide at zoom 0, twice as wide with each zoom level.
 * A tilted map is not accounted for (no step with marks is tilted).
 */

/** Room kept around each place, in pixels: for a mark, its ring and the label written under it. */
export interface Margin {
  side: number;
  above: number;
  below: number;
}

/**
 * Room a story's mark needs around its point (map/layers.ts): half its longest label ("Ispad 12:09
 * (približno)" at 13 px) to the side, its ring above, the ring and the label (offset 1.3 em) below.
 */
export const MARK_MARGIN: Margin = { side: 88, above: 20, below: 44 };

/** At most this many zoom levels out of the step's own view, however small the map. */
export const MAX_ZOOM_OUT = 2;

const WORLD_PX = 512;

/** The point's place in the world at zoom 0, in pixels from the top left. */
function project(lng: number, lat: number): [number, number] {
  const x = ((lng + 180) / 360) * WORLD_PX;
  const phi = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / Math.PI) / 2) * WORLD_PX;
  return [x, y];
}

/** The inverse of project: the place at that point of the world at zoom 0. */
function unproject(x: number, y: number): { lng: number; lat: number } {
  const lng = (x / WORLD_PX) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / WORLD_PX))) * 180) / Math.PI;
  return { lng, lat };
}

/**
 * Where the map's middle must be, at that zoom, for `place` to stand `offset` px from it (right and down
 * positive). MapLibre's own `offset` in a flight is measured at the zoom the flight starts from, so a flight
 * that goes far out loses most of it; this one is measured at the zoom the flight ends at.
 */
export function centerFor(
  place: { lng: number; lat: number },
  zoom: number,
  offset: readonly [number, number],
): { lng: number; lat: number } {
  const [x, y] = project(place.lng, place.lat);
  const scale = 2 ** zoom;
  return unproject(x - offset[0] / scale, y - offset[1] / scale);
}

/**
 * The zoom at which every place, with its margin, lies in a free part of the map `width` by `height` px
 * centred on `center`: the step's `zoom` when they already fit, otherwise the largest zoom at which they do,
 * but never more than MAX_ZOOM_OUT below the step's.
 */
export function fitZoom(
  center: { lng: number; lat: number },
  zoom: number,
  places: readonly { lng: number; lat: number }[],
  free: { width: number; height: number },
  margin: Margin,
): number {
  const [cx, cy] = project(center.lng, center.lat);
  let fitted = zoom;
  for (const place of places) {
    const [px, py] = project(place.lng, place.lat);
    const dx = Math.abs(px - cx);
    const dy = py - cy;
    // the room from the middle to the edge the place lies towards, less what its ring and label need
    const roomX = free.width / 2 - margin.side;
    const roomY = free.height / 2 - (dy > 0 ? margin.below : margin.above);
    for (const [distance, room] of [
      [dx, roomX],
      [Math.abs(dy), roomY],
    ] as const) {
      if (distance === 0) continue;
      // no room at all: as far out as allowed
      fitted = room <= 0 ? -Infinity : Math.min(fitted, Math.log2(room / distance));
    }
  }
  return Math.max(zoom - MAX_ZOOM_OUT, Math.min(zoom, fitted));
}
