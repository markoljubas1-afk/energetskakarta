import { describe, expect, it } from "vitest";
import { shownLabels, type LabelBox } from "./labelCollision";

const box = (
  key: string,
  priority: number,
  left: number,
  top: number,
  width = 60,
  height = 28,
): LabelBox => ({
  key,
  priority,
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe("shownLabels", () => {
  it("shows every label when none overlaps", () => {
    const boxes = [box("a", 0, 0, 0), box("b", 0, 100, 0), box("c", 1, 0, 100)];
    expect(shownLabels(boxes)).toEqual(new Set(["a", "b", "c"]));
  });

  it("keeps the label that comes first and hides the one lying on it", () => {
    const boxes = [box("flow-ME-AL", 2, 10, 10), box("price-ME", 0, 30, 20)];
    expect(shownLabels(boxes)).toEqual(new Set(["price-ME"]));
  });

  it("keeps a gap between two shown labels, so touching outlines count as an overlap", () => {
    // b starts 2 px right of a: inside the 3 px gap
    expect(shownLabels([box("a", 0, 0, 0), box("b", 1, 62, 0)])).toEqual(new Set(["a"]));
    expect(shownLabels([box("a", 0, 0, 0), box("b", 1, 64, 0)])).toEqual(new Set(["a", "b"]));
    expect(shownLabels([box("a", 0, 0, 0), box("b", 1, 62, 0)], 0)).toEqual(new Set(["a", "b"]));
  });

  it("does not let a hidden label hide others: only shown ones take room", () => {
    // b loses to a; c overlaps b only, so it stays
    const boxes = [box("a", 0, 0, 0), box("b", 1, 40, 0), box("c", 2, 90, 0)];
    expect(shownLabels(boxes)).toEqual(new Set(["a", "c"]));
  });

  it("breaks a tie by key, whatever order the labels come in", () => {
    const one = [box("flow-RS-XK", 2, 0, 0), box("flow-AL-XK", 2, 10, 0)];
    expect(shownLabels(one)).toEqual(new Set(["flow-AL-XK"]));
    expect(shownLabels([...one].reverse())).toEqual(new Set(["flow-AL-XK"]));
  });

  it("shows nothing for no labels", () => {
    expect(shownLabels([]).size).toBe(0);
  });
});
