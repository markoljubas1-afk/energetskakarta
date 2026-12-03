import { describe, expect, it } from "vitest";

import { TECHNOLOGIES } from "../domain";
import { distanceField, plantSignImage, SIGN_PREFIX, SIGNS, signId } from "./plantIcons";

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
