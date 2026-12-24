import { describe, expect, it } from "vitest";

import type { Installed } from "../data/installed";
import { INSTALLED } from "../data/installed.fixture";
import { SAMPLE_PROJECTIONS } from "../data/projections.fixture";
import { installedComparison, installedSection, sourceGaps } from "./installed";

/** ENTSO-E's A68 for the start of 2025 as published on 2026-11-27, for the countries the fixture lacks */
const DOC: Installed = {
  ...INSTALLED,
  countries: {
    ...INSTALLED.countries,
    IT: [{ year: 2025, total: 106_000, mw: { solar: 8_922, wind: 12_263, hydro: 22_900 } }],
    AT: [{ year: 2025, total: 31_000, mw: { solar: 8_254, wind: 4_035, hydro: 15_000 } }],
    ME: [{ year: 2025, total: 1_000, mw: { wind: 118, hydro: 670 } }],
  },
};
const plain = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("ENTSO-E against Eurostat", () => {
  it("names Italy's solar, a third of Eurostat's, and leaves its wind, within a quarter", () => {
    expect(sourceGaps(DOC, SAMPLE_PROJECTIONS, "IT")).toEqual([
      { tech: "solar", entsoe: 8_922, start: 2025, eurostat: expect.closeTo(35_437.1, 0) as number },
    ]);
    const section = installedSection(DOC, "en", "IT", SAMPLE_PROJECTIONS)?.section.html ?? "";
    expect(plain(section)).toContain(
      "For solar, ENTSO-E gives 8.92 GW at the start of 2025 and Eurostat 35.44 GW at the end of 2024.",
    );
    expect(plain(section)).toContain("often without small rooftop plants");
  });

  it("says when ENTSO-E lists none of a source, and nothing where the two agree", () => {
    expect(sourceGaps(DOC, SAMPLE_PROJECTIONS, "ME").map((gap) => [gap.tech, gap.entsoe])).toEqual([
      ["solar", null],
    ]);
    expect(plain(installedComparison(DOC, "hr", "ME", SAMPLE_PROJECTIONS))).toContain(
      "ENTSO-E ne navodi sunčane elektrane, a Eurostat ih na kraju 2024. bilježi 64 MW.",
    );
    expect(sourceGaps(DOC, SAMPLE_PROJECTIONS, "AT")).toEqual([]);
    expect(plain(installedComparison(DOC, "hr", "AT", SAMPLE_PROJECTIONS))).not.toContain("Eurostat");
  });

  it("sets Croatia's start of 2025 against Eurostat's end of 2024, and says nothing without Eurostat", () => {
    expect(plain(installedComparison(DOC, "hr", "HR", SAMPLE_PROJECTIONS))).toContain(
      "Za sunčane elektrane ENTSO-E na početku 2025. navodi 450 MW, a Eurostat na kraju 2024. 902 MW.",
    );
    expect(sourceGaps(DOC, null, "IT")).toEqual([]);
    expect(plain(installedSection(DOC, "hr", "IT")?.section.html ?? "")).not.toContain("Eurostat");
  });
});

/** Serbia and Kosovo as published on 2026-12-08: Kosovo behind, TE Kosovo in both (Faza AX, decision 3 (a)) */
const BALKANS: Installed = {
  ...INSTALLED,
  behind: ["XK"],
  overlaps: [
    {
      countries: ["RS", "XK"],
      technology: "lignite",
      mw: 1_288,
      units: ["TE Kosovo A (610 MW)", "TE Kosovo B (678 MW)"],
      evidence: "ENTSO-E A71, Serbia and Kosovo, survey of 2026-12-08",
      years: [2021, 2022, 2023],
    },
  ],
  countries: {
    ...INSTALLED.countries,
    RS: [{ year: 2026, total: 9_000, mw: { lignite: 6_010.5, hydro: 2_989.5 } }],
    XK: [
      { year: 2021, total: 1_388, mw: { lignite: 1_288, wind: 100 } },
      { year: 2023, total: 1_492, mw: { lignite: 1_288, wind: 135, hydro: 69 } },
    ],
  },
};

describe("Serbia and Kosovo", () => {
  it("says on both countries' pages that TE Kosovo is counted twice, and in which years", () => {
    const serbia = plain(installedSection(BALKANS, "hr", "RS")?.section.html ?? "");
    expect(serbia).toContain(
      "Među elektranama u Srbiji ENTSO-E vodi i TE Kosovo A (610 MW) i TE Kosovo B (678 MW), ukupno 1,29 GW (elektrane na lignit).",
    );
    expect(serbia).toContain("ubraja i Kosovo (obje zemlje ih navode za 2021.–2023.)");
    const kosovo = plain(installedComparison(BALKANS, "en", "XK"));
    expect(kosovo).toContain(
      "Among the plants in Kosovo, ENTSO-E also lists TE Kosovo A (610 MW) and TE Kosovo B",
    );
    expect(kosovo).toContain(
      "Serbia counts the same units in its own capacity (both list them for 2021–2023)",
    );
  });

  it("shows Kosovo with its own latest year and says the others are newer", () => {
    const kosovo = plain(installedSection(BALKANS, "hr", "XK")?.section.html ?? "");
    expect(kosovo).toContain("Na početku 2023.");
    expect(kosovo).toContain("Novijih podataka ENTSO-E nema; većina zemalja karte ima početak 2026.");
  });

  it("leaves the other countries' pages as they were", () => {
    const croatia = plain(installedSection(BALKANS, "hr", "HR")?.section.html ?? "");
    expect(croatia).not.toContain("TE Kosovo");
    expect(croatia).not.toContain("Novijih podataka");
  });
});

describe("Austria's pumped storage", () => {
  const withPumped = (mw: Partial<Record<"pumped_storage" | "hydro", number>>): Installed => ({
    ...DOC,
    countries: { ...DOC.countries, AT: [{ year: 2026, total: 31_000, mw }] },
  });

  it("is set against the regulator's figure on both pages", () => {
    const doc = withPumped({ pumped_storage: 4_022, hydro: 8_484 });
    expect(plain(installedComparison(doc, "hr", "AT"))).toContain(
      "Crpnih elektrana ENTSO-E na početku 2026. navodi 4,02 GW, a austrijski regulator E-Control na dan 1. siječnja 2026. 6,17 GW u 34 elektrane",
    );
    expect(plain(installedSection(doc, "en", "AT")?.section.html ?? "")).toContain(
      "ENTSO-E gives 4.02 GW of pumped storage at the start of 2026, while the Austrian regulator E-Control counted 6.17 GW",
    );
  });

  it("is not mentioned once ENTSO-E has nearly all of it, has none, or for another country", () => {
    expect(installedComparison(withPumped({ pumped_storage: 6_000 }), "en", "AT")).not.toContain("E-Control");
    expect(installedComparison(withPumped({ hydro: 8_484 }), "en", "AT")).not.toContain("E-Control");
    expect(installedComparison(DOC, "en", "HR")).not.toContain("E-Control");
  });
});
