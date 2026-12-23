import { describe, expect, it } from "vitest";

import { en } from "./en";
import { hr } from "./hr";
import { createI18n } from "./index";

const placeholders = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();

describe("dictionaries", () => {
  it("have the same keys and the same placeholders", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(hr).sort());
    for (const key of Object.keys(hr) as (keyof typeof hr)[]) {
      expect(placeholders(en[key]), key).toEqual(placeholders(hr[key]));
    }
  });
});

describe("formatting", () => {
  const hrI18n = createI18n("hr");
  const enI18n = createI18n("en");

  it("says a plant by the pipeline's Croatian name on the Croatian page only, and by its own name without one", () => {
    expect(hrI18n.plantName("Apelovac solar farm", "Sunčana elektrana Apelovac")).toBe(
      "Sunčana elektrana Apelovac",
    );
    expect(enI18n.plantName("Apelovac solar farm", "Sunčana elektrana Apelovac")).toBe("Apelovac solar farm");
    expect(hrI18n.plantName("HE Zakučac", null)).toBe("HE Zakučac");
  });

  it("formats power with the local decimal separator and switches to GW", () => {
    expect(hrI18n.power(9.9)).toBe("9,9 MW");
    expect(hrI18n.power(276)).toBe("276 MW");
    expect(hrI18n.power(1200)).toBe("1,2 GW");
    expect(enI18n.power(1250.5)).toBe("1.25 GW");
    expect(hrI18n.distance(850)).toBe("850 m");
    expect(hrI18n.distance(1094)).toBe("1,1 km");
    expect(enI18n.distance(12_400)).toBe("12 km");
  });

  it("fills placeholders and leaves unknown ones visible", () => {
    expect(hrI18n.t("searchNoResults", { query: "abc" })).toBe("Nema rezultata za „abc“");
    expect(enI18n.t("searchNoResults")).toBe("No results for “{query}”");
  });

  it.each([
    [1, "1 elektrana", "1 power plant"],
    [3, "3 elektrane", "3 power plants"],
    [5, "5 elektrana", "5 power plants"],
    [21, "21 elektrana", "21 power plants"],
    [22, "22 elektrane", "22 power plants"],
    [1234, "1.234 elektrane", "1,234 power plants"],
  ])("uses the right plural form for %i", (count, croatian, english) => {
    expect(hrI18n.plural("overviewPlants", count)).toBe(croatian);
    expect(enI18n.plural("overviewPlants", count)).toBe(english);
  });

  it("writes an hour in Croatia's time, whatever the zone it is given in or read in", () => {
    for (const i18n of [hrI18n, enI18n]) {
      expect(i18n.time("2026-11-16T09:00:00+01:00")).toBe("09:00");
      expect(i18n.time("2026-07-16T07:00:00Z")).toBe("09:00"); // summer time
    }
  });

  it("names countries in the interface language", () => {
    expect(hrI18n.country("HR")).toBe("Hrvatska");
    expect(enI18n.country("HR")).toBe("Croatia");
  });

  it("names every technology and voltage class", () => {
    expect(hrI18n.technology("pumped_storage")).toBe("Reverzibilna hidro");
    expect(enI18n.voltage("380+")).toMatch(/380/);
  });
});

describe("sources", () => {
  it("names sources and builds the attribution line in each language", () => {
    const hr = createI18n("hr");
    expect(hr.sources(["openstreetmap", "gem"])).toBe("OpenStreetMap, Global Energy Monitor");
    expect(hr.attribution(["openstreetmap", "naturalearth"])).toBe(
      "© OpenStreetMap suradnici (ODbL) | Granice: Natural Earth",
    );
    expect(createI18n("en").attribution(["gem", "transitionzero"])).toBe(
      "Global Energy Monitor (CC BY 4.0) | TransitionZero Solar Asset Mapper (CC BY-NC 4.0)",
    );
  });
});

describe("energy formatting", () => {
  it("picks a readable unit and names periods", () => {
    const hr = createI18n("hr");
    expect(hr.energy(950)).toBe("950 MWh");
    expect(hr.energy(26_410.9)).toBe("26,4 GWh");
    expect(hr.energy(412_000)).toBe("412 GWh");
    expect(hr.energy(12_345_678)).toBe("12,35 TWh");
    // an axis has one unit, chosen by its largest value, and says the unit once
    const twh = hr.energyScale(1_360_000);
    expect([twh.unit, twh.tick(1_360_000), twh.tick(500_000), twh.tick(0)]).toEqual([
      "TWh",
      "1,36",
      "0,5",
      "0",
    ]);
    const gwh = hr.energyScale(900_000);
    expect([gwh.unit, gwh.tick(900_000), gwh.tick(250_500), gwh.tick(869)]).toEqual([
      "GWh",
      "900",
      "250,5",
      "0,9",
    ]);
    expect(hr.energyScale(950).unit).toBe("MWh");
    expect(hr.energyScale(950).tick(950)).toBe("950");
    expect(hr.energyScale(0).unit).toBe("MWh");
    expect(hr.period("2025")).toBe("2025");
    expect(hr.months).toHaveLength(12);
    expect(createI18n("en").period("2025-07")).toBe("Jul 2025");
    expect(createI18n("en").percent(0.6129)).toBe("61.3%");
  });
});
