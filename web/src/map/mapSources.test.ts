import { describe, expect, it } from "vitest";
import { createI18n } from "../i18n";
import { parseAirNow } from "../data/air";
import { AIR_NOW_RAW } from "../data/air.fixture";
import { airExtraSources, mapSources, OVERLAY_SOURCES } from "./mapSources";

describe("mapSources", () => {
  it("credits the build's sources, or OpenStreetMap and Natural Earth when the build names none", () => {
    expect(mapSources(["gem", "nobody"], { gas: false, air: false })).toEqual(["gem"]);
    expect(mapSources(undefined, { gas: false, air: false })).toEqual(["openstreetmap", "naturalearth"]);
  });

  it("adds a shown layer's own sources only while it is shown", () => {
    expect(mapSources(["openstreetmap"], { gas: true, air: false })).toEqual([
      "openstreetmap",
      "entsog",
      "gie",
    ]);
    expect(mapSources(["openstreetmap"], { gas: false, air: true })).toEqual([
      "openstreetmap",
      "eea",
      "openmeteo",
    ]);
  });

  it("credits a second source of the hourly air data only when a series of it is on the map", () => {
    const air = parseAirNow(AIR_NOW_RAW);
    expect(airExtraSources(air)).toEqual([]);
    expect(airExtraSources(null)).toEqual([]);
    const [zagreb, ...rest] = air.cities;
    const [first] = zagreb?.series ?? [];
    if (!zagreb || !first) throw new Error("the fixture has Zagreb's series");
    const filled = {
      ...air,
      cities: [
        {
          ...zagreb,
          series: [
            ...zagreb.series,
            { ...first, source: "openaq" as const },
            { ...first, source: "iszz" as const },
            { ...first, source: "iszz" as const },
          ],
        },
        ...rest,
      ],
    };
    // each once, in a fixed order whatever the file's
    expect(airExtraSources(filled)).toEqual(["iszz", "openaq"]);
    expect(mapSources(["openstreetmap"], { gas: false, air: true, airExtra: ["iszz", "openaq"] })).toEqual([
      "openstreetmap",
      "eea",
      "openmeteo",
      "iszz",
      "openaq",
    ]);
    // not while the layer is off, whatever was loaded
    expect(mapSources(["openstreetmap"], { gas: false, air: false, airExtra: ["iszz"] })).toEqual([
      "openstreetmap",
    ]);
    // the about page names every source a layer may bring
    expect(OVERLAY_SOURCES).toEqual(["entsog", "gie", "eea", "openmeteo", "iszz", "openaq"]);
    const line = createI18n("hr").attribution(["iszz", "openaq"]);
    expect(line).toContain("iszz.azo.hr");
    expect(line).toContain("AirNow preko OpenAQ-a");
  });

  // EEA's licence for this dataset is not yet read (its catalogue was down, Z5 step 2), so the line claims none
  it("names EEA as the channel of the countries' data, and Open-Meteo with its licence, in both languages", () => {
    const line = (lang: "hr" | "en") => createI18n(lang).attribution(["eea", "openmeteo"]);
    expect(line("hr")).toMatch(
      /^Kvaliteta zraka: © Europska agencija za okoliš \(EEA\), podaci država koje izvještavaju \| Vrijeme: Open-Meteo\.com \(CC BY 4\.0\)$/,
    );
    expect(line("en")).toMatch(
      /^Air quality: © European Environment Agency \(EEA\), data of the reporting countries \| Weather: Open-Meteo\.com \(CC BY 4\.0\)$/,
    );
  });
});
