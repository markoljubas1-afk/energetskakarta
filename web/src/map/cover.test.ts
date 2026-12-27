import { describe, expect, it } from "vitest";

import { coverOffset, freeArea, type Box } from "./cover";

const map: Box = { left: 0, top: 60, right: 1280, bottom: 860 };

describe("coverOffset (Faza V-3)", () => {
  it("keeps the target in the middle when nothing covers the map", () => {
    expect(coverOffset(map, [])).toEqual([0, 0]);
  });

  it("moves the target left of a details panel along the right edge", () => {
    // a 360 px panel 12 px from the right edge: the free part is 0–908, its middle at 454
    expect(coverOffset(map, [{ left: 908, top: 72, right: 1268, bottom: 700 }])).toEqual([454 - 640, 0]);
  });

  it("takes both side panels into account on a computer", () => {
    const side = { left: 12, top: 72, right: 352, bottom: 800 };
    const details = { left: 908, top: 72, right: 1268, bottom: 700 };
    expect(coverOffset(map, [side, details])).toEqual([(352 + 908) / 2 - 640, 0]);
  });

  it("moves the target above a sheet along the bottom on a phone", () => {
    const phone: Box = { left: 0, top: 56, right: 390, bottom: 790 };
    // the sheet covers from 420 down: the free part is 56–420, its middle at 238; the map's at 423
    expect(coverOffset(phone, [{ left: 0, top: 420, right: 390, bottom: 790 }])).toEqual([0, 238 - 423]);
  });

  it("ignores a cover that is hidden or beside the map", () => {
    expect(coverOffset(map, [{ left: 0, top: 0, right: 0, bottom: 0 }])).toEqual([0, 0]);
    expect(coverOffset(map, [{ left: 0, top: 900, right: 1280, bottom: 1200 }])).toEqual([0, 0]);
  });

  it("gives up when almost nothing of the map is left in view", () => {
    const phone: Box = { left: 0, top: 56, right: 390, bottom: 790 };
    expect(coverOffset(phone, [{ left: 0, top: 120, right: 390, bottom: 790 }])).toEqual([0, 0]);
  });
});

describe("freeArea", () => {
  it("is the whole map when nothing covers it", () => {
    expect(freeArea(map, [])).toEqual({ offset: [0, 0], width: 1280, height: 800 });
  });

  it("is the part above a phone's sheet, with its size", () => {
    const phone: Box = { left: 0, top: 56, right: 390, bottom: 790 };
    expect(freeArea(phone, [{ left: 0, top: 420, right: 390, bottom: 790 }])).toEqual({
      offset: [0, 238 - 423],
      width: 390,
      height: 364,
    });
  });

  it("ends above the row of buttons along the bottom, which hid a story's southernmost name", () => {
    const side = { left: 12, top: 72, right: 352, bottom: 800 };
    const foot = { left: 364, top: 680, right: 980, bottom: 780 };
    expect(freeArea(map, [side], [foot])).toEqual({
      offset: [(352 + 1280) / 2 - 640, (60 + 680) / 2 - 460],
      width: 928,
      height: 620,
    });
  });

  it("takes the higher of a phone's sheet and the row, and leaves out a row in the upper half", () => {
    const phone: Box = { left: 0, top: 56, right: 390, bottom: 790 };
    const sheet = { left: 0, top: 520, right: 390, bottom: 790 };
    const above = freeArea(phone, [sheet]);
    expect(freeArea(phone, [sheet], [{ left: 0, top: 700, right: 390, bottom: 790 }])).toEqual(above);
    expect(freeArea(phone, [sheet], [{ left: 0, top: 66, right: 390, bottom: 790 }])).toEqual(above);
    expect(freeArea(phone, [sheet], [{ left: 0, top: 0, right: 0, bottom: 0 }])).toEqual(above);
  });

  it("is the whole map when too little is left, so a fit never works on a sliver", () => {
    const phone: Box = { left: 0, top: 56, right: 390, bottom: 790 };
    expect(freeArea(phone, [{ left: 0, top: 120, right: 390, bottom: 790 }])).toEqual({
      offset: [0, 0],
      width: 390,
      height: 734,
    });
  });
});
