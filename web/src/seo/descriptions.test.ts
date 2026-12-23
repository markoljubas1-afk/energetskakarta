import { describe, expect, it } from "vitest";

import { SCOPE_COUNTRIES } from "../domain";
import { createI18n } from "../i18n";
import { COPY } from "./copy";
import { SHORTEST } from "./descriptions.fixture";
import { ENERGY_COPY } from "./energyCopy";
import { composed, fullStop, snippet, SNIPPET_LENGTH } from "./markup";
import { PROJECTION_COPY } from "./projectionPages";
import { TRANSITION_COPY } from "./transitionCopy";

const LANGS = ["hr", "en"] as const;

describe("where a description's sentence ends", () => {
  it("is not at a Croatian ordinal in the middle of it (L-155)", () => {
    const first = "Srbija: tri scenarija do 2031. za sunce, vjetar i hidroelektrane.";
    expect(snippet(`${first} ${"Dugi nastavak. ".repeat(12)}`)).toMatch(
      /^Srbija: tri scenarija do 2031\. za sunce/,
    );
    // a year at the end does end it: the next sentence opens with a capital
    expect(snippet(`Stanje na kraju 2031. ${"Riječ ".repeat(40)}kraj.`)).toBe("Stanje na kraju 2031.");
  });

  it("is never inside a name put together from the record: what does not fit is left out whole", () => {
    const facts = ["Operator: Energija d. o. o. i partneri iz Zagreba.", "x".repeat(150), "Podaci na karti."];
    const text = composed("Vjetroelektrana Primjer (42 MW), Hrvatska.", facts);
    expect(text).toBe(
      "Vjetroelektrana Primjer (42 MW), Hrvatska. Operator: Energija d. o. o. i partneri iz Zagreba. Podaci na karti.",
    );
    expect(snippet(text)).toBe(text);
    expect(fullStop("Operator: HEP d.d.")).toBe("Operator: HEP d.d.");
    expect(fullStop("Operator: HOPS")).toBe("Operator: HOPS.");
  });
});

describe("descriptions for every country", () => {
  it.each(LANGS)("carry the figures and fit a search result (%s)", (lang) => {
    const i18n = createI18n(lang);
    const tech = PROJECTION_COPY[lang].techName;
    for (const code of SCOPE_COUNTRIES) {
      const name = i18n.country(code);
      const country = COPY[lang].country.description(name, {
        operating: lang === "hr" ? "123,4 GW (12.345 elektrana)" : "123.4 GW (12,345 plants)",
        lineKm: i18n.km(123_456),
        substations: lang === "hr" ? "12.345 trafostanica" : "12,345 substations",
      });
      const figures = Object.values(tech).map((each) => `${each.toLowerCase()} ${i18n.power(23_450)}`);
      const projection = PROJECTION_COPY[lang].description(name, 2031, figures.join(", "));
      const generation = ENERGY_COPY[lang].generation.countryDescription(
        name,
        "2015",
        "2025",
        "271,5 TWh",
        "48,2 %",
      );
      for (const text of [country, projection, generation]) {
        const shown = snippet(text);
        expect(shown).not.toMatch(/…$/);
        expect(shown.length).toBeGreaterThanOrEqual(SHORTEST);
        expect(shown.length).toBeLessThanOrEqual(SNIPPET_LENGTH);
      }
      expect(snippet(country)).toContain(i18n.km(123_456));
      // the figure and the word of caution are shown together, or not at all
      expect(snippet(projection)).toContain(i18n.power(23_450));
      expect(snippet(projection)).toMatch(/Scenarij, ne prognoza\.|A scenario, not a forecast\./);
    }
  });

  it("leave out what the build does not have", () => {
    const none = { operating: null, lineKm: null, substations: null };
    for (const lang of LANGS) {
      const text = COPY[lang].country.description("X", none);
      expect(text).not.toMatch(/null|, ,|: \./);
      expect(snippet(text).length).toBeGreaterThanOrEqual(SHORTEST);
    }
    expect(COPY.hr.country.description("Hrvatska", { ...none, lineKm: "39 km" })).toMatch(
      /^Hrvatska: dalekovodi 39 km\. /,
    );
  });

  it("show the transition page's first two topics whole, whichever they are", () => {
    for (const lang of LANGS) {
      const topics = Object.values(TRANSITION_COPY[lang].topics);
      for (let from = 0; from < topics.length; from++)
        for (let to = from + 1; to <= topics.length; to++)
          expect(snippet(TRANSITION_COPY[lang].describe(topics.slice(from, to)))).not.toMatch(/…$/);
    }
  });
});
