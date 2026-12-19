/**
 * Live arrows checked against the countries' outlines: each border's arc stays off third countries and its
 * ends stand inside their own country. The outlines are a simplified Natural Earth 1:10m extract (public
 * domain), kept for tests only.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { arc, BORDER_ENDS, borderEnds, COUNTRY_ANCHORS, flowPair, PRICE_AT } from "./live";

type Point = [number, number];
type Ring = Point[];
type Shape = Ring[][];

interface Outline {
  properties: { code: string };
  geometry: { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
}

const outlines = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "../test/fixtures/scope-countries.json"), "utf8"),
) as { features: Outline[] };

const SHAPES = new Map<string, Shape>(
  outlines.features.map((f) => [
    f.properties.code,
    f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates,
  ]),
);

function shapeOf(code: string): Shape {
  const shape = SHAPES.get(code);
  if (!shape) throw new Error(`no outline for ${code}`);
  return shape;
}

function inRing([x, y]: Point, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (!a || !b) continue;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** Inside the country: inside an outer ring and outside its holes. */
const inside = (point: Point, shape: Shape): boolean =>
  shape.some(([outer, ...holes]) => !!outer && inRing(point, outer) && !holes.some((h) => inRing(point, h)));

function distanceToSegment([x, y]: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t =
    dx || dy ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy));
}

/** Distance to the country's edge, in degrees. */
const toEdge = (point: Point, shape: Shape): number =>
  Math.min(
    ...shape.flat().flatMap((ring) => ring.slice(1).map((b, i) => distanceToSegment(point, ring[i] ?? b, b))),
  );

// 2 km: the outlines are simplified to 0.01°, about a kilometre
const TOLERANCE_DEG = 0.02;

const pipelineBorders = (): string[] => {
  const source = readFileSync(
    resolve(import.meta.dirname, "../../../pipeline/src/energymap/entsoe/live.py"),
    "utf8",
  );
  const block = /^BORDERS[^=]*= \(([\s\S]*?)^\)/m.exec(source)?.[1] ?? "";
  return [...block.matchAll(/\("([A-Z]{2})", "([A-Z]{2})"\)/g)].map((m) => `${m[1]}-${m[2]}`);
};

describe("live arrows on the map", () => {
  it("has ends for every border the pipeline fetches, and none it does not", () => {
    const borders = pipelineBorders();
    expect(borders).toHaveLength(18);
    expect(Object.keys(BORDER_ENDS).sort()).toEqual([...borders].sort());
  });

  it.each(Object.entries(BORDER_ENDS))("%s: both ends stand inside their own country", (border, ends) => {
    const [from, to] = border.split("-");
    expect(inside(ends[0], shapeOf(from ?? ""))).toBe(true);
    expect(inside(ends[1], shapeOf(to ?? ""))).toBe(true);
  });

  it.each(Object.entries(BORDER_ENDS))("%s: the arc crosses no third country", (border, ends) => {
    const pair = border.split("-");
    const line = arc(ends[0], ends[1], false);
    for (const code of SCOPE_COUNTRIES.filter((c) => !pair.includes(c))) {
      const shape = shapeOf(code);
      const over = line.filter((p) => inside(p, shape) && toEdge(p, shape) > TOLERANCE_DEG);
      expect({ code, over }).toEqual({ code, over: [] });
    }
  });

  it("walks a border named the other way round from the other end", () => {
    const ends = BORDER_ENDS["SI-HR"];
    expect(borderEnds("HR", "SI")).toEqual([ends?.[1], ends?.[0]]);
  });

  it("falls back to the country points for a border it has no ends for", () => {
    expect(borderEnds("HR", "AL")).toEqual([COUNTRY_ANCHORS.HR, COUNTRY_ANCHORS.AL]);
  });

  it("stands every price and gas point inside its own country, Italy's price in the north", () => {
    for (const code of SCOPE_COUNTRIES as readonly CountryCode[]) {
      expect(inside(PRICE_AT[code], shapeOf(code))).toBe(true);
      expect(inside(COUNTRY_ANCHORS[code], shapeOf(code))).toBe(true);
    }
    // IT_NORD: north of the Po's latitude band, where the zone borders Slovenia and Austria
    expect(PRICE_AT.IT[1]).toBeGreaterThan(44.5);
    expect(COUNTRY_ANCHORS.IT).toEqual([12.4, 42.9]);
  });
});

describe("flow labels", () => {
  it("name who sends to whom, the Croatian way on the Croatian page", () => {
    expect(flowPair("hr", "SI", "HR")).toBe("SLO → HR");
    expect(flowPair("hr", "BA", "ME")).toBe("BiH → CG");
    expect(flowPair("en", "SI", "HR")).toBe("SI → HR");
  });
});
