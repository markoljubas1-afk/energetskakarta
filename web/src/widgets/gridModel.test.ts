import { describe, expect, it } from "vitest";

import {
  balanced,
  HIGHEST,
  LOADS,
  LOWEST,
  outcome,
  SHEDDING,
  SOURCES,
  START,
  type GridState,
} from "./gridModel";

const grid = (
  sources: Partial<GridState["sources"]>,
  loads: Partial<GridState["loads"]> = {},
): GridState => ({
  sources: { ...START.sources, ...sources },
  loads: { ...START.loads, ...loads },
});

describe("the made-up grid", () => {
  it("starts in balance, as its lists of sources and consumers say", () => {
    expect(outcome(START)).toEqual({ generation: 650, load: 650, hz: 50, verdict: "balance", shed: 0 });
    for (const { id, start } of SOURCES) expect(START.sources[id]).toBe(start);
    for (const { id, start } of LOADS) expect(START.loads[id]).toBe(start);
  });

  it("falls when too little is generated, and rises when too much is", () => {
    // 20 MW of 650 missing: 5 × 0.031 = 0.15 Hz, within what reserves put right
    expect(outcome(grid({ gas: 130 }))).toMatchObject({ hz: 49.85, verdict: "small" });
    expect(outcome(grid({ gas: 60 }))).toMatchObject({ hz: 49.31, verdict: "low", shed: 0 });
    expect(outcome(grid({ gas: 250 }))).toMatchObject({ hz: 50.77, verdict: "high" });
  });

  it("cuts consumers off from 49 Hz down, in the Regulation's bounds: 5 % at 49 Hz, 45 % at 48 Hz", () => {
    expect(SHEDDING.length).toBeGreaterThanOrEqual(6);
    expect([SHEDDING[0], SHEDDING.at(-1)]).toEqual([
      { hz: 49, percent: 5 },
      { hz: 48, percent: 45 },
    ]);
    // no step cuts off more than a tenth
    for (const [index, step] of SHEDDING.entries())
      expect(step.percent - (SHEDDING[index - 1]?.percent ?? 0)).toBeLessThanOrEqual(10);
    expect(outcome(grid({ gas: 20 }))).toMatchObject({ hz: 49, verdict: "shed", shed: 5 });
    expect(outcome(grid({ wind: 50 }))).toMatchObject({ hz: 48.46, verdict: "shed", shed: 21 });
    expect(outcome(grid({ wind: 0, gas: 0 }))).toMatchObject({ hz: LOWEST, verdict: "collapse" });
  });

  it("holds to the scale with nothing connected, and has no frequency when nothing runs", () => {
    const nobody = { homes: false, factory: false };
    expect(outcome(grid({}, nobody))).toMatchObject({ hz: HIGHEST, verdict: "high", load: 0 });
    expect(outcome(grid({ wind: 0, water: 0, gas: 0 }, nobody))).toMatchObject({ hz: null, verdict: "idle" });
  });

  it("is balanced by water, then gas, and holds the wind back only when it alone is too much", () => {
    const all = grid({ wind: 500 }, { cars: true, heat: true });
    expect(balanced(all).sources).toEqual({ wind: 500, water: 400, gas: 100 });
    expect(outcome(balanced(all)).verdict).toBe("balance");
    const night = grid({ wind: 500 }, { homes: false });
    expect(balanced(night).sources).toEqual({ wind: 250, water: 0, gas: 0 });
    // without wind, water and gas cannot carry everything at once
    expect(outcome(balanced(grid({ wind: 0 }, { cars: true, heat: true })))).toMatchObject({
      generation: 900,
      load: 1000,
      verdict: "low",
    });
  });
});
