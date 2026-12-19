import { describe, expect, it } from "vitest";

import { STATUSES, TECHNOLOGIES } from "../domain";
import { showingCountryPlants } from "./showOnMap";
import { defaultState } from "./url";

describe("showing a country's plants for a lit technology", () => {
  it("clears a type or status filter left from before, so the lit type is never hidden", () => {
    const before = {
      ...defaultState("hr"),
      page: "energy" as const,
      technologies: new Set(["solar"] as const),
      statuses: new Set(["construction", "planned"] as const),
    };
    const after = showingCountryPlants(before, "HR");
    expect(after.page).toBe("map");
    expect(after.layers.has("plants")).toBe(true);
    expect([...after.countries]).toEqual(["HR"]);
    expect([...after.technologies]).toEqual([...TECHNOLOGIES]);
    expect([...after.statuses]).toEqual([...STATUSES]);
    // the other layers stay as they were
    expect(after.layers.has("lines")).toBe(before.layers.has("lines"));
  });
});
