import { describe, expect, it } from "vitest";

import { lngTotal } from "../data/lngTerminals";
import { SAMPLE_LNG } from "../data/lngTerminals.fixture";
import { createI18n } from "../i18n";
import { askedGasPicture } from "./gasCard";
import { lngCardText } from "./lngCard";

describe("the LNG picture", () => {
  it("says a country's send-out, its tanks and the same day last year, and names GIE ALSI", () => {
    const total = lngTotal(SAMPLE_LNG, "HR");
    if (!total) throw new Error("no total");
    const text = lngCardText(total, createI18n("hr"));
    expect(text.title).toBe("GridAtlas: LNG terminali");
    expect(text.subtitle).toBe("Hrvatska · 2. prosinca 2026.");
    expect(text.figures).toEqual([
      {
        value: "94,5",
        unit: "GWh/dan",
        label: "isporuka u mrežu",
        note: "Krk LNG Terminal (FSRU LNG CROATIA); 92 % deklariranog kapaciteta isporuke",
      },
      { value: "90", unit: "%", label: "popunjenost spremnika", note: "prema deklariranoj najvećoj zalihi" },
      {
        value: "−7,9",
        unit: "GWh/dan",
        label: "prema istom danu lani",
        note: "2. prosinca 2025. isporučeno je 102,4 GWh",
      },
    ]);
    expect(text.footer).toContain("GIE ALSI");
  });

  it("names how many terminals a country's figure adds up, and opens from ?pic=lng", () => {
    const total = lngTotal(SAMPLE_LNG, "IT");
    if (!total) throw new Error("no total");
    expect(lngCardText(total, createI18n("en")).figures[0]?.note).toMatch(/^2 terminals together/);
    expect(askedGasPicture("?pic=lng")).toBe("lng");
  });
});
