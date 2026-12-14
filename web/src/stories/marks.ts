/**
 * Marks of a guided story: a place where something happened, with a short label ("Tripped 12:09"). Like the
 * rest of a story they point at places, never at objects by id: the place of a fault stays where it was
 * whatever the next build does to the line drawn through it.
 *
 * A mark of the current moment pulses; a mark of an earlier step (`past`) stays, quiet, so the reader sees
 * what has piled up.
 */
import type { Feature, FeatureCollection, Point } from "geojson";

import type { Lang } from "../state/url";

export interface StoryMark {
  lng: number;
  lat: number;
  label: Record<Lang, string>;
  /** happened in an earlier step: drawn quiet, without the pulse */
  past?: true;
}

export interface MarkProperties {
  label: string;
  past: boolean;
}

/** The marks of a step as map features in the reader's language; no marks, no features. */
export function marksToFeatures(
  marks: readonly StoryMark[],
  lang: Lang,
): FeatureCollection<Point, MarkProperties> {
  return {
    type: "FeatureCollection",
    features: marks.map((mark): Feature<Point, MarkProperties> => ({
      type: "Feature",
      properties: { label: mark.label[lang], past: mark.past === true },
      geometry: { type: "Point", coordinates: [mark.lng, mark.lat] },
    })),
  };
}

/** One swell of the ring around a current mark, repeated while the step is open. */
export const MARK_PULSE_MS = 1600;
/** the ring at rest hugs the mark; at the end of a swell it has grown this much and faded out */
export const MARK_RING_RADIUS = 8;
const MARK_RING_GROWTH = 14;

/** The ring `elapsed` ms after the step opened: it grows from the mark and fades as it grows. */
export function markPulse(elapsed: number): { radius: number; opacity: number } {
  const t = (((elapsed % MARK_PULSE_MS) + MARK_PULSE_MS) % MARK_PULSE_MS) / MARK_PULSE_MS;
  const round = (value: number): number => Math.round(value * 100) / 100;
  return { radius: round(MARK_RING_RADIUS + MARK_RING_GROWTH * t), opacity: round(0.9 * (1 - t)) };
}

/** The ring of a reader who asked for less motion, and of every mark before the map moves it: at rest. */
export const MARK_RING_AT_REST = { radius: MARK_RING_RADIUS + 4, opacity: 0.6 } as const;
