import { describe, expect, it } from "vitest";

import { checkYearFile, type YearFile } from "../data/energy";
import { greenYear, greenYearFigure, type GreenYear } from "./greenDays";

const plain = (html: string): string => html.replace(/[\u00a0\u202f]/g, " ");
const DAYS = Array.from({ length: 365 }, (_, i) =>
  new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
);

/** 100 MWh every day, 40 of them hydro; `change` sets a day's hydro, gas and coverage. */
function file(change: Record<string, { hydro?: number; gas?: number; coverage?: number }> = {}): YearFile {
  const pick = (key: "hydro" | "gas" | "coverage", usual: number): number[] =>
    DAYS.map((day) => change[day]?.[key] ?? usual);
  return {
    version: 1,
    year: 2025,
    unit: "MWh",
    days: DAYS,
    countries: {
      HR: {
        generation: { hydro: pick("hydro", 40), gas: pick("gas", 60) },
        consumption: {},
        load: DAYS.map(() => null),
        coverage: { generation: pick("coverage", 1), load: DAYS.map(() => 0) },
      },
    },
  };
}
const year = (change?: Parameters<typeof file>[0]): GreenYear => {
  const found = greenYear(file(change), "HR");
  if (!found) throw new Error("no year");
  return found;
};

describe("the year in colour", () => {
  it("counts the days with more than half from renewables, and finds the largest and smallest share", () => {
    const found = year({
      "2025-05-10": { hydro: 90, gas: 10 },
      "2025-05-11": { hydro: 50, gas: 50 }, // half is not more than half
      "2025-08-03": { hydro: 10, gas: 90 },
    });
    expect(found).toMatchObject({
      year: "2025",
      whole: 365,
      overHalf: 1,
      most: { date: "2025-05-10", share: 0.9 },
      least: { date: "2025-08-03", share: 0.1 },
    });
  });

  it("leaves out a day in part and a withheld one, but not a real standstill", () => {
    const found = year({
      "2025-03-01": { coverage: 0.5 },
      // a day the pipeline withheld, as Serbia's 3 August 2026: nothing in it counts
      "2025-08-03": { hydro: 0, gas: 0, coverage: 0 },
      // the gas plant stands still: 40 of 100
      "2025-09-14": { gas: 0 },
    });
    const share = (date: string): number | null | undefined =>
      found.days.find((day) => day.date === date)?.share;
    expect(share("2025-03-01")).toBeNull();
    expect(share("2025-08-03")).toBeNull();
    expect(share("2025-09-14")).toBe(1);
    expect(found.whole).toBe(363);
    expect(found.most.date).toBe("2025-09-14");
  });

  it("is not drawn for a country with too few whole days or none", () => {
    const partial = Object.fromEntries(DAYS.slice(0, 40).map((day) => [day, { coverage: 0.2 }]));
    expect(greenYear(file(partial), "HR")).toBeNull();
    expect(greenYear(file(), "SI")).toBeNull();
  });

  it("says the finding in both languages, and the first day when several show the same share", () => {
    const found = year({ "2025-04-16": { gas: 0 }, "2025-04-17": { gas: 0 } });
    const hr = plain(greenYearFigure(found, "hr", "u Hrvatskoj", []));
    expect(hr).toContain(
      "<h2>Obnovljivi izvori dali su 2025. više od pola struje proizvedene u Hrvatskoj u 2 od 365 dana</h2>",
    );
    expect(hr).toContain("Najveći dnevni udio bio je 100 % (prvi put 16. travnja 2025.)");
    expect(hr.match(/<svg/g)).toHaveLength(12);
    expect(hr).not.toContain("style=");
    // April's row: 15 days of 40 %, two of 100 %, 13 of 40 %
    expect(hr).toContain('<path class="g1" d="M0 0h15v10H0zM17 0h13v10H17z"/>');
    expect(hr).toContain('<path class="g4" d="M15 0h2v10H15z"/>');
    const none = plain(greenYearFigure(year(), "en", "in Croatia", []));
    expect(none).toContain(
      "<h2>On no day in 2025 did renewables make more than half of the electricity generated in Croatia</h2>",
    );
  });

  it("refuses a file whose columns do not match its days", () => {
    const bad = file();
    bad.countries.HR?.load.pop();
    expect(() => checkYearFile(bad)).toThrow(/columns do not match/);
  });
});
