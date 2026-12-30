import { describe, expect, it } from "vitest";

import { SAMPLE_COUNTIES } from "./counties.fixture";
import { CountiesSchema } from "./counties";

const [zadar, ...others] = SAMPLE_COUNTIES.counties;
const withRow = (row: unknown[]): unknown => ({
  ...SAMPLE_COUNTIES,
  counties: [{ ...zadar, plants: [row] }, ...others],
});

describe("counties.json", () => {
  it("turns a row into a named record", () => {
    const parsed = CountiesSchema.parse(SAMPLE_COUNTIES);
    expect(parsed.counties[0]?.plants[4]).toEqual({
      id: "gem:L1:planned",
      name: "SE Plan",
      nameHr: null,
      technology: "solar",
      capacityMw: 150,
      status: "planned",
      plannedPhase: "announced",
      year: 2027,
      approximate: true,
    });
  });

  it("refuses columns in another order, an unknown source and a county Croatia does not have", () => {
    const fields = [...SAMPLE_COUNTIES.plantFields].reverse();
    expect(CountiesSchema.safeParse({ ...SAMPLE_COUNTIES, plantFields: fields }).success).toBe(false);
    const row = ["osm:way/1", "X", null, "magic", 1, "operating", null, null, false];
    expect(CountiesSchema.safeParse(withRow(row)).success).toBe(false);
    const counties = [{ ...zadar, code: "HR-22" }];
    expect(CountiesSchema.safeParse({ ...SAMPLE_COUNTIES, counties }).success).toBe(false);
  });
});
