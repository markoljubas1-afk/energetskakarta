/**
 * A sign for each type of plant, drawn inside its disc from the country views on (zoom 8): a drop for hydro,
 * blades for wind, a sun, a flame… so a type is told by shape as well as by colour, which matters where a
 * plant sits on a line of nearly the same colour, and for readers who do not see the colours apart.
 *
 * The signs are our own simple shapes on a 24 × 24 grid. They are drawn once in the browser and handed to
 * MapLibre as signed distance fields (SDF), so the style colours them: the ground's colour on a running
 * plant's disc, the type's own colour in a planned plant's ring.
 */
import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";

import { TECHNOLOGIES, type Technology } from "../domain";
import { OIL_MARKS } from "./oilMarks";
import { PRICE_NONE_HATCH } from "./sources";

/** A part of a sign: a filled outline, or a stroked line (width in grid units). */
export type SignPart = { fill: string; evenOdd?: true } | { stroke: string; width: number };

const GRID = 24;
const CENTRE = GRID / 2;

const round = (value: number): number => Math.round(value * 100) / 100;

/** A closed polygon through points given as [angle in degrees from twelve o'clock, radius] around the centre. */
function polar(points: readonly (readonly [number, number])[]): string {
  return (
    points
      .map(([degrees, radius], index) => {
        const angle = ((degrees - 90) * Math.PI) / 180;
        const x = round(CENTRE + radius * Math.cos(angle));
        const y = round(CENTRE + radius * Math.sin(angle));
        return `${index === 0 ? "M" : "L"}${String(x)} ${String(y)}`;
      })
      .join(" ") + " Z"
  );
}

function circle(x: number, y: number, r: number): string {
  return `M${String(x - r)} ${String(y)} a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0 a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0 Z`;
}

/** Three blades around a hub, a third of a turn apart. */
const blades = [0, 120, 240]
  .map((at) =>
    polar([
      [at - 14, 2.2],
      [at - 6, 10.5],
      [at + 4, 10.5],
      [at + 22, 2.2],
    ]),
  )
  .join(" ");

/** The trefoil: three sectors of a ring and a dot in the middle. */
const trefoil =
  [0, 120, 240]
    .map((at) =>
      polar([
        [at - 30, 3.6],
        [at - 30, 10],
        [at - 15, 10.4],
        [at, 10.5],
        [at + 15, 10.4],
        [at + 30, 10],
        [at + 30, 3.6],
      ]),
    )
    .join(" ") +
  " " +
  circle(CENTRE, CENTRE, 2);

/** Eight short rays around the sun. */
const rays = Array.from({ length: 8 }, (_, index) => {
  const angle = (index * Math.PI) / 4;
  const [inner, outer] = [6.8, 10];
  const at = (r: number) =>
    `${String(round(CENTRE + r * Math.cos(angle)))} ${String(round(CENTRE + r * Math.sin(angle)))}`;
  return `M${at(inner)} L${at(outer)}`;
}).join(" ");

