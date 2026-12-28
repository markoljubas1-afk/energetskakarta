import { describe, expect, it } from "vitest";

import { MOTORWAYS, MOTORWAYS_DOCUMENT } from "./motorwayChargers.fixture";
import { driven, MotorwayChargersSchema } from "./motorwayChargers";

describe("the charging stations along the motorways", () => {
  it("lists each direction in the order it is driven", () => {
    const [a1] = MOTORWAYS.motorways;
    if (!a1) throw new Error("no A1");
    expect(driven(a1, "end").map((stop) => stop.km)).toEqual([57, 162, 308, 404, 442]);
    expect(driven(a1, "start").map((stop) => stop.km)).toEqual([442, 121, 57]);
    // the file's own order, which the stretches point into, stays as it was
    expect(a1.stops[5]?.km).toBe(57);
  });

  it("refuses a stretch that points at the other direction's stop or at none", () => {
    for (const wrong of [
      { km: 146, after: 5, before: 2, unknown: [] },
      { km: 146, after: 1, before: 99, unknown: [] },
      { km: 146, after: 1, before: 2, unknown: [7] },
    ]) {
      const document = structuredClone(MOTORWAYS_DOCUMENT) as unknown as {
        motorways: { longest: { end: unknown } }[];
      };
      const [first] = document.motorways;
      if (!first) throw new Error("no motorway");
      first.longest.end = wrong;
      expect(MotorwayChargersSchema.safeParse(document).success).toBe(false);
    }
  });
});
