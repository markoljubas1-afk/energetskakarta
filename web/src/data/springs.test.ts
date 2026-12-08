/** Thermal springs (Faza G, G-4), against real OpenStreetMap springs of 2026-12-08. */
import { describe, expect, it } from "vitest";

import { SAMPLE_SPRINGS } from "./springs.fixture";
import { springFeatures, springsByCountry, SpringsSchema, withSprings } from "./springs";

describe("thermal springs", () => {
  it("parses the published rows, and refuses a build whose columns are in another order", () => {
    expect(SpringsSchema.parse(SAMPLE_SPRINGS).springs).toHaveLength(9);
    expect(() =>
      SpringsSchema.parse({
        ...SAMPLE_SPRINGS,
        fields: ["lat", "lon", "country", "name", "temperatureC", "id"],
      }),
    ).toThrow();
  });

  it("makes points marked as springs, with a name and a temperature only where OpenStreetMap has them", () => {
    const features = springFeatures(SAMPLE_SPRINGS);
    const jokobanja = features.find((each) => each.id === "osm:node/4398544992");
    expect(jokobanja?.geometry.coordinates).toEqual([16.281652, 45.937208]);
    expect(jokobanja?.properties).toEqual({
      spring: true,
      country: "HR",
      name: "Jokobanja",
      temperatureC: 52,
    });
    // Holta Springs has no temperature mapped: none is made up
    expect(features.find((each) => each.id === "osm:node/9201246515")?.properties).toEqual({
      spring: true,
      country: "AL",
      name: "Holta Springs",
    });
    expect(features.every((each) => each.properties?.spring === true)).toBe(true);
  });

  it("adds the springs to the geothermal features, and stands alone while those are missing", () => {
    const site = {
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [16.88, 45.87] },
      properties: { id: "velika-1", status: "stopped" },
    };
    const merged = withSprings({ type: "FeatureCollection", features: [site] }, SAMPLE_SPRINGS);
    expect(merged?.features).toHaveLength(10);
    expect(merged?.features[0]).toBe(site);
    expect(withSprings(null, SAMPLE_SPRINGS)?.features).toHaveLength(9);
    expect(withSprings(null, null)).toBeNull();
  });

  it("counts them by country, most first, ties in the map's order", () => {
    expect(springsByCountry(SAMPLE_SPRINGS)).toEqual([
      { country: "IT", count: 3 },
      // Croatia and Albania have two each: Croatia comes first on the map
      { country: "HR", count: 2 },
      { country: "AL", count: 2 },
      { country: "SI", count: 1 },
      { country: "AT", count: 1 },
    ]);
    expect(springsByCountry({ ...SAMPLE_SPRINGS, springs: [] })).toEqual([]);
  });
});
