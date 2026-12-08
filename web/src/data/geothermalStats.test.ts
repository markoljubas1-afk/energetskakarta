/** Geothermal statistics by country (Faza G, step G-1), against Eurostat's real figures of 2026-12-08. */
import { describe, expect, it } from "vitest";

import { SAMPLE_GEOTHERMAL_STATS } from "./geothermalStats.fixture";
import {
  geothermalOf,
  geothermalRows,
  GeothermalStatsSchema,
  idleCapacity,
  TJ_PER_GWH,
  usesGeothermal,
} from "./geothermalStats";

describe("geothermal statistics", () => {
  it("parses the published shape and leaves out a country the map does not know", () => {
    const parsed = GeothermalStatsSchema.parse({
      ...SAMPLE_GEOTHERMAL_STATS,
      countries: { ...SAMPLE_GEOTHERMAL_STATS.countries, MK: SAMPLE_GEOTHERMAL_STATS.countries.SI },
      behind: ["MK"],
    });
    expect(Object.keys(parsed.countries)).toHaveLength(10);
    expect(parsed.behind).toEqual([]);
    expect(() =>
      GeothermalStatsSchema.parse({
        ...SAMPLE_GEOTHERMAL_STATS,
        countries: { HR: [{ ...SAMPLE_GEOTHERMAL_STATS.countries.HR?.[0], mw: -1 }] },
      }),
    ).toThrow();
  });

  it("orders by electricity, then heat, then capacity, and ties keep the map's order", () => {
    const rows = geothermalRows(SAMPLE_GEOTHERMAL_STATS);
    expect(rows.map((row) => row.country)).toEqual([
      "IT",
      "HU",
      "SI",
      "AT",
      "HR",
      "RS",
      "BA",
      "ME",
      "AL",
      "XK",
    ]);
    expect(rows.every((row) => row.year === 2024 && !row.behind)).toBe(true);
    const hungary = geothermalOf(SAMPLE_GEOTHERMAL_STATS, "HU");
    // 3,764 TJ of heat used directly is 1,045.6 GWh
    expect(hungary?.heatGwh).toBeCloseTo(3764 / TJ_PER_GWH, 6);
    expect(hungary && [hungary.gwh, hungary.mw]).toEqual([12, 3]);
  });

  it("tells a country that uses geothermal energy, and capacity listed without production", () => {
    const by = (code: string) => geothermalOf(SAMPLE_GEOTHERMAL_STATS, code);
    const croatia = by("HR");
    const austria = by("AT");
    const hungary = by("HU");
    const slovenia = by("SI");
    const albania = by("AL");
    if (!croatia || !austria || !hungary || !slovenia || !albania) throw new Error("missing country");
    expect([croatia, austria].map(idleCapacity)).toEqual([true, true]);
    expect([hungary, slovenia].map(idleCapacity)).toEqual([false, false]);
    expect([slovenia, croatia].map(usesGeothermal)).toEqual([true, true]);
    expect(usesGeothermal(albania)).toBe(false);
  });

  it("shows a country far behind with its own last year", () => {
    const { XK = [], ...rest } = SAMPLE_GEOTHERMAL_STATS.countries;
    const doc = GeothermalStatsSchema.parse({
      ...SAMPLE_GEOTHERMAL_STATS,
      countries: { ...rest, XK: XK.slice(0, 1) },
      behind: ["XK"],
    });
    const kosovo = geothermalOf(doc, "XK");
    expect(kosovo && [kosovo.year, kosovo.behind]).toEqual([2023, true]);
    // a country that is not behind but lacks the year of comparison is not shown at all
    const gap = { ...SAMPLE_GEOTHERMAL_STATS, countries: { ...rest, XK: XK.slice(0, 1) } };
    expect(geothermalOf(gap, "XK")).toBeNull();
  });
});
