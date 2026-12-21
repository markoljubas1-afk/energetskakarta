import { describe, expect, it } from "vitest";

import type { PeriodRow } from "../seo/energyPages";
import { cardMonths, monthCard } from "./monthCard";

/** A complete month: `scale` multiplies every figure, so two years differ in a known way. */
function row(period: string, scale = 1, overrides: Partial<PeriodRow> = {}): PeriodRow {
  const byTech = { hydro: 500 * scale, pumped_storage: 40 * scale, solar: 60 * scale, gas: 300 * scale };
  return {
    period,
    total: 900 * scale,
    renewable: 560 * scale,
    share: 560 / 900,
    load: 1500 * scale,
    coverage: 1,
    loadCoverage: 1,
    complete: true,
    byTech,
    ...overrides,
  };
}
const months = (year: number, last: number, scale = 1): [string, PeriodRow][] =>
  Array.from({ length: last }, (_, i) => {
    const period = `${String(year)}-${String(i + 1).padStart(2, "0")}`;
    return [period, row(period, scale)];
  });
const rows = new Map([...months(2025, 12), ...months(2026, 11, 2)]);

describe("cardMonths", () => {
  it("lists the months that have a report and figures for a card, newest first", () => {
    const list = cardMonths(rows, null);
    expect(list[0]).toBe("2026-11");
    expect(list.at(-1)).toBe("2025-01");
    expect(list).toHaveLength(23);
  });

  it("leaves out a month reported in part, and every month before the reports begin", () => {
    const partial = new Map(rows);
    partial.set("2026-11", row("2026-11", 2, { complete: false }));
    expect(cardMonths(partial, null)[0]).toBe("2026-10");
    expect(cardMonths(new Map(months(2023, 12)), null)).toEqual([]);
    expect(cardMonths(new Map(), null)).toEqual([]);
  });
});

describe("monthCard", () => {
  it("points at the picture the report page carries, with its own words and file name", () => {
    const card = monthCard(rows, null, "2026-11", "hr");
    expect(card).toMatchObject({
      month: "2026-11",
      heading: "Hrvatska energetika u brojkama",
      image: "/izvjestaji/2026-11/kartica.png",
      report: "/izvjestaji/2026-11/",
      fileName: "gridatlas-kartica-2026-11.png",
    });
    expect(card?.period).toBe("siječanj–studeni 2026. prema istom razdoblju 2025.");
    // the same sentences the report writes under its card
    expect(card?.lines.length).toBeGreaterThan(2);
    expect(card?.lines.join(" ")).not.toMatch(/NaN|undefined|null/);
    expect(monthCard(rows, null, "2026-11", "en")?.image).toBe("/en/reports/2026-11/card.png");
  });

  it("is the year's card in December, and nothing for a month without one", () => {
    const whole = new Map([...months(2025, 12), ...months(2026, 12, 2)]);
    expect(monthCard(whole, null, "2026-12", "hr")).toMatchObject({
      heading: "Hrvatska energetika u 2026.",
      fileName: "gridatlas-kartica-2026.png",
    });
    expect(monthCard(rows, null, "2026-12", "hr")).toBeNull();
    expect(monthCard(rows, null, "2023-05", "hr")).toBeNull();
  });
});
