import { describe, expect, it } from "vitest";

import type { Exchange } from "../data/exchange";
import type { Periods } from "../data/energy";
import { netImports } from "./netImport";

/** December 2024 to January 2026: thirteen months that are over and one under way. Invented figures. */
const MONTHS = Array.from({ length: 14 }, (_, i) => {
  const at = 2024 * 12 + 11 + i;
  return `${String(Math.floor(at / 12))}-${String((at % 12) + 1).padStart(2, "0")}`;
});
const running: number[] = MONTHS.map((_, i) => (i === MONTHS.length - 1 ? 0.3 : 1));
const side = (gwh: number, coverage = running) => ({ gwh: MONTHS.map(() => gwh), coverage });
const border = (a: string, b: string, forward: number, backward: number, coverage = running) => ({
  id: `${a}-${b}`,
  a,
  b,
  forward: side(forward, coverage),
  backward: side(backward, coverage),
});
const exchange = (borders: Exchange["borders"]): Exchange => ({
  version: 1,
  generatedAt: "2026-01-10T06:30:00+00:00",
  source: "ENTSO-E Transparency Platform",
  sourceUrl: "https://transparency.entsoe.eu/",
  license: "terms",
  unit: "GWh",
  months: MONTHS,
  borders,
});
/** monthly GWh of generation and consumption */
const country = (generation: number, load: number, made = running, used = running) => {
  const block = {
    periods: MONTHS,
    generation: { nuclear: MONTHS.map(() => generation * 1000) },
    consumption: {},
    load: MONTHS.map(() => load * 1000),
    coverage: { generation: made, load: used },
  };
  return { months: block, years: { ...block } };
};
const periods = (countries: Periods["countries"]): Periods => ({ version: 1, unit: "MWh", countries });
const hole = running.map((value, i) => (i === 5 ? 0.9 : value));

// Croatia: 100 in from Slovenia and 10 out, 60 in from Hungary: +150 of 500 (30 %)
const FLOWS = exchange([border("SI", "HR", 100, 10), border("HU", "HR", 60, 0)]);
const BASE = { HR: country(350, 500), SI: country(600, 510), HU: country(560, 500) };

describe("net import against consumption", () => {
  it("ranks the newest twelve whole months by share, a net exporter last and below zero", () => {
    const all = netImports(FLOWS, periods(BASE));
    // the month under way is not among them
    expect([all?.from, all?.to]).toEqual(["2025-01", "2025-12"]);
    expect(all?.ranked.map((each) => each.code)).toEqual(["HR", "HU", "SI"]);
    expect(all?.ranked[0]).toEqual({
      code: "HR",
      imported: 1920,
      exported: 120,
      consumption: 6000,
      share: 0.3,
    });
    expect(all?.ranked[2]?.share).toBeCloseTo(-90 / 510);
    // half of Slovenia's 600 GWh of nuclear a month
    expect(all?.krskoHalf).toBe(3600);
  });

  it("names every other country with the first reason that keeps it out", () => {
    const flows = exchange([
      ...FLOWS.borders,
      border("AT", "HU", 0, 0, hole),
      border("RS", "BA", 0, 0),
      border("ME", "AL", 0, 0),
    ]);
    const all = netImports(
      flows,
      periods({
        ...BASE,
        AT: country(100, 100),
        RS: country(100, 100, hole),
        BA: country(100, 100, running, hole),
        ME: country(136, 100),
      }),
    );
    const why = Object.fromEntries((all?.unranked ?? []).map((each) => [each.code, each.why]));
    // the hole on Austria's border is a hole on Hungary's too; Italy and Kosovo have no border here at all
    expect(why).toEqual({
      AT: "flows",
      HU: "flows",
      IT: "flows",
      XK: "flows",
      RS: "generation",
      AL: "generation",
      BA: "consumption",
      ME: "balance",
    });
    expect(all?.ranked.map((each) => each.code)).toEqual(["HR", "SI"]);
  });

  it("takes a sum within a tenth of consumption, and not one beyond it", () => {
    const with_ = (generation: number) =>
      netImports(
        exchange([...FLOWS.borders, border("RS", "BA", 0, 0)]),
        periods({ ...BASE, RS: country(generation, 1000) }),
      )?.ranked.some((each) => each.code === "RS");
    expect([899, 900, 1100, 1101].map(with_)).toEqual([false, true, true, false]);
  });

  it("goes back to the months in which Croatia is whole, and gives up without them or without company", () => {
    const late = running.map((value, i) => (i === 12 ? 0.5 : value));
    const all = netImports(FLOWS, periods({ ...BASE, HR: country(350, 500, late) }));
    expect([all?.from, all?.to]).toEqual(["2024-12", "2025-11"]);
    expect(netImports(FLOWS, periods({ ...BASE, HR: country(350, 500, hole) }))).toBeNull();
    expect(netImports(FLOWS, periods({ HR: BASE.HR }))).toBeNull();
    expect(netImports({ ...FLOWS, borders: [] }, periods(BASE))).toBeNull();
  });

  it("has no half of Krško when a month of it is not known", () => {
    const flows = exchange([border("HU", "HR", 150, 0), border("SI", "IT", 0, 0)]);
    const all = netImports(flows, periods({ ...BASE, HU: country(650, 500), SI: country(600, 600, hole) }));
    expect(all?.ranked.map((each) => each.code)).toEqual(["HR", "HU"]);
    expect(all?.krskoHalf).toBeNull();
  });
});
