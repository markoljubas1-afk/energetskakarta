import { describe, expect, it } from "vitest";

import { countryMonths, latestComplete, parseExchange, yearEarlier } from "./exchange";
import { SAMPLE_EXCHANGE } from "./exchange.fixture";

describe("the monthly exchange", () => {
  it("adds a country's borders up by month, seen from the country", () => {
    const months = countryMonths(SAMPLE_EXCHANGE, "HR");
    const november = months.find((each) => each.month === "2025-11");
    expect(november).toMatchObject({ imported: 500, exported: 150, complete: true });
    expect(november?.neighbours).toEqual([
      { neighbour: "HU", imported: 200, exported: 50 },
      { neighbour: "SI", imported: 300, exported: 100 },
    ]);
    // the month in progress is not whole; the newest whole one is November, against November a year earlier
    const now = latestComplete(months);
    expect(now?.month).toBe("2025-11");
    expect(now && yearEarlier(months, now)?.month).toBe("2024-11");
  });

  it("counts a border only from the month it first answered", () => {
    const slovenia = countryMonths(SAMPLE_EXCHANGE, "SI");
    expect(
      slovenia.find((each) => each.month === "2024-06")?.neighbours.map((each) => each.neighbour),
    ).toEqual(["HR"]);
    expect(slovenia.find((each) => each.month === "2025-06")).toMatchObject({ imported: 140, exported: 330 });
  });

  it("refuses a border without one value per month", () => {
    const broken = structuredClone(SAMPLE_EXCHANGE);
    broken.borders[0]?.forward.gwh.pop();
    expect(() => parseExchange(broken)).toThrow(/one value per month/);
  });
});
