import { describe, expect, it } from "vitest";

import {
  compare,
  gasYearStart,
  monthEnds,
  SEASON_DAYS,
  seasons,
  shiftYear,
  storageCountries,
  type StorageDays,
} from "./storageDays";

/** Every day from `from` to `to`, inclusive. */
function span(from: string, to: string): string[] {
  const days: string[] = [];
  for (let date = new Date(`${from}T00:00:00Z`); date.toISOString().slice(0, 10) <= to;) {
    days.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return days;
}

const DAYS = span("2025-10-01", "2026-12-02");
const at = (day: string): number => DAYS.indexOf(day);

/** Invented figures: the fill is the day's number in the year (so each day is easy to check). */
function storage(change: (series: StorageDays["countries"][string]) => void = () => undefined): StorageDays {
  const hr = {
    full: DAYS.map((day) => Number(day.slice(8, 10)) + Number(day.slice(5, 7))),
    storedTwh: DAYS.map(() => 3),
    injectionGwh: DAYS.map(() => 0),
    withdrawalGwh: DAYS.map((day) => (day.startsWith("2026") ? 40 : 30)),
    estimated: DAYS.map((day) => day === "2026-12-02"),
  };
  change(hr);
  const empty = {
    full: DAYS.map(() => null),
    storedTwh: [],
    injectionGwh: [],
    withdrawalGwh: [],
    estimated: [],
  };
  return {
    version: 1,
    generatedAt: "2026-12-03T19:30:00+00:00",
    source: "GIE AGSI",
    sourceUrl: "https://agsi.gie.eu/",
    attribution: "GIE (Gas Infrastructure Europe), AGSI platform",
    license: "GIE-AGSI-attribution",
    start: "2025-10-01",
    days: DAYS,
    countries: { AT: hr, HR: hr, SI: empty },
  };
}

describe("storage days", () => {
  it("finds the same day a year earlier, the leap day included", () => {
    expect(shiftYear("2026-12-02", -1)).toBe("2025-12-02");
    expect(shiftYear("2028-02-29", -1)).toBe("2027-02-28");
    expect(gasYearStart("2026-12-02")).toBe("2026-10-01");
    expect(gasYearStart("2026-09-30")).toBe("2025-10-01");
  });

  it("lists the countries with figures, the home country first", () => {
    expect(storageCountries(storage(), "HR")).toEqual(["HR", "AT"]);
  });

  it("compares the latest day with the same day last year, and the week's draw with last year's", () => {
    expect(compare(storage(), "HR")).toEqual({
      day: "2026-12-02",
      full: 14,
      estimated: true,
      lastYearDay: "2025-12-02",
      lastYearFull: 14,
      difference: 0,
      netDraw: 40,
      lastYearNetDraw: 30,
    });
  });

  it("goes back to the latest day with a total, and says nothing of a day last year without one", () => {
    const found = compare(
      storage((hr) => {
        hr.full[at("2026-12-02")] = null;
        hr.full[at("2025-12-01")] = null;
      }),
      "HR",
    );
    expect(found).toMatchObject({ day: "2026-12-01", lastYearFull: null, difference: null });
  });

  it("needs five days of flows for a week's draw, and counts injection against withdrawal", () => {
    const thin = storage((hr) => {
      for (const day of span("2026-11-27", "2026-11-29")) hr.withdrawalGwh[at(day)] = null;
    });
    expect(compare(thin, "HR")?.netDraw).toBeNull();
    const filling = storage((hr) => {
      for (const day of span("2025-11-26", "2025-12-02")) {
        hr.withdrawalGwh[at(day)] = 0;
        hr.injectionGwh[at(day)] = 10;
      }
    });
    expect(compare(filling, "HR")?.lastYearNetDraw).toBe(-10);
  });

  it("lays the two seasons over each other by calendar day, empty after today", () => {
    const found = seasons(storage(), "HR");
    expect(SEASON_DAYS).toHaveLength(365);
    expect(SEASON_DAYS[0]).toBe("10-01");
    expect(SEASON_DAYS[364]).toBe("09-30");
    expect(found?.current).toBe("2026-10-01");
    expect(found?.previous).toBe("2025-10-01");
    expect(found?.previousFull[0]).toBe(11);
    expect(found?.currentFull[SEASON_DAYS.indexOf("12-02")]).toBe(14);
    expect(found?.currentFull[SEASON_DAYS.indexOf("12-03")]).toBeNull();
  });

  it("gives month-ends of both seasons, none yet for a month under way, a day earlier over a gap", () => {
    const found = seasons(
      storage((hr) => {
        hr.full[at("2025-11-30")] = null;
      }),
      "HR",
    );
    if (!found) throw new Error("no seasons");
    const rows = monthEnds(found, "2026-12-02");
    expect(rows[0]).toEqual({ month: "10", current: 41, previous: 41 });
    // 30 November 2025 had no total: the 29th stands in
    expect(rows[1]).toEqual({ month: "11", current: 41, previous: 40 });
    expect(rows[2]).toEqual({ month: "12", current: null, previous: 43 });
    expect(rows[4]).toEqual({ month: "02", current: null, previous: 30 });
  });

  it("has nothing to compare for a country without figures", () => {
    expect(compare(storage(), "SI")).toBeNull();
    expect(compare(storage(), "XX")).toBeNull();
  });
});
