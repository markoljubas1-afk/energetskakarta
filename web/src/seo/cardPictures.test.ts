import { describe, expect, it } from "vitest";
import { renderCard } from "./cardPictures";
import { cardSvg } from "./shareCard";
import type { YearToDate } from "./yearToDate";

const YTD: YearToDate = {
  month: "2026-11",
  generation: { now: 11_700_000, before: 11_240_000 },
  load: null,
  share: null,
  solar: null,
  hydro: null,
  price: null,
};
const SVG = cardSvg(
  YTD,
  { link: "gridatlas.eu/izvjestaji/2026-11/", note: null, asOf: "20. prosinca 2026." },
  "hr",
  "dark",
);

describe("the card as a PNG", () => {
  it("is drawn at twice the size, sharp enough for print", () => {
    const png = renderCard(SVG);
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    // IHDR: width and height follow the chunk's length and name
    expect(png.readUInt32BE(16)).toBe(2400);
    expect(png.readUInt32BE(20)).toBe(1260);
  });

  it("refuses to draw without its fonts rather than drawing no words", () => {
    expect(() => renderCard(SVG, ["src/seo/fonts/missing.ttf"])).toThrow(/missing\.ttf/);
  });
});
