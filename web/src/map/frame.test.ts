import { describe, expect, it } from "vitest";

import { centerFor, fitZoom, MARK_MARGIN, MAX_ZOOM_OUT } from "./frame";

const margin = MARK_MARGIN;
/** the collapse in "When a line fails": the view and both faults */
const southEast = { lng: 18.5, lat: 42.3 };
const faults = [
  { lng: 19.408, lat: 42.75 },
  { lng: 21.0, lat: 40.602 },
];

/** where a place lands, in px from the middle of the map, at that zoom (Web Mercator, 512 px world) */
function offsetPx(center: { lng: number; lat: number }, place: { lng: number; lat: number }, zoom: number) {
  const scale = (512 * 2 ** zoom) / 360;
  const y = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
  return { x: (place.lng - center.lng) * scale, y: -(y(place.lat) - y(center.lat)) * scale };
}

describe("fitZoom", () => {
  it("keeps the step's zoom on a computer, where both faults already fit", () => {
    // 1440 px wide less a 360 px panel
    expect(fitZoom(southEast, 6.2, faults, { width: 1068, height: 800 }, margin)).toBe(6.2);
  });

  it("goes out on a phone until both faults and their labels are above the story's card", () => {
    // 390 px wide; the card leaves 364 px of map above it
    const free = { width: 390, height: 364 };
    const zoom = fitZoom(southEast, 6.2, faults, free, margin);
    expect(zoom).toBeLessThan(6.2);
    expect(zoom).toBeGreaterThanOrEqual(6.2 - MAX_ZOOM_OUT);
    for (const fault of faults) {
      const { x, y } = offsetPx(southEast, fault, zoom);
      expect(Math.abs(x)).toBeLessThanOrEqual(free.width / 2 - margin.side + 1e-6);
      expect(y).toBeLessThanOrEqual(free.height / 2 - margin.below + 1e-6);
      expect(y).toBeGreaterThanOrEqual(-(free.height / 2 - margin.above) - 1e-6);
    }
    // and no further out than it has to: the furthest fault touches the edge of the room
    const east = offsetPx(southEast, faults[1] ?? southEast, zoom);
    expect(east.x).toBeCloseTo(free.width / 2 - margin.side, 6);
  });

  it("keeps the margin under a place for its label, not above it", () => {
    const north = { lng: 18.5, lat: 43.0 };
    const south = { lng: 18.5, lat: 41.6 };
    const free = { width: 2000, height: 300 };
    // the same distance north and south: the place in the south needs the bigger room for its label
    expect(fitZoom(southEast, 8, [south], free, margin)).toBeLessThan(
      fitZoom(southEast, 8, [north], free, margin),
    );
  });

  it("leaves the zoom alone with nothing to keep in view or a place at the very middle", () => {
    expect(fitZoom(southEast, 6.2, [], { width: 390, height: 364 }, margin)).toBe(6.2);
    expect(fitZoom(southEast, 6.2, [southEast], { width: 390, height: 364 }, margin)).toBe(6.2);
  });

  it("goes no further out than allowed when the map has no room for the margins", () => {
    const zoom = fitZoom(southEast, 6.2, faults, { width: 100, height: 40 }, margin);
    expect(zoom).toBe(6.2 - MAX_ZOOM_OUT);
    expect(Number.isFinite(zoom)).toBe(true);
  });
});

describe("centerFor", () => {
  it("is the place itself with no offset", () => {
    const center = centerFor(southEast, 4.9, [0, 0]);
    expect(center.lng).toBeCloseTo(southEast.lng, 9);
    expect(center.lat).toBeCloseTo(southEast.lat, 9);
  });

  it("puts the place that many px from the middle at the zoom the flight ends at", () => {
    // a phone: the place 110 px above the middle, in the part of the map above the story's card
    const zoom = 4.9;
    const center = centerFor(southEast, zoom, [0, -110]);
    const { x, y } = offsetPx(center, southEast, zoom);
    expect(x).toBeCloseTo(0, 6);
    expect(y).toBeCloseTo(-110, 6);
    // the place above the middle: the middle is south of it
    expect(center.lat).toBeLessThan(southEast.lat);
  });

  it("moves left and right as well", () => {
    const { x } = offsetPx(centerFor(southEast, 6.2, [-12, 0]), southEast, 6.2);
    expect(x).toBeCloseTo(-12, 6);
  });
});
