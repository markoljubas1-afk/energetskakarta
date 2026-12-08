import { describe, expect, it } from "vitest";

import { SAMPLE_PROJECTIONS } from "./projections.fixture";
import {
  hasProduction,
  projectionRows,
  ProjectionsSchema,
  technologiesIn,
  valueIn,
  type Projections,
} from "./projections";

const doc: Projections = ProjectionsSchema.parse(SAMPLE_PROJECTIONS);

describe("projections", () => {
  it("reads the document the pipeline computed", () => {
    expect(doc.horizon).toEqual([2027, 2031]);
    expect(technologiesIn(doc, "HR")).toEqual(["solar", "wind", "hydro", "battery"]);
    // Slovenia reports no battery: no series rather than a zero
    expect(technologiesIn(doc, "SI")).toEqual(["solar", "wind", "hydro"]);
    expect(hasProduction(doc, "HR", "solar")).toBe(true);
    expect(hasProduction(doc, "HR", "battery")).toBe(false);
  });

  it("joins the measured years and the scenarios at the start", () => {
    const rows = projectionRows(doc, "HR", "solar", "mw");
    if (!rows) throw new Error("no rows");
    expect(rows.start).toBe(2024);
    expect(rows.years.at(-1)).toBe(2031);
    expect(valueIn(rows, rows.measured, 2024)).toBe(901.8);
    expect(valueIn(rows, rows.measured, 2025)).toBeNull();
    for (const column of [rows.conservative, rows.base, rows.ambitious])
      expect(valueIn(rows, column, 2024)).toBe(901.8);
    expect(valueIn(rows, rows.base, 2023)).toBeNull();
    expect(
      [rows.conservative, rows.base, rows.ambitious].map((column) => valueIn(rows, column, 2031)),
    ).toEqual([1792.5, 2683.3, 3112.3]);
  });

  it("adds the countries up, each with its own measured years", () => {
    // Croatia's hydro is measured to 2023 (Eurostat wrote 0 for 2024), the others' to 2024
    const hydro = projectionRows(doc, "ALL", "hydro", "mw");
    if (!hydro) throw new Error("no rows");
    expect(hydro.start).toBe(2023);
    const croatia = SAMPLE_PROJECTIONS.countries.HR?.find((each) => each.technology === "hydro");
    const others = Object.entries(SAMPLE_PROJECTIONS.countries)
      .filter(([code]) => code !== "HR")
      .map(([, series]) => series.find((each) => each.technology === "hydro")?.measured.at(-1)?.mw ?? 0);
    const expected = (croatia?.years[0]?.mw.base ?? 0) + others.reduce((a, b) => a + b, 0);
    expect(valueIn(hydro, hydro.base, 2024)).toBeCloseTo(expected, 0);
    expect(valueIn(hydro, hydro.measured, 2024)).toBeNull();
  });

  it("gives production only where there is a capacity factor", () => {
    expect(projectionRows(doc, "HR", "battery", "gwh")).toBeNull();
    const rows = projectionRows(doc, "HR", "wind", "gwh");
    expect(rows && valueIn(rows, rows.measured, 2024)).toBeGreaterThan(2000);
    expect(projectionRows(doc, "SI", "battery", "mw")).toBeNull();
  });

  it("refuses scenarios out of order", () => {
    const broken = structuredClone(SAMPLE_PROJECTIONS);
    const first = broken.countries.HR?.[0]?.years[0];
    if (!first) throw new Error("no year");
    first.mw.conservative = first.mw.ambitious + 100;
    expect(() => ProjectionsSchema.parse(broken)).toThrow(/out of order/);
  });
});
