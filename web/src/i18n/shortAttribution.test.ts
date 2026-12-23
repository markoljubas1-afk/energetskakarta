import { describe, expect, it } from "vitest";

import { DATA_SOURCES } from "../domain";
import { createI18n } from ".";

describe("the short credits of a folded map", () => {
  it("names the sources briefly, with the © kept beside its name", () => {
    const short = createI18n("hr").shortAttribution([
      "openstreetmap",
      "gem",
      "emodnet",
      "com",
      "naturalearth",
    ]);
    expect(short).toBe("©\u00a0OpenStreetMap, GEM, EMODnet, JRC, Natural Earth");
  });

  it("names every source there is, in both languages", () => {
    for (const lang of ["hr", "en"] as const) {
      const names = DATA_SOURCES.map((source) => createI18n(lang).shortAttribution([source]));
      expect(names.every((name) => name.length > 1 && name.length <= 20)).toBe(true);
      expect(new Set(names).size).toBe(DATA_SOURCES.length);
    }
  });
});
