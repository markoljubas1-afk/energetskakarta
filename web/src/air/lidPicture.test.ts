import { describe, expect, it } from "vitest";

import { chimneys, LID, lidPanels, lidSize, smoke, withAlpha } from "./lidPicture";

const words = {
  windy: "Vjetrovit dan",
  calm: "Hladna mirna noć",
  top: "vrh",
  lid: "poklopac",
  schematic: "shema",
  sources: "izvori",
};

describe("the boundary layer drawing", () => {
  it("puts the windy day's deep layer beside the calm night's shallow one under its lid, side by side", () => {
    const [windy, calm] = lidPanels(words);
    expect(windy).toMatchObject({ left: 0, top: LID.deepTop, lid: false, title: "Vjetrovit dan" });
    expect(calm).toMatchObject({ top: LID.shallowTop, lid: true, title: "Hladna mirna noć" });
    expect(windy.width + LID.gap + calm.width).toBe(LID.width);
    expect(windy.top).toBeLessThan(calm.top);
  });

  it("stacks the panels on a narrow page, the night under the day, each as wide as the drawing", () => {
    const [windy, calm] = lidPanels(words, "column");
    const size = lidSize("column");
    expect(windy).toMatchObject({ left: 0, y: 0, width: size.width });
    expect(calm).toMatchObject({ left: 0, width: size.width, lid: true });
    // the night starts below the day's ground and ends above the note
    expect(calm.y).toBeGreaterThan(LID.ground);
    expect(calm.y + LID.ground).toBeLessThan(size.height - 36);
    // side by side, nothing moves down and the size is the picture's
    expect(lidPanels(words).map((panel) => panel.y)).toEqual([0, 0]);
    expect(lidSize("row")).toEqual({ width: LID.width, height: LID.height });
  });

  it("keeps every chimney and every puff of smoke inside its panel and under its layer's top", () => {
    for (const [index, panel] of lidPanels(words).entries()) {
      for (const chimney of chimneys(panel)) {
        expect(chimney.x).toBeGreaterThan(panel.left);
        expect(chimney.x).toBeLessThan(panel.left + panel.width);
      }
      const puffs = smoke(panel, 7 + index);
      expect(puffs).toHaveLength(LID.smoke);
      for (const puff of puffs) {
        expect(puff.x).toBeGreaterThanOrEqual(panel.left);
        expect(puff.x).toBeLessThanOrEqual(panel.left + panel.width);
        expect(puff.y).toBeGreaterThan(panel.top);
        expect(puff.y).toBeLessThan(LID.ground);
      }
    }
  });

  it("draws the same smoke every time, so a picture never changes by chance", () => {
    const [panel] = lidPanels(words);
    expect(smoke(panel, 7)).toEqual(smoke(panel, 7));
    expect(smoke(panel, 7)).not.toEqual(smoke(panel, 8));
  });

  it("writes a colour at an opacity", () => {
    expect(withAlpha("#F47230", 0.28)).toBe("rgba(244, 114, 48, 0.28)");
  });
});