export const SIGNS: Record<Technology, readonly SignPart[]> = {
  hydro: [{ fill: "M12 2.5 C12 2.5 4.5 10.5 4.5 15 A7.5 7.5 0 0 0 19.5 15 C19.5 10.5 12 2.5 12 2.5 Z" }],
  // water pumped up and let down again: an arrow each way
  pumped_storage: [
    { fill: "M8 3 L3 9 H6.5 V21 H9.5 V9 H13 Z" },
    { fill: "M16 21 L21 15 H17.5 V3 H14.5 V15 H11 Z" },
  ],
  solar: [{ fill: circle(CENTRE, CENTRE, 4.6) }, { stroke: rays, width: 2.2 }],
  wind: [{ fill: blades + " " + circle(CENTRE, CENTRE, 2.4) }],
  nuclear: [{ fill: trefoil }],
  gas: [
    {
      fill: "M12 2 C13 7 18.5 9.5 18.5 15 A6.5 6.5 0 0 1 5.5 15 C5.5 11 8.5 8.5 9.5 5.5 C10.5 8.5 12 9.5 12 9.5 C12.5 7 12.5 4.5 12 2 Z",
    },
  ],
  // three lumps
  coal: [{ fill: circle(7.6, 15.6, 4.6) + " " + circle(16.4, 15.6, 4.6) + " " + circle(12, 8, 4.6) }],
  // a brick: lignite is dug as blocks of earth, told apart from coal by shape
  lignite: [{ fill: "M3.5 8 L12 3.5 L20.5 8 V16.5 L12 21 L3.5 16.5 Z" }],
  // a barrel with two hoops
  oil: [
    {
      fill: "M5.5 3.5 H18.5 V20.5 H5.5 Z M5.5 8.6 H18.5 V10.4 H5.5 Z M5.5 13.6 H18.5 V15.4 H5.5 Z",
      evenOdd: true,
    },
  ],
  biomass: [
    { fill: "M4.5 19.5 C4.5 9.5 10.5 3.5 20.5 3.5 C20.5 13.5 14.5 19.5 4.5 19.5 Z" },
    { stroke: "M3 21 L13 11", width: 2 },
  ],
  // steam rising from the ground
  geothermal: [
    {
      stroke:
        "M6.5 21 C4.5 17 8.5 15 6.5 11 C4.5 7 8.5 5.5 7.5 3 M12 21 C10 17 14 15 12 11 C10 7 14 5.5 13 3 M17.5 21 C15.5 17 19.5 15 17.5 11 C15.5 7 19.5 5.5 18.5 3",
      width: 2.2,
    },
  ],
  battery: [
    {
      fill: "M3 6.5 H18 V17.5 H3 Z M5 8.5 H16 V15.5 H5 Z M6.5 10 H9.5 V14 H6.5 Z M11.5 10 H14.5 V14 H11.5 Z M18 9.5 H21 V14.5 H18 Z",
      evenOdd: true,
    },
  ],
  other: [{ fill: circle(CENTRE, CENTRE, 4.5) }],
};

/** The name a sign has in the style; the style asks for it per plant (`plantSignImage`). */
export const SIGN_PREFIX = "plant-sign-";
export const signId = (technology: Technology): string => `${SIGN_PREFIX}${technology}`;

/** The style's expression for a plant's sign. */
export const plantSignImage: ExpressionSpecification = ["concat", SIGN_PREFIX, ["get", "technology"]];

/** Pixels of the drawn image, its pixel ratio, and the room around the sign that the distance field needs. */
export const SIGN_PIXELS = 48;
export const SIGN_PIXEL_RATIO = 2;
const BUFFER = 4;
/** How large the sign is drawn, in CSS pixels across, at icon-size 1. */
export const SIGN_CSS = (SIGN_PIXELS - 2 * BUFFER) / SIGN_PIXEL_RATIO;

/**
 * A signed distance field from an alpha mask (`size` × `size`, inside where alpha ≥ 128), in the encoding
 * MapLibre reads for SDF icons: the edge at 191, inside above it, outside below, falling over `radius` pixels.
 * Pure (an exact search within `radius`), so it is checked without a canvas.
 */
export function distanceField(alpha: Uint8ClampedArray, size: number, radius: number): Uint8ClampedArray {
  const inside = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < size && y < size && (alpha[y * size + x] ?? 0) >= 128;
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const here = inside(x, y);
      let nearest = radius + 0.5;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (inside(x + dx, y + dy) !== here) nearest = Math.min(nearest, Math.hypot(dx, dy));
        }
      }
      // the edge lies half a pixel from the last pixel on either side
      const signed = here ? -(nearest - 0.5) : nearest - 0.5;
      const value = 255 - 255 * (signed / radius + 0.25);
      out.fill(Math.round(Math.min(255, Math.max(0, value))), 4 * (y * size + x), 4 * (y * size + x) + 4);
    }
  }
  return out;
}

