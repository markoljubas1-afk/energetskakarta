import { describe, expect, it } from "vitest";
import type { PriceMonths } from "../data/priceMonths";
import type { PeriodRow } from "./energyPages";
import { yearToDate } from "./yearToDate";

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

const rows = (...entries: [string, PeriodRow][][]): Map<string, PeriodRow> => new Map(entries.flat());

function priceDoc(months: Record<string, { hours: number; reported: number; average: number }>): PriceMonths {
  return {
    version: 1,
    generatedAt: "2026-12-20T00:00:00Z",
    source: "ENTSO-E",
    timezone: "Europe/Zagreb",
    zones: {
      HR: {
        zone: "10YHR-HEP------M",
        months: Object.fromEntries(
          Object.entries(months).map(([month, m]) => [
            month,
            { ...m, freeHours: 0, freeDays: 0, min: 0, minAt: `${month}-01T00:00` },
          ]),
        ),
      },
    },
  };
}

describe("yearToDate", () => {
  it("January is the month alone, against January a year earlier", () => {
    const ytd = yearToDate(rows(months(2025, 12), months(2026, 1, 2)), null, "2026-01");
    expect(ytd.month).toBe("2026-01");
    expect(ytd.generation).toEqual({ now: 1800, before: 900 });
  });

  it("sums January to the month, for this year and the same months of the last", () => {
    const ytd = yearToDate(rows(months(2025, 12), months(2026, 11, 2)), null, "2026-11");
    expect(ytd.generation).toEqual({ now: 11 * 1800, before: 11 * 900 });
    expect(ytd.load).toEqual({ now: 11 * 3000, before: 11 * 1500 });
    expect(ytd.solar).toEqual({ now: 11 * 120, before: 11 * 60 });
    // hydro alone: pumped storage is a store, not a source
    expect(ytd.hydro).toEqual({ now: 11 * 1000, before: 11 * 500 });
  });

  it("works the renewable share out of the sums, not as a mean of the monthly shares", () => {
    const small = row("2026-01", 1, { total: 100, renewable: 100, share: 1 });
    const large = row("2026-02", 1, { total: 900, renewable: 0, share: 0 });
    const ytd = yearToDate(
      new Map([
        ["2026-01", small],
        ["2026-02", large],
      ]),
      null,
      "2026-02",
    );
    expect(ytd.share?.now).toBeCloseTo(0.1);
    expect(ytd.share?.before).toBeNull();
  });

  it("leaves the change out when a month of last year is incomplete, and the figure out when this year's is", () => {
    const lastYear = rows(months(2025, 12), months(2026, 3, 2));
    lastYear.set("2025-02", row("2025-02", 1, { complete: false }));
    expect(yearToDate(lastYear, null, "2026-03").generation).toEqual({ now: 3 * 1800, before: null });

    const thisYear = rows(months(2025, 12), months(2026, 3, 2));
    thisYear.delete("2026-02");
    expect(yearToDate(thisYear, null, "2026-03").generation).toBeNull();
  });

  it("leaves out a source a month does not list, rather than counting it as zero (review of #186)", () => {
    const data = rows(months(2025, 2), months(2026, 2));
    data.set("2026-02", row("2026-02", 1, { byTech: { hydro: 500, gas: 400 } }));
    expect(yearToDate(data, null, "2026-02").solar).toBeNull();
    // last year's January without solar or hydro: this year's figure stands, the change goes
    data.set("2026-02", row("2026-02"));
    data.set("2025-01", row("2025-01", 1, { byTech: { gas: 400 } }));
    expect(yearToDate(data, null, "2026-02").solar).toEqual({ now: 120, before: null });
    expect(yearToDate(data, null, "2026-02").hydro).toEqual({ now: 1000, before: null });
  });

  it("counts consumption only when every month reported it in full", () => {
    const data = rows(months(2025, 12), months(2026, 2, 2));
    data.set("2026-02", row("2026-02", 2, { loadCoverage: 0.5 }));
    expect(yearToDate(data, null, "2026-02").load).toBeNull();
  });

  it("averages the price over the hours that have one, and counts the hours that do not", () => {
    const prices = priceDoc({
      "2025-10": { hours: 745, reported: 745, average: 100 },
      "2025-11": { hours: 720, reported: 720, average: 100 },
      "2026-10": { hours: 745, reported: 745, average: 200 },
      "2026-11": { hours: 720, reported: 696, average: 300 },
    });
    const data = rows(months(2025, 12), months(2026, 11, 2));
    // only October and November have prices: the earlier months are missing, so nothing is said
    expect(yearToDate(data, prices, "2026-11").price).toBeNull();

    const january = priceDoc({
      "2025-01": { hours: 744, reported: 744, average: 100 },
      "2026-01": { hours: 744, reported: 738, average: 200 },
    });
    const ytd = yearToDate(rows(months(2025, 1), months(2026, 1)), january, "2026-01");
    expect(ytd.price).toEqual({ now: 200, before: 100, missingHours: 6, missingHoursBefore: 0 });
  });

  it("counts last year's hours without a price too", () => {
    const january = priceDoc({
      "2025-01": { hours: 744, reported: 741, average: 100 },
      "2026-01": { hours: 744, reported: 744, average: 200 },
    });
    const ytd = yearToDate(rows(months(2025, 1), months(2026, 1)), january, "2026-01");
    expect(ytd.price?.missingHours).toBe(0);
    expect(ytd.price?.missingHoursBefore).toBe(3);
  });

  it("weights each month's price by its hours with a price", () => {
    const prices = priceDoc({
      "2026-01": { hours: 744, reported: 744, average: 100 },
      "2026-02": { hours: 672, reported: 668, average: 200 },
    });
    const ytd = yearToDate(rows(months(2026, 2)), prices, "2026-02");
    expect(ytd.price?.now).toBeCloseTo((744 * 100 + 668 * 200) / (744 + 668));
    expect(ytd.price?.missingHours).toBe(4);
    expect(ytd.price?.before).toBeNull();
  });

  it("says no price when 1 % of the period's hours or more have none", () => {
    const prices = priceDoc({ "2026-01": { hours: 744, reported: 736, average: 100 } });
    // 8 of 744 = 1.08 %
    expect(yearToDate(rows(months(2026, 1)), prices, "2026-01").price).toBeNull();
  });
});
