import type { FeatureCollection, Point } from "geojson";
import { describe, expect, it } from "vitest";

import type { CrossingProperties } from "../data/gasFlows";
import { ARROW_PX, arrowShapes, crossingWidth, degreesPerPixel, HEAD_PX } from "./gasArrows";

// a crossing on the equator, so a pixel is as many degrees both ways; gas going north
const crossing = (kwh: number, east = 0, north = 1): FeatureCollection<Point, CrossingProperties> => ({
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: { type: "Point", coordinates: [10, 0] },
      properties: { id: "x", kwh, east, north, name: "X", detail: "HR → SI" },
    },
  ],
});

const shaftOf = (kwh: number, zoom: number, east = 0, north = 1) => {
  const shaft = arrowShapes(crossing(kwh, east, north), zoom).features.find(
    (feature) => feature.geometry.type === "LineString",
  );
  if (shaft?.geometry.type !== "LineString") throw new Error("no shaft");
  return shaft.geometry.coordinates;
};

describe("gas arrows of a fixed size on the screen", () => {
  it("are as long in pixels at every zoom: half as many degrees one level closer", () => {
    for (const zoom of [5, 8, 11]) {
      const [start, end] = shaftOf(0, zoom);
      const pixels = ((end?.[1] ?? 0) - (start?.[1] ?? 0)) / degreesPerPixel(zoom);
      expect(pixels).toBeCloseTo(ARROW_PX, 6);
    }
  });

  it("run from where the gas came from to where it went, centred on the crossing", () => {
    const [start, end] = shaftOf(50e6, 8);
    const pixel = degreesPerPixel(8);
    expect(start?.[1]).toBeCloseTo(-(ARROW_PX / 2) * pixel, 9);
    // the shaft stops halfway into the head
    expect(end?.[1]).toBeCloseTo((ARROW_PX / 2 - HEAD_PX / 2) * pixel, 9);
    expect(start?.[0]).toBeCloseTo(10, 9);
    // gas going west: the shaft runs east to west
    const [from, to] = shaftOf(50e6, 8, -1, 0);
    expect((from?.[0] ?? 0) > (to?.[0] ?? 0)).toBe(true);
  });

  it("give a head only to a crossing where gas went across, and every crossing its label", () => {
    const kinds = (kwh: number) =>
      arrowShapes(crossing(kwh), 7).features.map((feature) => feature.geometry.type);
    expect(kinds(25e6)).toEqual(["LineString", "Polygon", "Point"]);
    expect(kinds(0)).toEqual(["LineString", "Point"]);
    const label = arrowShapes(crossing(25e6), 7).features.at(-1);
    expect(label?.properties).toEqual({ id: "x", kwh: 25e6, width: 2.5, name: "X", detail: "HR → SI" });
  });

  it("widen with the flow between 2 and 6 px, never beyond", () => {
    expect(crossingWidth(0)).toBe(2);
    expect(crossingWidth(62_500_000)).toBe(3.25);
    expect(crossingWidth(400_000_000)).toBe(6);
    expect(crossingWidth(5_000_000_000)).toBe(6);
  });
});
