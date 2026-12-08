/**
 * A document with a country the web does not know (North Macedonia, outside the map), or without one
 * it does know (Croatia), must not break a layer or a page (Faza AX, step AX-W).
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { ALL, PeriodsSchema, series } from "./energy";
import { SAMPLE_PROJECTIONS } from "./projections.fixture";
import { ProjectionsSchema, seriesFor } from "./projections";
import { countryList, countryRecord } from "./scope";

describe("countryRecord", () => {
  const schema = countryRecord(z.number());

  it("keeps the map's countries in their order and leaves out the ones the web does not know", () => {
    const parsed = schema.parse({ MK: 3, SI: 2, HR: 1, GR: 4 });
    expect(parsed).toEqual({ HR: 1, SI: 2 });
    expect(Object.keys(parsed)).toEqual(["HR", "SI"]);
  });

  it("accepts a document without some of the map's countries", () => {
    expect(schema.parse({ SI: 2 })).toEqual({ SI: 2 });
    expect(schema.parse({})).toEqual({});
  });

  it("still checks every value, also of a country it leaves out", () => {
    expect(() => schema.parse({ HR: 1, MK: "three" })).toThrow();
  });
});

describe("countryList", () => {
  it("keeps the map's countries in the document's order", () => {
    expect(countryList().parse(["SI", "MK", "HR", "GR"])).toEqual(["SI", "HR"]);
  });
});

describe("documents", () => {
  it("projections: a country outside the map, and no Croatia, still parse and add up", () => {
    const { HR, ...withoutCroatia } = SAMPLE_PROJECTIONS.countries;
    expect(HR).toBeDefined();
    const macedonia = SAMPLE_PROJECTIONS.countries.SI ?? [];
    const doc = ProjectionsSchema.parse({
      ...SAMPLE_PROJECTIONS,
      countries: { ...withoutCroatia, MK: macedonia },
    });
    expect((doc.countries as Record<string, unknown>).MK).toBeUndefined();
    expect(doc.countries.HR).toBeUndefined();
    const countries = seriesFor(doc, "ALL", "solar").map((each) => each.country);
    expect(countries).not.toContain("MK");
    expect(countries).not.toContain("HR");
    expect(seriesFor(doc, "HR", "solar")).toEqual([]);
  });

  it("energy: the sum of all countries counts only the map's countries", () => {
    const block = (hydro: number) => ({
      periods: ["2025"],
      generation: { hydro: [hydro] },
      consumption: {},
      load: [hydro],
      coverage: { generation: [1], load: [1] },
    });
    const periods = PeriodsSchema.parse({
      version: 1,
      unit: "MWh",
      countries: {
        HR: { months: block(1), years: block(10) },
        MK: { months: block(1000), years: block(1000) },
      },
    });
    expect(series(periods, ALL, "year").generation.hydro).toEqual([10]);
  });
});
