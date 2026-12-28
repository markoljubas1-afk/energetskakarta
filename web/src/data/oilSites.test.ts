import { describe, expect, it } from "vitest";

import { createI18n } from "../i18n";
import { oilTooltip } from "../map/tooltip";
import { oilCapacity, oilFeatures, oilGroupOf, OilSitesSchema, type OilSite } from "./oilSites";
import { SAMPLE_OIL_SITES } from "./oilSites.fixture";

const doc = OilSitesSchema.parse(SAMPLE_OIL_SITES);
const [refinery, stopped, terminal] = doc.sites as [OilSite, OilSite, OilSite];
const hr = createI18n("hr");
const en = createI18n("en");

describe("oil terminals and refineries", () => {
  it("draws each site at its place, with what its mark needs", () => {
    expect(oilFeatures(doc).features.map((each) => [each.geometry.coordinates, each.properties])).toEqual([
      [[14.4, 45.5], { id: "probna-rafinerija", kind: "refinery", operating: true }],
      [[16.5, 45.6], { id: "stara-rafinerija", kind: "refinery", operating: false }],
      [[16.1, 45.4], { id: "uzorak-terminal", kind: "terminal", operating: true }],
    ]);
  });

  it("says a capacity in the source's own unit and words, and never guesses one", () => {
    expect(oilCapacity(refinery, hr)).toBe("oko 4,5 milijuna tona nafte godišnje");
    expect(oilCapacity(stopped, hr)).toBeNull();
    const barrels = { ...stopped, processingBarrelsPerDay: 320000 };
    expect(oilCapacity(barrels, hr)).toBe("320.000 barela nafte na dan");
    expect(oilCapacity({ ...terminal, crudeM3: 2_000_000, qualifier: "at_least" }, en)).toBe(
      "more than 2,000,000 m³ of crude oil",
    );
  });

  it("keeps a group's capacity with the group", () => {
    expect(oilCapacity(terminal, hr)).toBeNull();
    const group = oilGroupOf(doc, terminal);
    expect(group && oilCapacity(group, hr)).toBe("900.000 m³ nafte i 120.000 m³ naftnih derivata");
    expect(oilGroupOf(doc, refinery)).toBeNull();
  });

  it("names a site under the pointer, and says when it does not operate", () => {
    expect(oilTooltip(doc, "probna-rafinerija", hr)).toEqual({
      title: "Rafinerija Probna",
      detail: "Rafinerija nafte · oko 4,5 milijuna tona nafte godišnje",
    });
    expect(oilTooltip(doc, "stara-rafinerija", hr)?.detail).toBe("Rafinerija nafte · Ne radi");
    expect(oilTooltip(doc, "uzorak-terminal", hr)?.detail).toBe("Naftni terminal");
    expect(oilTooltip(doc, "nema-ga", hr)).toBeNull();
  });

  it("refuses a link that is not https", () => {
    const bad = { ...SAMPLE_OIL_SITES, sites: [{ ...stopped, source: "javascript:alert(1)" }] };
    expect(OilSitesSchema.safeParse(bad).success).toBe(false);
  });
});
