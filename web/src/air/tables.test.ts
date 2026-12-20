import { describe, expect, it } from "vitest";

import { parsePatterns } from "../data/airPatterns";
import { AIR_PATTERNS_RAW, AIR_RECENT_RAW as RECENT } from "../data/airPatterns.fixture";
import { createI18n } from "../i18n";
import { dayLabels } from "./sections";
import {
  recentTable,
  episodeTable,
  monthsTable,
  regimesTable,
  seasons,
  weekTable,
  windTable,
  wintersTable,
} from "./tables";

const hr = createI18n("hr");
const zagreb = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
/** a second city: Zagreb's file under another name, one winter more and the first one missing */
const other = parsePatterns(
  {
    ...AIR_PATTERNS_RAW,
    city: { ...AIR_PATTERNS_RAW.city, id: "slavonski-brod", name: "Slavonski Brod" },
    winters: [...AIR_PATTERNS_RAW.winters.slice(1), { season: "2026/27", days: 12, daysOver: 9 }],
  },
  "slavonski-brod",
);

describe("the last twelve months", () => {
  it("labels every day with its year, so a chart never leaves the winter to guess", () => {
    expect(dayLabels(hr, "2024-12-30", 4)).toEqual([
      "30. pro 2024.",
      "31. pro 2024.",
      "1. sij 2025.",
      "2. sij 2025.",
    ]);
    expect(dayLabels(createI18n("en"), "2024-12-31", 2)).toEqual(["31 Dec 2024", "1 Jan 2025"]);
  });

  it("names the particle column for what it is, a row a day, gaps kept", () => {
    const withRecent = { ...JSON.parse(JSON.stringify(AIR_PATTERNS_RAW)), recent: RECENT } as unknown;
    const recent = parsePatterns(withRecent, "zagreb").recent;
    if (!recent) throw new Error("the copy has the last twelve months");
    const table = recentTable(recent, hr);
    expect(table.header[1]).toBe("PM10 (µg/m³)");
    expect(table.rows).toEqual([
      ["2025-12-19", 30.5, 1.5, 400, 20, 1.2],
      ["2025-12-20", null, 2.5, 600, 30, 2.2],
      ["2025-12-21", 75.2, null, null, null, null],
    ]);
  });
});

describe("the air page's tables (Z3b)", () => {
  it("lists every weather cell of every city with its days, median and 90th percentile", () => {
    const table = regimesTable([zagreb, other], hr);
    expect(table.header).toEqual([
      "Grad",
      "Srednja dnevna temperatura",
      "Najviši dnevni granični sloj",
      "Dana",
      "Medijan PM2.5 (µg/m³)",
      "90. percentil PM2.5 (µg/m³)",
    ]);
    expect(table.rows).toHaveLength(18);
    expect(table.rows[0]).toEqual(["Zagreb", "< 0 °C", "< 400 m", 81, 53.9, 100.3]);
    expect(table.rows[9]?.[0]).toBe("Slavonski Brod");
    expect(windTable([zagreb], hr).rows[0]?.slice(0, 2)).toEqual(["Zagreb", "< 2 m/s"]);
  });

  it("puts the cities' months side by side", () => {
    const table = monthsTable([zagreb, other], hr);
    expect(table.header).toEqual([
      "Mjesec",
      "Zagreb: Dana",
      "Zagreb: Medijan PM2.5 (µg/m³)",
      "Slavonski Brod: Dana",
      "Slavonski Brod: Medijan PM2.5 (µg/m³)",
    ]);
    expect(table.rows).toHaveLength(12);
    expect(table.rows[0]?.[0]).toBe("siječanj");
  });

  it("lines the winters up by season, empty where a city has none or too few days", () => {
    expect(seasons([zagreb, other]).at(0)).toBe("2012/13");
    expect(seasons([zagreb, other]).at(-1)).toBe("2026/27");
    const table = wintersTable([zagreb, other], hr);
    expect(table.header[1]).toBe("Dana u zimi");
    expect(table.header[2]).toBe("Zagreb: Dana");
    expect(table.header[5]).toBe("Zagreb: Dana > 25");
    // 60 measured days of a 90-day winter: a partial one, readable as such from the two columns
    expect(table.rows[0]).toEqual(["2012/13", 90, 60, 36.9, 69.5, 45, null, null, null, null]);
    // a winter with too few days: its days and days over the limit, no median or percentile
    expect(table.rows.at(-1)?.slice(6)).toEqual([12, null, null, 9]);
  });

  it("names each weekday series by its sampling point", () => {
    const rows = weekTable([zagreb], hr).rows;
    expect(rows[0]?.slice(0, 2)).toEqual(["Zagreb", "PM2.5 HR/HR_DOC_TYPE_D_SPO_676"]);
  });

  it("gives the worst week a day per row, by date", () => {
    if (!zagreb.episode) throw new Error("the fixture has an episode");
    const table = episodeTable(zagreb.episode, hr);
    expect(table.rows[0]?.[0]).toBe("2015-12-27");
    expect(table.rows).toHaveLength(zagreb.episode.pm25.length);
    expect(table.header).toHaveLength(6);
  });
});
