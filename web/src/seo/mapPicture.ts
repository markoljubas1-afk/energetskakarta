/**
 * The small map of a country page and a topic page (D4-B): the country, the neighbours around it and the
 * assets as dots, sized by power and coloured by source like the bars. Inline SVG, so it costs no file of
 * the deployment and takes the colours of the theme from the page's CSS.
 * Its width and height give it its own ratio, so CSS scales it like an image and a wide column never shows
 * what lies beyond the frame (outlines there are cut at the region's edge).
 *
 * Projection: plate carrée with longitude shortened by the cosine of the country's middle latitude, which
 * at the region's size and latitudes is indistinguishable from the map's Web Mercator.
 */
import type { Outlines } from "../data/outlines";
import type { CountryCode, Technology } from "../domain";
import { createI18n } from "../i18n";
import type { Lang } from "../state/url";
import { escapeHtml as e } from "./markup";

/** At most this many dots, the largest first: enough to show where things are, light enough to inline. */
export const MAX_DOTS = 300;
const WIDTH = 1000;
/** Margin around the country, as a share of its longer side, so the neighbours show where it lies. */
const MARGIN = 0.1;
/** Radius of the largest dot and of a dot without power, in the picture's units. */
const MAX_RADIUS = 26;
const MIN_RADIUS = 3;
/** How far around the frame, as a share of its size, neighbours are still drawn (see touches). */
const SURROUND = 0.6;
/** Radius of every dot of a picture without power (substations): one size, large enough to see. */
const POINT_RADIUS = 5;
/** The shortest step of an outline kept, in the picture's units (its width is 1000). */
const MIN_STEP = 3;

export interface PictureDot {
  lon: number;
  lat: number;
  /** the source's colour; null for assets without one (substations, data centres…) */
  tech: Technology | null;
  /** sizes the dot; null or 0 draws the smallest */
  mw: number | null;
  /** a plant that does not run yet: a ring instead of a disc */
  planned?: boolean;
  /** what a pointer over the dot reads; for pictures with few dots, because every name is in the page twice */
  title?: string;
}

const COPY: Record<
  Lang,
  {
    some: (shown: string, total: string) => string;
    all: (total: string) => string;
    largest: string;
    sized: string;
  }
> = {
  hr: {
    some: (shown, total) => `Na slici: ${shown} od ${total}.`,
    largest: "Prikazani su najveći po snazi.",
    all: (total) => `Na slici: svih ${total}.`,
    sized: "Veličina kruga je snaga, boja izvor.",
  },
  en: {
    some: (shown, total) => `Shown: ${shown} of ${total}.`,
    largest: "The largest by capacity are shown.",
    all: (total) => `Shown: all ${total}.`,
    sized: "A circle's size is the capacity, its colour the source.",
  },
};

interface Frame {
  west: number;
  south: number;
  east: number;
  north: number;
  height: number;
  x: (lon: number) => number;
  y: (lat: number) => number;
}

type Ring = readonly (readonly [number, number])[];

/**
 * The country with a margin around it, never past ``limit`` (the outlines' box, beyond which there is no land
 * drawn and everything would look like sea).
 */
function frameOf(rings: readonly Ring[], limit: Outlines["bbox"]): Frame {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const ring of rings) {
    for (const [lon, lat] of ring) {
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  }
  const k = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const pad = MARGIN * Math.max((east - west) * k, north - south);
  const [limitWest, limitSouth, limitEast, limitNorth] = limit;
  const left = Math.max(west - pad / k, Math.min(west, limitWest));
  const right = Math.min(east + pad / k, Math.max(east, limitEast));
  const bottom = Math.max(south - pad, Math.min(south, limitSouth));
  const top = Math.min(north + pad, Math.max(north, limitNorth));
  const scale = WIDTH / ((right - left) * k);
  return {
    west: left,
    east: right,
    south: bottom,
    north: top,
    height: Math.round((top - bottom) * scale),
    x: (lon) => Math.round((lon - left) * k * scale),
    y: (lat) => Math.round((top - lat) * scale),
  };
}

/**
 * Whether a ring's box overlaps the frame widened on every side by SURROUND of its size. A wide panel shows
 * more than the frame left and right of it (the picture is centred), and that must be land where there is
 * land, not the colour of the sea.
 */
function touches(ring: Ring, frame: Frame): boolean {
  const wide = SURROUND * (frame.east - frame.west);
  const tall = SURROUND * (frame.north - frame.south);
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const [lon, lat] of ring) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return (
    east >= frame.west - wide &&
    west <= frame.east + wide &&
    north >= frame.south - tall &&
    south <= frame.north + tall
  );
}

