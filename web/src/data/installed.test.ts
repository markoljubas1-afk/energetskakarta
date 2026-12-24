import { describe, expect, it } from "vitest";

import { installedCountry, startedYears } from "./installed";
import { INSTALLED } from "./installed.fixture";

describe("years that have not begun", () => {
  const latest = (now: string, code: string): number | undefined =>
    installedCountry(startedYears(INSTALLED, new Date(now)), code)?.latest.year;

  it("wait for 1 January, Zagreb time", () => {
    expect(latest("2026-12-24T12:00:00Z", "SI")).toBe(2026);
    expect(latest("2026-12-31T22:59:00Z", "SI")).toBe(2026);
    expect(latest("2026-12-31T23:00:00Z", "SI")).toBe(2027);
    // a country without the new year keeps its last one
    expect(latest("2027-01-01T12:00:00Z", "HR")).toBe(2026);
  });

  it("are not the year the others are compared with", () => {
    const ahead = { ...INSTALLED, year: 2027 };
    expect(startedYears(ahead, new Date("2026-12-24T12:00:00Z")).year).toBe(2026);
    expect(startedYears(ahead, new Date("2027-01-01T12:00:00Z")).year).toBe(2027);
  });

  it("leave out a country that has no other", () => {
    const years = INSTALLED.countries.SI?.slice(1) ?? [];
    const doc = { ...INSTALLED, countries: { ...INSTALLED.countries, SI: years } };
    expect(installedCountry(startedYears(doc, new Date("2026-12-24T12:00:00Z")), "SI")).toBeNull();
  });
});
