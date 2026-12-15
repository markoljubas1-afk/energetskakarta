import { describe, expect, it } from "vitest";

import { marksInView, marksToFeatures, type StoryMark } from "./marks";

const first: StoryMark = {
  lng: 19.4,
  lat: 42.75,
  label: { hr: "Ispad 12:09", en: "Tripped 12:09" },
  past: true,
};
const second: StoryMark = { lng: 21, lat: 40.6, label: { hr: "Ispad 12:21", en: "Tripped 12:21" } };

describe("story marks", () => {
  it("become points in the reader's language, past or current", () => {
    const hr = marksToFeatures([first, second], "hr");
    expect(hr.features.map((f) => f.geometry.coordinates)).toEqual([
      [19.4, 42.75],
      [21, 40.6],
    ]);
    expect(hr.features.map((f) => f.properties)).toEqual([
      { label: "Ispad 12:09", past: true },
      { label: "Ispad 12:21", past: false },
    ]);
    expect(marksToFeatures([second], "en").features[0]?.properties.label).toBe("Tripped 12:21");
  });

  it("give an empty collection for a step without marks", () => {
    expect(marksToFeatures([], "hr")).toEqual({ type: "FeatureCollection", features: [] });
  });
});

describe("marksInView", () => {
  it("keeps the current marks in view, not the earlier ones", () => {
    expect(marksInView([first, second])).toEqual([second]);
  });

  it("keeps all in view when every mark is of an earlier step", () => {
    const both = [first, { ...second, past: true as const }];
    expect(marksInView(both)).toEqual(both);
  });

  it("has nothing to keep without marks", () => {
    expect(marksInView([])).toEqual([]);
  });
});
