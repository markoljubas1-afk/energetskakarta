import { describe, expect, it } from "vitest";

import { MARK_PULSE_MS, MARK_RING_RADIUS, marksToFeatures, markPulse, type StoryMark } from "./marks";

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

  it("pulse: the ring grows from the mark and fades out, then starts again", () => {
    expect(markPulse(0)).toEqual({ radius: MARK_RING_RADIUS, opacity: 0.9 });
    const late = markPulse(MARK_PULSE_MS * 0.9);
    expect(late.radius).toBeGreaterThan(MARK_RING_RADIUS + 10);
    expect(late.opacity).toBeLessThan(0.1);
    expect(markPulse(MARK_PULSE_MS * 3)).toEqual(markPulse(0));
    expect(markPulse(MARK_PULSE_MS * 2.5)).toEqual(markPulse(MARK_PULSE_MS / 2));
  });
});
