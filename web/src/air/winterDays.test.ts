import { describe, expect, it } from "vitest";

import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { parsePatterns, type AirPatterns, type WinterDays } from "../data/airPatterns";
import { createI18n } from "../i18n";
import {
  bandLabels,
  DAY_EDGES,
  dayBand,
  dayReading,
  stripePaths,
  winterDaysTable,
  winterHeadline,
  worstWinterDay,
} from "./winterDays";

const hr = createI18n("hr");
const en = createI18n("en");
const zagreb = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
const winter = (pm25: (number | null)[]): WinterDays => ({
  season: "2016/17",
  firstDay: "2016-12-01",
  pm25,
  temperatureMean: pm25.map(() => null),
  windMean: pm25.map(() => 1.5),
});

describe("the bands of a day", () => {
  it("keeps a day at exactly the limit under it, as the pipeline counts", () => {
    expect(DAY_EDGES.pm25).toContain(zagreb.basis.dailyLimit);
    expect(dayBand("pm25", 25)).toBe(2);
    expect(dayBand("pm25", 25.1)).toBe(3);
    expect(dayBand("pm25", 0)).toBe(0);
    expect(dayBand("pm25", 400)).toBe(5);
    expect(dayBand("temperatureMean", -12)).toBe(0);
  });

  it("names every band once", () => {
    expect(bandLabels("pm25", hr)).toEqual(["≤ 10", "10–15", "15–25", "25–50", "50–75", "> 75"]);
    expect(bandLabels("temperatureMean", hr)).toHaveLength(5);
    expect(bandLabels("windMean", en)).toHaveLength(5);
  });
});

describe("the stripes", () => {
  it("joins neighbouring days of a band and leaves a missing day empty", () => {
    const paths = stripePaths([5, 7, null, 7, 30, 30], "pm25");
    expect(paths[0]).toBe("M0 0h2v10H0zM3 0h1v10H3z");
    expect(paths[3]).toBe("M4 0h2v10H4z");
    expect(paths.filter((path) => path === "")).toHaveLength(4);
  });

  it("draws nothing for a winter without figures", () => {
    expect(stripePaths([], "pm25").join("")).toBe("");
    expect(stripePaths([null, null], "windMean").join("")).toBe("");
  });

  it("finds the worst day, the earlier on a tie, and none without a measurement", () => {
    expect(worstWinterDay([winter([1, 9]), winter([9, 3])])).toEqual({ winter: 0, day: 1 });
    expect(worstWinterDay([winter([null])])).toBeNull();
  });

  it("reads a day out, and never a missing figure as zero", () => {
    expect(dayReading(winter([147]), 0, hr)).toBe("147 µg/m³ PM2.5, vjetar 1,5 m/s");
    expect(dayReading(winter([null]), 0, en)).toBe("no PM2.5 measurement, wind 1.5 m/s");
  });
});

describe("the opening sentence", () => {
  const having = (winters: { season: string; days: number; daysOver: number }[]): AirPatterns => ({
    ...zagreb,
    winters: winters.map((each) => ({ ...each, median: 20, p90: 40 })),
  });

  it("sets the worst whole winter beside the last whole one", () => {
    expect(winterHeadline(zagreb, hr)).toBe(
      "Zagreb: 66 dana iznad 25 µg/m³ u zimi 2016/17, 35 u zimi 2024/25",
    );
    expect(winterHeadline(zagreb, en)).toBe(
      "Zagreb: 66 days above 25 µg/m³ in the winter of 2016/17, 35 in 2024/25",
    );
  });

  it("stands alone when the last winter is the worst or level with it", () => {
    const level = having([
      { season: "2022/23", days: 90, daysOver: 67 },
      { season: "2024/25", days: 90, daysOver: 67 },
    ]);
    expect(winterHeadline(level, hr)).toBe("Zagreb: 67 od 90 dana zime 2024/25 iznad 25 µg/m³");
  });

  it("never compares a partial winter, and says nothing without a whole one", () => {
    const partial = { season: "2025/26", days: 31, daysOver: 80 };
    expect(winterHeadline(having([{ season: "2024/25", days: 90, daysOver: 1 }, partial]), hr)).toBe(
      "Zagreb: 1 od 90 dana zime 2024/25 iznad 25 µg/m³",
    );
    expect(winterHeadline(having([partial]), hr)).toBeNull();
  });
});

describe("the days in the file and in the CSV", () => {
  it("are optional, and a row whose columns differ in length is refused", () => {
    expect(zagreb.winterDays).toBeUndefined();
    const row = winter([1, 2]);
    expect(parsePatterns({ ...AIR_PATTERNS_RAW, winterDays: [row] }, "zagreb").winterDays).toHaveLength(1);
    expect(() =>
      parsePatterns({ ...AIR_PATTERNS_RAW, winterDays: [{ ...row, windMean: [1] }] }, "zagreb"),
    ).toThrow(/days of 2016\/17 differ in length/);
  });

  it("are a row each, a missing figure an empty cell", () => {
    const table = winterDaysTable({ ...zagreb, winterDays: [winter([3, null])] }, hr);
    expect(table.rows).toEqual([
      ["Zagreb", "2016/17", "2016-12-01", 3, null, 1.5],
      ["Zagreb", "2016/17", "2016-12-02", null, null, 1.5],
    ]);
  });
});