/** A sign as an SDF image, drawn on a canvas of the page; null without a 2D canvas. */
export function signImage(
  parts: readonly SignPart[],
): { width: number; height: number; data: Uint8Array } | null {
  const canvas = document.createElement("canvas");
  canvas.width = SIGN_PIXELS;
  canvas.height = SIGN_PIXELS;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const scale = (SIGN_PIXELS - 2 * BUFFER) / GRID;
  ctx.setTransform(scale, 0, 0, scale, BUFFER, BUFFER);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const part of parts) {
    if ("fill" in part) {
      ctx.fill(new Path2D(part.fill), part.evenOdd ? "evenodd" : "nonzero");
    } else {
      ctx.lineWidth = part.width;
      ctx.stroke(new Path2D(part.stroke));
    }
  }
  const pixels = ctx.getImageData(0, 0, SIGN_PIXELS, SIGN_PIXELS).data;
  const alpha = new Uint8ClampedArray(SIGN_PIXELS * SIGN_PIXELS);
  for (let at = 0; at < alpha.length; at++) alpha[at] = pixels[4 * at + 3] ?? 0;
  const field = distanceField(alpha, SIGN_PIXELS, BUFFER);
  return { width: SIGN_PIXELS, height: SIGN_PIXELS, data: new Uint8Array(field.buffer) };
}

/**
 * A guided story's mark keeps its room among the basemap's names (layers.ts, `story-mark-label`): the dot and
 * its ring are circles, and circles take no part in placing names, so the label layer carries this clear
 * image over the mark. It draws nothing; it only holds the ring's room (radius 12, stroke 2) when the names
 * are placed, and the basemap's names, placed after ours, give way to it.
 */
export const MARK_SPACE_IMAGE = "story-mark-space";
/** Pixels across the clear image, at pixel ratio 1: the ring's outer edge, 2 × (12 + 2). */
export const MARK_SPACE_PIXELS = 28;

/** The clear image that holds a mark's room: every pixel transparent. */
export function markSpaceImage(): { width: number; height: number; data: Uint8Array } {
  return {
    width: MARK_SPACE_PIXELS,
    height: MARK_SPACE_PIXELS,
    data: new Uint8Array(MARK_SPACE_PIXELS * MARK_SPACE_PIXELS * 4),
  };
}

/** Pixels across one tile of the no-price hatch, at pixel ratio 2 (8 CSS pixels between stripes). */
export const HATCH_PIXELS = 16;

/**
 * One tile of the hatch for countries without a price: thin diagonal stripes in a neutral grey, half
 * transparent, so the land shows through and it reads on both themes.
 */
export function hatchImage(): { width: number; height: number; data: Uint8Array } {
  const n = HATCH_PIXELS;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // a stripe 3 px wide along x + y = const, repeating every tile, so tiles join without seams
      if ((x + y) % n < 3) {
        const i = (y * n + x) * 4;
        data.set([150, 158, 166, 150], i);
      }
    }
  }
  return { width: n, height: n, data };
}

/**
 * Draw an image whenever a style asks for one the map lacks: a new style (theme, language) starts without
 * images. MapLibre waits for this resolver before it gives up on an image; the `styleimagemissing` event
 * comes too late for the tiles that asked first (they were drawn without signs). A map has one resolver, so
 * this one gives both the plants' signs and the marks' clear room. Returns the function that removes it.
 */
export function provideImages(map: MapLibreMap): () => void {
  const signs = new Map<string, readonly SignPart[]>([
    ...TECHNOLOGIES.map((technology) => [signId(technology), SIGNS[technology]] as const),
    ...OIL_MARKS,
  ]);
  map.setMissingStyleImageResolver((id) => {
    if (map.hasImage(id)) return;
    if (id === MARK_SPACE_IMAGE) {
      map.addImage(id, markSpaceImage(), { pixelRatio: 1 });
      return;
    }
    if (id === PRICE_NONE_HATCH) {
      map.addImage(id, hatchImage(), { pixelRatio: 2 });
      return;
    }
    const parts = signs.get(id);
    if (!parts) return;
    const image = signImage(parts);
    if (image) map.addImage(id, image, { pixelRatio: SIGN_PIXEL_RATIO, sdf: true });
  });
  return () => {
    map.setMissingStyleImageResolver(null);
  };
}
