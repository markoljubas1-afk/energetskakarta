import { describe, expect, it } from "vitest";

import { geothermalTrend, type GeothermalStats } from "../data/geothermalStats";
import { SAMPLE_GEOTHERMAL } from "../data/geothermal.fixture";
import { SAMPLE_GEOTHERMAL_STATS } from "../data/geothermalStats.fixture";
import { SCOPE_COUNTRIES } from "../domain";
import { createI18n } from "../i18n";
import { presentable } from "../panels/DayCardDialog";
import { geothermalPages } from "../seo/geothermal";
import { bareSite } from "../seo/site.fixture";
import {
  askedGeothermalPicture,
  geothermalCardSummary,
  geothermalCardText,
  geothermalCountries,
} from "./geothermalCard";

/** the words with ordinary spaces: a percentage has a non-breaking one */
const plain = (text: string): string => text.replace(/\u00a0/g, " ");

const hr = createI18n("hr");
const en = createI18n("en");

type Entry = [year: number, gwh: number, heatTj: number, flag?: string];
const series = (entries: Entry[]): GeothermalStats["countries"][string] =>
  entries.map(([year, gwh, heatTj, flag = null]) => ({
    year,
    gwh,
    mw: 1,
    heatTj,
    generationFlag: null,
    capacityFlag: null,
    heatFlag: flag,
  }));

const HR: Entry[] = [
  [2021, 0, 360],
  [2022, 93.7, 288],
  [2023, 20.6, 216],
  [2024, 0, 180],
];
const DOC: GeothermalStats = {
  ...SAMPLE_GEOTHERMAL_STATS,
  countries: {
    HR: series(HR),
    // heat only
    SI: series([
      [2022, 0, 540],
      [2023, 0, 540],
      [2024, 0, 540],
    ]),
    // too little electricity beside the heat for its columns to show
    HU: series([
      [2022, 18, 2880],
      [2023, 16, 3600],
      [2024, 12, 3744],
    ]),
    // nothing at all
    BA: series([
      [2022, 0, 0],
      [2023, 0, 0],
      [2024, 0, 0],
    ]),
    // too short a series
    RS: series([
      [2023, 0, 61],
      [2024, 0, 66],
    ]),
  },
};

describe("the picture of geothermal energy through the years", () => {
  it("is asked for by its own address only", () => {
    expect(askedGeothermalPicture("?pic=geothermal")).toBe("geothermal");
    expect(askedGeothermalPicture("?pic=gas")).toBeNull();
    expect(askedGeothermalPicture("")).toBeNull();
  });

  it("offers the countries with a series, Croatia first", () => {
    expect(geothermalCountries(DOC, SCOPE_COUNTRIES)).toEqual(["HR", "SI", "HU"]);
  });

  it("draws Croatia's electricity and heat on one axis and says every figure in words", () => {
    const text = geothermalCardText(DOC, "HR", hr);
    if (!text) throw new Error("no picture");
    expect(text.subtitle).toBe("Hrvatska · 2021.–2024.");
    expect(text.axis).toEqual(["100 GWh", "50", "0"]);
    expect(text.panels.map((panel) => ({ ...panel, finding: plain(panel.finding) }))).toEqual([
      {
        label: "Geotermalna struja",
        value: "0 GWh",
        finding: "najviše 93,7 GWh (2022.)",
        values: [0, 93.7, 20.6, 0],
      },
      {
        label: "Izravno korištena toplina",
        value: "50 GWh",
        finding: "−50 % od 2021.",
        values: [100, 80, 60, 50],
      },
    ]);
    const summary = geothermalCardSummary(text, hr);
    expect(summary).toContain("GWh: 2021: 0; 2022: 93,7; 2023: 20,6; 2024: 0");
    expect(summary).toContain("Izvor: Eurostat (nrg_bal_peh, nrg_bal_c) · gridatlas.eu");
    expect(presentable(summary)).toBe(true);
  });

  it("speaks English", () => {
    const text = geothermalCardText(DOC, "HR", en);
    expect(text?.subtitle).toBe("Croatia · 2021–2024");
    expect(text?.panels.map((panel) => panel.finding)).toEqual(["peak 93.7 GWh (2022)", "−50% since 2021"]);
  });

  it("gives heat the whole picture where there is no electricity, or too little to see", () => {
    const slovenia = geothermalCardText(DOC, "SI", hr);
    expect(slovenia?.panels.map((panel) => [panel.value, plain(panel.finding)])).toEqual([
      ["150 GWh", "0 % od 2022."],
    ]);
    const hungary = geothermalCardText(DOC, "HU", hr);
    expect(hungary?.panels.map((panel) => plain(panel.finding))).toEqual([
      "+30 % od 2022. · struja: 12 GWh, najviše 18 GWh (2022.)",
    ]);
  });

  it("has no picture for a short or an empty series, or a country that is not there", () => {
    for (const country of ["RS", "BA", "IT"]) expect(geothermalCardText(DOC, country, hr)).toBeNull();
  });

  it("ends in the country's own last year, and says when a figure is provisional", () => {
    const late = {
      ...DOC,
      countries: { HR: series([...HR.slice(0, 2), [2023, 20.6, 216, "p"]]) },
      behind: ["HR"],
    };
    const text = geothermalCardText(late as GeothermalStats, "HR", hr);
    expect(text?.subtitle).toBe("Hrvatska · 2021.–2023.");
    expect(text?.footer).toContain("privremen ili procijenjen");
  });

  it("says what the page says", () => {
    const page = geothermalPages(bareSite({ geothermal: SAMPLE_GEOTHERMAL, geothermalStats: DOC })).find(
      (each) => each.lang === "hr",
    );
    const html = page?.sections
      .find((each) => each.heading === "Hrvatska kroz godine")
      ?.html.replace(/\u00a0/g, " ");
    expect(geothermalTrend(DOC, "HR")?.heatChange).toBe(-0.5);
    expect(html).toContain("(−50 %)");
    expect(html).toContain("2022.: 93,7 GWh");
    expect(html).toContain('href="/?pic=geothermal"');
  });
});
