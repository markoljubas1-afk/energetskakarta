import { expect, it } from "vitest";

import { stripes } from "./stripes";

it("joins neighbours of a band, and leaves a missing value without a stripe", () => {
  const half = (value: number): number => (value > 5 ? 1 : 0);
  expect(stripes([1, 2, null, 9, 3], half, 2)).toEqual(["M0 0h2v10H0zM4 0h1v10H4z", "M3 0h1v10H3z"]);
  expect(stripes([], half, 2)).toEqual(["", ""]);
});
