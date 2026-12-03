import { describe, expect, it } from "vitest";

import { legendChoice } from "./legendChoice";

const ALL = ["hydro", "wind", "solar"] as const;
const of = (...values: (typeof ALL)[number][]) => new Set(values);

describe("a click on a type in the legend", () => {
  it("shows that type alone when every type is shown, or the plants are off", () => {
    expect(legendChoice(of(...ALL), ALL, "wind", true)).toEqual(of("wind"));
    expect(legendChoice(of("hydro"), ALL, "wind", false)).toEqual(of("wind"));
  });

  it("then adds or removes one type at a time", () => {
    expect(legendChoice(of("wind"), ALL, "hydro", true)).toEqual(of("wind", "hydro"));
    expect(legendChoice(of("wind", "hydro"), ALL, "wind", true)).toEqual(of("hydro"));
  });

  it("brings every type back when the last one is removed, never an empty map", () => {
    expect(legendChoice(of("wind"), ALL, "wind", true)).toEqual(of(...ALL));
    expect(legendChoice(of(), ALL, "solar", true)).toEqual(of("solar"));
  });
});
