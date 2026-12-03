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
