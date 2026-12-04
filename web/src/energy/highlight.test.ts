import { describe, expect, it } from "vitest";

import { NOT_CHOSEN_ALPHA, ringArcs, ringPartAt } from "../share/ring";
import { emphasis, nextChoice } from "./highlight";
import { ringLayout, rowAt } from "./RingChart";

describe("choosing by a click", () => {
  it("chooses what was clicked, and clears on the same thing or on nothing", () => {
    expect(nextChoice(null, 3)).toBe(3);
    expect(nextChoice(3, 5)).toBe(5);
    expect(nextChoice(5, 5)).toBeNull();
    expect(nextChoice(5, null)).toBeNull();
    expect(nextChoice(null, null)).toBeNull();
  });

  it("draws everything fully until something is chosen, then fades the rest", () => {
    expect(emphasis(0, null)).toBe(1);
    expect(emphasis(2, 2)).toBe(1);
    expect(emphasis(1, 2)).toBe(NOT_CHOSEN_ALPHA);
    expect(NOT_CHOSEN_ALPHA).toBeLessThan(0.5);
  });
});

describe("the part of the ring under a point", () => {
  const centre = { x: 100, y: 100 };
  const radius = { outer: 80, inner: 50 };
  // a quarter, nothing, three quarters: arcs from 12 to 3 o'clock, then round to 12
  const parts = [
    { share: 1, colour: "a" },
    { share: 0, colour: "none" },
    { share: 3, colour: "b" },
  ];

  it("keeps each arc's place in the list, past parts without weight", () => {
    expect(ringArcs(parts).map((arc) => arc.index)).toEqual([0, 2]);
  });

  it("finds the part by angle, inside the band of the ring", () => {
    // upper right (between 12 and 3 o'clock) is the first part
    expect(ringPartAt({ x: 145, y: 55 }, centre, radius, parts)).toBe(0);
    // lower right, lower left and upper left are the third
    expect(ringPartAt({ x: 145, y: 145 }, centre, radius, parts)).toBe(2);
    expect(ringPartAt({ x: 55, y: 55 }, centre, radius, parts)).toBe(2);
    // straight up, at the start of the circle
    expect(ringPartAt({ x: 100, y: 35 }, centre, radius, parts)).toBe(0);
  });

  it("finds nothing in the hole or outside the ring, but counts the room a chosen part stands out into", () => {
    expect(ringPartAt(centre, centre, radius, parts)).toBeNull();
    expect(ringPartAt({ x: 100, y: 100 - 45 }, centre, radius, parts)).toBeNull();
    expect(ringPartAt({ x: 100 + 84, y: 100 }, centre, radius, parts)).toBe(2);
    expect(ringPartAt({ x: 100 + 90, y: 100 }, centre, radius, parts)).toBeNull();
    expect(ringPartAt({ x: 150, y: 100 }, centre, radius, [{ share: 0, colour: "a" }])).toBeNull();
  });
});

describe("the source under a point of the ring card", () => {
  const rows = [{ share: 0.6 }, { share: 0.4 }, { share: 0 }];

  it("finds a source by its part of the ring", () => {
    const layout = ringLayout(640, rows.length);
    // just right of twelve o'clock is the first source
    const top = {
      x: layout.centre.x + 5,
      y: layout.centre.y - (layout.radius.outer + layout.radius.inner) / 2,
    };
    expect(rowAt(layout, rows, top)).toBe(0);
    expect(rowAt(layout, rows, layout.centre)).toBeNull();
  });

  it("finds a source by its line of the legend, beside the ring and under it", () => {
    for (const width of [640, 360]) {
      const layout = ringLayout(width, rows.length);
      const line = (at: number) => ({
        x: layout.legend.x + 40,
        y: layout.legend.y + at * layout.legend.row - 4,
      });
      expect(rowAt(layout, rows, line(0))).toBe(0);
      expect(rowAt(layout, rows, line(1))).toBe(1);
      // a source without a share has no part to stand out
      expect(rowAt(layout, rows, line(2))).toBeNull();
      // below the last line, and beyond the legend's right edge
      expect(rowAt(layout, rows, line(4))).toBeNull();
      expect(rowAt(layout, rows, { x: layout.legend.right + 4, y: line(0).y })).toBeNull();
    }
  });
});
