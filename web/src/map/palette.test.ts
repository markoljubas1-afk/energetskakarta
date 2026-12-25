import { describe, expect, it } from "vitest";

import { contrast, difference, VISIONS, type Vision } from "./cvd";
import { PALETTES, type Palette, type Theme } from "./palette";

describe("the colour-blindness model", () => {
  // the same numbers from an independent implementation (Python, the one the palette was searched with)
  it.each([
    ["#B8403A", "#2F8A5E", "deutan", 0.051071],
    ["#2F6FAE", "#7E63AE", "protan", 0.008003],
    ["#FF0000", "#00FF00", "tritan", 0.473013],
    ["#C06F4D", "#6F9A4A", "normal", 0.16407],
    ["#C06F4D", "#6F9A4A", "deutan", 0.005927],
  ] as const)("%s and %s, %s: %f", (a, b, vision, expected) => {
    expect(difference(a, b, vision)).toBeCloseTo(expected, 4);
  });

  it("brings red and green together for a reader without green cones, not for others", () => {
    const red = "#C04040";
    const green = "#40A040";
    expect(difference(red, green, "deutan")).toBeLessThan(difference(red, green, "normal") / 2);
    expect(difference(red, red, "protan")).toBe(0);
  });

  it("measures WCAG contrast", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 6);
    expect(contrast("#F3F4F5", "#D09A25")).toBeCloseTo(2.289026, 4);
    expect(contrast("#777777", "#777777")).toBe(1);
  });
});

/** The closest pair of a set of colours, over every vision: [distance, "a ~ b (vision)"]. */
function closest(colours: Readonly<Record<string, string>>, pairs: readonly (readonly [string, string])[]) {
  let worst: [number, string] = [Infinity, ""];
  for (const [a, b] of pairs) {
    for (const vision of VISIONS) {
      const d = difference(colours[a] ?? "", colours[b] ?? "", vision);
      if (d < worst[0]) worst = [d, `${a} ~ ${b} (${vision})`];
    }
  }
  return worst;
}

const allPairs = (keys: readonly string[]): [string, string][] =>
  keys.flatMap((a, i) => keys.slice(i + 1).map((b): [string, string] => [a, b]));

/**
 * Colours below 3 : 1 against the land, each with the contrast it had before the colours were tuned for colour
 * blindness (2026-12-16): a clearly yellow sun cannot reach 3 : 1 on the light land, so these may not fall
 * further, and every other colour keeps 3 : 1.
 */
const BELOW_THREE: Record<Theme, Readonly<Record<string, number>>> = {
  light: { "voltage.<60": 2.66, "technology.solar": 2.28, "technology.other": 2.79, "green.mid": 2.67 },
  dark: { "green.low": 2.72 },
};

describe.each(["light", "dark"] as const)(
  "the %s palette, for readers with and without colour blindness",
  (theme) => {
    const palette: Palette = PALETTES[theme];

    it.each([
      ["voltage classes", palette.voltage, 0.09],
      ["green-share bands", palette.green, 0.09],
      ["plant types (from zoom 8 their signs help too)", palette.technology, 0.05],
    ] as const)("keeps the %s apart", (_name, colours, least) => {
      const [d, pair] = closest(colours, allPairs(Object.keys(colours)));
      expect(d, pair).toBeGreaterThanOrEqual(least);
    });

    it("keeps 'no room' apart from every step of the room the grid has", () => {
      const { none, A, B, C, D } = palette.capacity;
      const [d, pair] = closest({ none, A, B, C, D }, [
        ["none", "A"],
        ["none", "B"],
        ["none", "C"],
        ["none", "D"],
      ]);
      expect(d, pair).toBeGreaterThanOrEqual(0.09);
    });

    it("keeps the air quality bands apart, and 'no recent measurement' apart from all of them", () => {
      const { bands, none } = palette.air;
      const [d, pair] = closest(bands, allPairs(Object.keys(bands)));
      expect(d, pair).toBeGreaterThanOrEqual(0.09);
      const [dNone, pairNone] = closest(
        { ...bands, none },
        Object.keys(bands).map((band): [string, string] => ["none", band]),
      );
      expect(dNone, pairNone).toBeGreaterThanOrEqual(0.09);
      // EEA's colours are kept as they are; the ring round every disc is what stands out from the land
      expect(contrast(palette.air.ring, palette.land)).toBeGreaterThanOrEqual(3);
    });

    it.each(["pm25", "temperatureMean", "windMean"] as const)(
      "keeps the winter stripes' bands (%s) apart, and each apart from the page: an empty day is the page",
      (measure) => {
        const bands = Object.fromEntries(palette.air.days[measure].map((colour, i) => [String(i), colour]));
        const [d, pair] = closest(bands, allPairs(Object.keys(bands)));
        expect(d, pair).toBeGreaterThanOrEqual(0.06);
        // the app's page and a card of the static pages (app/tokens.css, seo/style.ts)
        const grounds = theme === "light" ? ["#DCDFE2", "#EEF0F1"] : ["#2A3036", "#2E353C"];
        for (const ground of grounds) {
          const [dGround, pairGround] = closest(
            { ...bands, ground },
            Object.keys(bands).map((band): [string, string] => ["ground", band]),
          );
          expect(dGround, `${ground}: ${pairGround}`).toBeGreaterThanOrEqual(0.09);
        }
      },
    );

    it("keeps the price page's bands apart, and each apart from the page: an hour without a price is the page", () => {
      const bands = Object.fromEntries(palette.priceBands.map((colour, i) => [String(i), colour]));
      const [d, pair] = closest(bands, allPairs(Object.keys(bands)));
      expect(d, pair).toBeGreaterThanOrEqual(0.06);
      const ground = theme === "light" ? "#EEF0F1" : "#2E353C";
      const [dGround, pairGround] = closest(
        { ...bands, ground },
        Object.keys(bands).map((band): [string, string] => ["ground", band]),
      );
      expect(dGround, pairGround).toBeGreaterThanOrEqual(0.09);
    });

    it("keeps the lines, plants and bands visible on the land", () => {
      const shown: [string, string][] = [
        ...Object.entries(palette.voltage).map(([k, v]): [string, string] => [`voltage.${k}`, v]),
        ...Object.entries(palette.technology).map(([k, v]): [string, string] => [`technology.${k}`, v]),
        ...Object.entries(palette.green).map(([k, v]): [string, string] => [`green.${k}`, v]),
        ["capacity.none", palette.capacity.none],
      ];
      for (const [name, colour] of shown) {
        const least = BELOW_THREE[theme][name] ?? 3;
        expect(contrast(colour, palette.land), `${name} ${colour}`).toBeGreaterThanOrEqual(least);
      }
    });
  },
);

// the visions are spelled out once more, so a new one added to cvd.ts is a decision, not a silent extra loop
it("checks normal vision and the three kinds of colour blindness", () => {
  const expected: Vision[] = ["normal", "protan", "deutan", "tritan"];
  expect(VISIONS).toEqual(expected);
});
