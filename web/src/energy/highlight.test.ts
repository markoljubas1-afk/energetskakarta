import { describe, expect, it } from "vitest";

import { NOT_CHOSEN_ALPHA, ringArcs, ringPartAt } from "../share/ring";
import { bareDot, emphasis, labelWeight, LONE_DOT, MARK_DOT, nextChoice } from "./highlight";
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

describe("dots on a line drawn without dots", () => {
  // the worst week in Slavonski Brod: 30 December measured, 31 December not
  const week = [46.0, null, 57.9, 46.0, 63.1, 86.9, 44.7, 130.8, 188.7, 518.8];

  it("gives a value with nothing either side a dot, so it is not lost", () => {
    expect(bareDot(week, 0, null)).toBe(LONE_DOT);
    expect(bareDot([null, 4, null], 1, null)).toBe(LONE_DOT);
    expect(bareDot([7], 0, null)).toBe(LONE_DOT);
  });

  it("draws no dot where the line already shows the value, and none on a missing value", () => {
    expect(bareDot(week, 2, null)).toBe(0);
    expect(bareDot(week, 9, null)).toBe(0);
    expect(bareDot(week, 1, null)).toBe(0);
    expect(bareDot(week, 1, 1)).toBe(0);
  });

  it("marks the chosen value with a larger dot", () => {
    expect(bareDot(week, 9, 9)).toBe(MARK_DOT);
    expect(bareDot(week, 0, 0)).toBe(MARK_DOT);
  });
});

describe("the columns a chart marks", () => {
  it("have bold labels; the others, and every label when nothing is marked, are as they were", () => {
    expect([0, 1, 2, 3].map((index) => labelWeight(index, [1, 3]))).toEqual([
      "normal",
      "bold",
      "normal",
      "bold",
    ]);
    expect(labelWeight(0, [])).toBe("normal");
  });
});
