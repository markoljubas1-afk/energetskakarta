import { describe, expect, it } from "vitest";

import { parsePatterns, type AirPatterns } from "../data/airPatterns";
import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { createI18n } from "../i18n";
import { winterGrid, winterGridTable } from "./winterGrid";

const zagreb = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
const hr = createI18n("hr");
const as = (id: string, name: string, country: string, winters: AirPatterns["winters"]): AirPatterns => ({
  ...zagreb,
  city: { ...zagreb.city, id, name, country },
  winters,
});
const wien = as("wien", "Beč", "AT", [
  { season: "2022/23", days: 90, median: 14.2, p90: 30, daysOver: 9 },
  // 2023/24 was not measured at all
  { season: "2024/25", days: 12, daysOver: 1 },
]);

describe("winterGrid", () => {
  const grid = winterGrid([wien, zagreb], hr);

  it("has a column for every winter from the first measured to the last, gaps included", () => {
    expect(grid.seasons[0]).toBe(zagreb.winters[0]?.season);
    expect(grid.seasons.at(-1)).toBe(zagreb.winters.at(-1)?.season);
    // one winter after another, none skipped
    grid.seasons.forEach((season, index) => {
      expect(season).toBe(`${String(2012 + index)}/${String(13 + index)}`);
    });
  });

  it("lists the cities by country, Croatia first, with no figure for a country", () => {
    expect(grid.groups.map((group) => [group.name, group.rows.map((row) => row.name)])).toEqual([
      ["Hrvatska", ["Zagreb"]],
      ["Austrija", ["Beč"]],
    ]);
    expect(Object.keys(grid.groups[0] ?? {}).sort()).toEqual(["country", "name", "rows"]);
  });

  it("gives each cell the pipeline's own median, marks a partial winter and leaves an unmeasured one empty", () => {
    const row = (id: string) => grid.groups.flatMap((group) => group.rows).find((each) => each.id === id);
    const cell = (id: string, season: string) => row(id)?.cells[grid.seasons.indexOf(season)];
    const whole = zagreb.winters.find((winter) => winter.season === "2013/14");
    expect(cell("zagreb", "2013/14")).toEqual({
      median: whole && "median" in whole ? whole.median : NaN,
      days: 90,
      partial: false,
    });
    // 60 of 90 days: a figure, but not one to compare
    expect(cell("zagreb", "2012/13")).toMatchObject({ partial: true, days: 60 });
    expect(cell("wien", "2022/23")).toEqual({ median: 14.2, days: 90, partial: false });
    expect(cell("wien", "2023/24")).toBeNull();
    // too few days for a median at all
    expect(cell("wien", "2024/25")).toEqual({ median: null, days: 12, partial: true });
    expect(cell("wien", "2015/16")).toBeNull();
  });

  it("is nothing without cities", () => {
    expect(winterGrid([], hr)).toEqual({ seasons: [], groups: [] });
  });

  it("gives the numbers as one row per city and winter, saying which winters are partial", () => {
    const table = winterGridTable(grid, hr);
    expect(table.header).toEqual([
      "Zemlja",
      "Grad",
      "Zima",
      "Medijan PM2.5 (µg/m³)",
      "Dana s mjerenjem",
      "Nepotpuna zima",
    ]);
    expect(table.rows).toContainEqual(["Austrija", "Beč", "2022/23", 14.2, 90, "ne"]);
    expect(table.rows).toContainEqual(["Austrija", "Beč", "2024/25", null, 12, "da"]);
    // an unmeasured winter is no row, rather than a row of blanks
    expect(table.rows.some((row) => row[1] === "Beč" && row[2] === "2023/24")).toBe(false);
  });
});
