import { describe, expect, it } from "vitest";

import { createI18n } from "../i18n";
import { cityGroups, worstBand } from "./cityGroups";

const city = (id: string, name: string, country: string) => ({ id, name, country });
const CITIES = [
  city("zagreb", "Zagreb", "HR"),
  city("wien", "Beč", "AT"),
  city("sarajevo", "Sarajevo", "BA"),
  city("osijek", "Osijek", "HR"),
  city("zenica", "Zenica", "BA"),
  city("graz", "Graz", "AT"),
  city("korce", "Korča", "AL"),
];

describe("cityGroups", () => {
  it("puts Croatia first, then the countries and each one's cities in the reader's alphabet", () => {
    const groups = cityGroups(CITIES, createI18n("hr"));
    expect(groups.map((group) => group.name)).toEqual([
      "Hrvatska",
      "Albanija",
      "Austrija",
      "Bosna i Hercegovina",
    ]);
    expect(groups.map((group) => group.cities.map((each) => each.name))).toEqual([
      ["Osijek", "Zagreb"],
      ["Korča"],
      ["Beč", "Graz"],
      ["Sarajevo", "Zenica"],
    ]);
    expect(cityGroups(CITIES, createI18n("en")).map((group) => group.name)).toEqual([
      "Croatia",
      "Albania",
      "Austria",
      "Bosnia and Herzegovina",
    ]);
  });

  it("keeps a city of a country it does not know, under its code, after the others", () => {
    const groups = cityGroups([...CITIES, city("sofia", "Sofija", "BG")], createI18n("hr"));
    expect(groups.at(-1)).toEqual({ country: "BG", name: "BG", cities: [city("sofia", "Sofija", "BG")] });
    expect(cityGroups([], createI18n("hr"))).toEqual([]);
  });
});

describe("worstBand", () => {
  it("is the worst of the bands, and none when no city has a fresh reading", () => {
    expect(worstBand(["good", "poor", null, "moderate"])).toBe("poor");
    expect(worstBand(["fair"])).toBe("fair");
    expect(worstBand([null, null])).toBeNull();
    expect(worstBand([])).toBeNull();
  });
});
