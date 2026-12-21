import { describe, expect, it } from "vitest";

import { isDarkColour, pictureLayout, toneColour } from "./chartImage";
import { fileStem } from "./download";

describe("chart pictures", () => {
  it("leave room for every line of credits and the link, at the screen's pixel ratio", () => {
    const one = pictureLayout(1, 1);
    const three = pictureLayout(1, 3);
    expect(three.footer - one.footer).toBeCloseTo(2 * 10.5 * 1.4);
    expect(pictureLayout(2, 1).header).toBeCloseTo(2 * one.header);
  });

  it("leave room for a note above the credits, such as Croatia's half of Krško", () => {
    const plain = pictureLayout(1, 1);
    // a gap, then each line of the note at the credits' size
    expect(pictureLayout(1, 1, 2).footer - plain.footer).toBeCloseTo(6 + 2 * 10.5 * 1.4);
    expect(pictureLayout(2, 1, 2).footer).toBeCloseTo(2 * pictureLayout(1, 1, 2).footer);
    expect(pictureLayout(1, 1, 0)).toEqual(plain);
  });

  it("leave room above the chart for a finding and a row of tiles, and none when a card has neither", () => {
    const plain = pictureLayout(1, 1);
    const said = pictureLayout(1, 1, 0, 2);
    // each line of the finding, then a gap before what follows
    expect(said.header - plain.header).toBeCloseTo(2 * 12.5 * 1.4 + 8);
    expect(said.footer).toBe(plain.footer);
    const tiled = pictureLayout(1, 1, 0, 2, true);
    expect(tiled.header - said.header).toBeCloseTo(58 + 10);
    expect(pictureLayout(2, 1, 0, 2, true).header).toBeCloseTo(2 * tiled.header);
    // every picture made before findings existed keeps its layout
    expect(pictureLayout(1, 1, 0, 0, false)).toEqual(plain);
  });

  it("colour a tile's change by its direction, readably on a light and on a dark picture", () => {
    expect(isDarkColour("#121a23")).toBe(true);
    expect(isDarkColour("rgb(255, 255, 255)")).toBe(false);
    expect(isDarkColour("#f4f6f8")).toBe(false);
    // not a colour this reads: treated as light, the safer side for dark text
    expect(isDarkColour("papayawhip")).toBe(false);
    expect(toneColour("good", true, "#eee")).toBe("#62c98f");
    expect(toneColour("bad", false, "#111")).toBe("#b3402e");
    expect(toneColour("neutral", false, "#111")).toBe("#111");
  });

  it("are named in ASCII with the date", () => {
    expect(fileStem("Isti mjesec kroz godine · Sunce", new Date(2026, 10, 15))).toBe(
      "isti-mjesec-kroz-godine-sunce-2026-11-15",
    );
  });
});
