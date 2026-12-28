import type { Map as MapLibreMap } from "maplibre-gl";
import { describe, expect, it, vi } from "vitest";

import { OIL_KINDS } from "../data/oilSites";
import { TECHNOLOGIES } from "../domain";
import { OIL_MARKS, oilMarkId } from "./oilMarks";
import {
  distanceField,
  HATCH_PIXELS,
  hatchImage,
  MARK_SPACE_IMAGE,
  MARK_SPACE_PIXELS,
  markSpaceImage,
  plantSignImage,
  provideImages,
  SIGN_PREFIX,
  SIGNS,
  signId,
} from "./plantIcons";
import { PRICE_NONE_HATCH } from "./sources";

describe("signs of plant types", () => {
  it("has a sign for every type, each with at least one part, named as the style asks", () => {
    for (const technology of TECHNOLOGIES) {
      expect(SIGNS[technology].length).toBeGreaterThan(0);
      expect(signId(technology)).toBe(`${SIGN_PREFIX}${technology}`);
    }
    expect(plantSignImage).toEqual(["concat", SIGN_PREFIX, ["get", "technology"]]);
  });

  it("gives every type its own shape", () => {
    const shapes = TECHNOLOGIES.map((technology) => JSON.stringify(SIGNS[technology]));
    expect(new Set(shapes).size).toBe(TECHNOLOGIES.length);
  });
});

describe("marks of oil terminals and refineries", () => {
  it("gives every kind a full and an empty mark, each a shape of its own", () => {
    const names = OIL_KINDS.flatMap((kind) => [oilMarkId(kind, true), oilMarkId(kind, false)]);
    expect([...OIL_MARKS.keys()]).toEqual(names);
    expect(new Set([...OIL_MARKS.values()].map((parts) => JSON.stringify(parts))).size).toBe(4);
  });
});

describe("the distance field", () => {
  // a 4 × 4 square in the middle of a 12 × 12 image
  const size = 12;
  const alpha = new Uint8ClampedArray(size * size);
  for (let y = 4; y < 8; y++) for (let x = 4; x < 8; x++) alpha[y * size + x] = 255;
  const field = distanceField(alpha, size, 3);
  const at = (x: number, y: number): number => field[4 * (y * size + x) + 3] ?? -1;

  it("puts the edge at 191, inside above it and outside below, falling to nothing beyond the radius", () => {
    // the pixels on either side of the edge are half a pixel from it
    expect(at(4, 5)).toBe(Math.round(255 - 255 * (-0.5 / 3 + 0.25)));
    expect(at(3, 5)).toBe(Math.round(255 - 255 * (0.5 / 3 + 0.25)));
    expect(at(5, 5)).toBeGreaterThan(at(4, 5));
    expect(at(0, 0)).toBe(0);
    expect(at(2, 5)).toBeLessThan(at(3, 5));
  });

  it("writes the same value in every channel", () => {
    const index = 4 * (5 * size + 5);
    expect(new Set(field.slice(index, index + 4)).size).toBe(1);
  });
});

describe("images the style asks for", () => {
  type Resolver = ((id: string) => void) | null;
  const fakeMap = (has: readonly string[] = []) => {
    let resolver: Resolver = null;
    const map = {
      setMissingStyleImageResolver: vi.fn((next: Resolver) => {
        resolver = next;
      }),
      hasImage: vi.fn((id: string) => has.includes(id)),
      addImage: vi.fn(),
    };
    return { map, ask: (id: string) => resolver?.(id), resolver: () => resolver };
  };

  it("gives a mark's room as a clear 28 px image at pixel ratio 1, not a distance field", () => {
    const { map, ask } = fakeMap();
    provideImages(map as unknown as MapLibreMap);
    ask(MARK_SPACE_IMAGE);
    expect(map.addImage).toHaveBeenCalledTimes(1);
    expect(map.addImage).toHaveBeenCalledWith(MARK_SPACE_IMAGE, markSpaceImage(), { pixelRatio: 1 });
    const image = markSpaceImage();
    expect([image.width, image.height]).toEqual([MARK_SPACE_PIXELS, MARK_SPACE_PIXELS]);
    expect(MARK_SPACE_PIXELS).toBe(28);
    expect(image.data.length).toBe(28 * 28 * 4);
    expect(image.data.every((value) => value === 0)).toBe(true);
  });

  it("draws the no-price hatch: thin half-clear stripes that join from tile to tile", () => {
    const { map, ask } = fakeMap();
    provideImages(map as unknown as MapLibreMap);
    ask(PRICE_NONE_HATCH);
    expect(map.addImage).toHaveBeenCalledWith(PRICE_NONE_HATCH, hatchImage(), { pixelRatio: 2 });
    const { width, height, data } = hatchImage();
    expect([width, height]).toEqual([HATCH_PIXELS, HATCH_PIXELS]);
    const alpha = (x: number, y: number): number => data[(y * width + x) * 4 + 3] ?? -1;
    // a stripe pixel is half clear, a gap pixel fully clear
    expect(alpha(0, 0)).toBe(150);
    expect(alpha(8, 0)).toBe(0);
    // the stripe leaving the right edge comes back on the left one row down: no seam between tiles
    expect(alpha(HATCH_PIXELS - 1, 1)).toBe(alpha(0, 0));
  });

  it("adds nothing the map already has, nor an image it does not know", () => {
    const { map, ask } = fakeMap([MARK_SPACE_IMAGE, signId("hydro")]);
    provideImages(map as unknown as MapLibreMap);
    ask(MARK_SPACE_IMAGE);
    ask(signId("hydro"));
    ask("someone-elses-image");
    expect(map.addImage).not.toHaveBeenCalled();
  });

  it("is one resolver for both, and gives it back when stopped", () => {
    const { map, resolver } = fakeMap();
    const stop = provideImages(map as unknown as MapLibreMap);
    expect(map.setMissingStyleImageResolver).toHaveBeenCalledTimes(1);
    expect(resolver()).not.toBeNull();
    stop();
    expect(resolver()).toBeNull();
  });
});