/** A ring as a path with relative steps between whole units, steps of nothing left out. */
function path(ring: Ring, frame: Frame): string {
  let x = 0;
  let y = 0;
  const steps: string[] = [];
  for (const [index, [lon, lat]] of ring.entries()) {
    const px = frame.x(lon);
    const py = frame.y(lat);
    if (index === 0) steps.push(`M${String(px)} ${String(py)}l`);
    // a step shorter than MIN_STEP is below what the picture shows at its size: the next one carries it
    else if (Math.max(Math.abs(px - x), Math.abs(py - y)) >= MIN_STEP) {
      steps.push(`${String(px - x)} ${String(py - y)}`);
    } else continue;
    x = px;
    y = py;
  }
  return `${steps.join(" ")}z`;
}

function paths(rings: readonly Ring[], cls: string, frame: Frame): string {
  const d = rings.filter((ring) => touches(ring, frame)).map((ring) => path(ring, frame));
  return d.length === 0 ? "" : `<path class="${cls}" d="${d.join("")}"/>`;
}

/**
 * The figure for ``code``: its outline, the neighbours in view and ``dots``; empty when the outlines do not
 * have the country (an older release), so the page stays as it was.
 */
export function mapPicture(
  outlines: Outlines,
  code: CountryCode,
  dots: readonly PictureDot[],
  { label, lang }: { label: string; lang: Lang },
): string {
  const own = outlines.countries[code];
  if (!own || own.length === 0) return "";
  const neighbours = Object.entries(outlines.countries).flatMap(([other, rings]) =>
    other === code ? [] : [rings],
  );
  const { svg, shown, inside } = drawn(own, neighbours, outlines.bbox, dots, label);
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  const largest = shown[0]?.mw ?? 0;
  const caption = [
    ...(inside === 0
      ? []
      : [
          shown.length < inside
            ? copy.some(i18n.number(shown.length), i18n.number(inside))
            : copy.all(i18n.number(inside)),
        ]),
    ...(largest > 0 && shown.length < inside ? [copy.largest] : []),
    ...(largest > 0 ? [copy.sized] : []),
  ].join(" ");
  return figure(svg, caption);
}

/** The figure for an area inside a country, over the outlines of all the countries around it. */
export function areaPicture(
  outlines: Outlines,
  own: readonly Ring[],
  dots: readonly PictureDot[],
  { label, caption }: { label: string; caption: string },
): string {
  if (own.length === 0) return "";
  return figure(drawn(own, Object.values(outlines.countries), outlines.bbox, dots, label).svg, caption);
}

const figure = (svg: string, caption: string): string =>
  `<figure class="mapfig">${svg}${caption ? `<figcaption>${e(caption)}</figcaption>` : ""}</figure>`;

function drawn(
  own: readonly Ring[],
  around: readonly (readonly Ring[])[],
  limit: Outlines["bbox"],
  dots: readonly PictureDot[],
  label: string,
): { svg: string; shown: PictureDot[]; inside: number } {
  const frame = frameOf(own, limit);
  const neighbours = around.map((rings) => paths(rings, "nb", frame)).join("");
  const inside = dots
    .filter(
      (dot) =>
        dot.lon >= frame.west && dot.lon <= frame.east && dot.lat >= frame.south && dot.lat <= frame.north,
    )
    .sort((a, b) => (b.mw ?? 0) - (a.mw ?? 0));
  const shown = inside.slice(0, MAX_DOTS);
  const largest = shown[0]?.mw ?? 0;
  const circles = shown
    .map((dot) => {
      const r =
        largest > 0 && (dot.mw ?? 0) > 0
          ? Math.max(MIN_RADIUS, MAX_RADIUS * Math.sqrt((dot.mw ?? 0) / largest))
          : largest > 0
            ? MIN_RADIUS
            : POINT_RADIUS;
      const place = `class="${dot.tech ? `t-${dot.tech}` : "dot"}${dot.planned ? " plan" : ""}" cx="${String(frame.x(dot.lon))}" cy="${String(frame.y(dot.lat))}" r="${String(Math.round(r * 10) / 10)}"`;
      return dot.title === undefined
        ? `<circle ${place}/>`
        : `<circle ${place}><title>${e(dot.title)}</title></circle>`;
    })
    .join("");
  const svg =
    `<svg viewBox="0 0 ${String(WIDTH)} ${String(frame.height)}" width="${String(WIDTH)}" height="${String(frame.height)}" role="img" focusable="false">` +
    `<title>${e(label)}</title>${neighbours}${paths(own, "own", frame)}${circles}</svg>`;
  return { svg, shown, inside: inside.length };
}
