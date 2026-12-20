import { describe, expect, it } from "vitest";
import { cardSvg, cardText, cardTiles, type CardMeta } from "./shareCard";
import type { YearToDate } from "./yearToDate";

/** Intl puts a no-break space before the percent sign. */
const NB = " ";

const NOVEMBER: YearToDate = {
  month: "2026-11",
  generation: { now: 11_700_000, before: 11_240_000 },
  load: { now: 17_130_000, before: 16_920_000 },
  share: { now: 0.611, before: 0.581 },
  solar: { now: 1_000_000, before: 620_000 },
  hydro: { now: 5_000_000, before: 5_430_000 },
  price: { now: 99.4, before: 112.1, missingHours: 24 },
};

const META: CardMeta = {
  link: "gridatlas.eu/izvjestaji/2026-11/",
  note: null,
  asOf: "20. prosinca 2026.",
};

describe("the monthly card's tiles", () => {
  it("come in the agreed order, each with its change against last year", () => {
    const tiles = cardTiles(NOVEMBER, "hr");
    expect(tiles.map((tile) => tile.label)).toEqual([
      "Proizvodnja struje",
      "Potrošnja struje",
      "Udio obnovljivih izvora",
      "Sunčane elektrane",
      "Hidroelektrane",
      "Prosječna cijena na burzi",
    ]);
    expect(tiles[0]?.headline).toBe(`+4,1${NB}%`);
    expect(tiles[0]?.detail).toBe("11,24 → 11,70 TWh");
    // never GWh on one side and TWh on the other
    expect(tiles[3]?.detail).toBe("0,62 → 1,00 TWh");
    // the share's change in percentage points, and a rise in it is good
    expect(tiles[2]?.headline).toBe("+3,0 p. b.");
    expect(tiles[2]?.detail).toBe(`58,1 → 61,1${NB}%`);
    expect(tiles[2]?.tone).toBe("good");
    expect(tiles[4]?.headline).toBe(`−7,9${NB}%`);
    expect(tiles[4]?.tone).toBe("neutral");
    expect(tiles[5]?.detail).toBe("112 → 99 €/MWh");
  });

  it("colour a fall in the renewable share as bad", () => {
    const tiles = cardTiles({ ...NOVEMBER, share: { now: 0.55, before: 0.581 } }, "en");
    expect(tiles[2]?.headline).toBe("−3.1 pp");
    expect(tiles[2]?.tone).toBe("bad");
  });

  it("say how many hours the price misses, in the right plural", () => {
    const note = (missingHours: number, lang: "hr" | "en" = "hr") =>
      cardTiles({ ...NOVEMBER, price: { now: 99, before: 112, missingHours } }, lang)[5]?.note;
    expect(note(1)).toBe("bez 1 sata koji ENTSO-E nema");
    expect(note(24)).toBe("bez 24 sata koje ENTSO-E nema");
    expect(note(25)).toBe("bez 25 sati koje ENTSO-E nema");
    expect(note(0)).toBeUndefined();
    expect(note(24, "en")).toBe("excluding 24 hours ENTSO-E lacks");
  });

  it("leave a figure out when this year has none, and the change when last year has none", () => {
    const tiles = cardTiles(
      { ...NOVEMBER, solar: null, price: { now: 99, before: null, missingHours: 0 } },
      "hr",
    );
    expect(tiles.map((tile) => tile.label)).not.toContain("Sunčane elektrane");
    const price = tiles.find((tile) => tile.label === "Prosječna cijena na burzi");
    expect(price?.headline).toBe("99 €/MWh");
    expect(price?.detail).toBe("nema usporedbe s 2025.");
    expect(price?.change).toBeNull();
  });
});

describe("the monthly card as a picture", () => {
  it("names the period, January alone, in both languages", () => {
    expect(cardSvg(NOVEMBER, META, "hr", "dark")).toContain(
      "siječanj–studeni 2026. prema istom razdoblju 2025.",
    );
    const january = { ...NOVEMBER, month: "2026-01" };
    expect(cardSvg(january, META, "hr", "dark")).toContain("siječanj 2026. prema istom razdoblju 2025.");
    expect(cardSvg(NOVEMBER, META, "en", "light")).toContain(
      "January–November 2026 against the same period of 2025",
    );
  });

  it("is 1200 × 630, carries the source, the link and the date, and escapes what it is given", () => {
    const svg = cardSvg(NOVEMBER, { ...META, note: "Krško <half> & more" }, "hr", "dark");
    expect(svg).toMatch(/^<svg [^>]*viewBox="0 0 1200 630"/);
    expect(svg).toContain("ENTSO-E Transparency Platform");
    expect(svg).toContain("GridAtlas · gridatlas.eu/izvjestaji/2026-11/");
    expect(svg).toContain("stanje 20. prosinca 2026.");
    expect(svg).toContain("Krško &lt;half&gt; &amp; more");
    expect(svg).not.toContain("<half>");
  });

  it("keeps the source and a long note above the link line", () => {
    const note = "Krško ".repeat(40).trim();
    const svg = cardSvg(NOVEMBER, { ...META, note }, "hr", "light");
    const footer = [...svg.matchAll(/<text x="48" y="(\d+)" font-size="14"/g)].map((m) => Number(m[1]));
    expect(footer.length).toBeGreaterThan(2);
    // the link's baseline is 606; a 14 px line ends well above its 20 px capitals
    expect(Math.max(...footer)).toBeLessThanOrEqual(580);
  });

  it("fits its words into a tile in both languages", () => {
    // about 0.6 em a character: a tile is 352 px wide with 24 px either side
    const inner = 352 - 48;
    for (const lang of ["hr", "en"] as const) {
      for (const tile of cardTiles(NOVEMBER, lang)) {
        expect(tile.label.length * 18 * 0.6).toBeLessThanOrEqual(inner);
        expect(tile.headline.length * 44 * 0.6).toBeLessThanOrEqual(inner);
        expect(tile.detail.length * 18 * 0.6).toBeLessThanOrEqual(inner);
        expect((tile.note ?? "").length * 14 * 0.6).toBeLessThanOrEqual(inner);
      }
    }
  });
});

describe("the monthly card as text", () => {
  it("gives the figures as sentences to copy, the same as the picture", () => {
    expect(cardText(NOVEMBER, "hr")).toEqual([
      `Proizvodnja struje: 11,70 TWh (+4,1${NB}% prema 2025.)`,
      `Potrošnja struje: 17,13 TWh (+1,2${NB}% prema 2025.)`,
      `Udio obnovljivih izvora: 61,1${NB}% (+3,0 p. b. prema 2025.)`,
      `Sunčane elektrane: 1,00 TWh (+61,3${NB}% prema 2025.)`,
      `Hidroelektrane: 5,00 TWh (−7,9${NB}% prema 2025.)`,
      `Prosječna cijena na burzi: 99 €/MWh (−11,3${NB}% prema 2025.; bez 24 sata koje ENTSO-E nema)`,
    ]);
    expect(cardText({ ...NOVEMBER, load: { now: 17_130_000, before: null } }, "en")[1]).toBe(
      "Electricity consumption: 17.13 TWh",
    );
  });
});
