/**
 * Marks of a guided story: a place where something happened, with a short label ("Tripped 12:09"). Like the
 * rest of a story they point at places, never at objects by id: the place of a fault stays where it was
 * whatever the next build does to the line drawn through it.
 *
 * A mark of the current moment has a ring that swells (map/MapView.tsx, by CSS); a mark of an earlier step
 * (`past`) stays with a quiet ring, so the reader sees what has piled up.
 */
import type { Feature, FeatureCollection, Point } from "geojson";

import type { Lang } from "../state/url";

export interface StoryMark {
  lng: number;
  lat: number;
  label: Record<Lang, string>;
  /** happened in an earlier step: drawn quiet, without the pulse */
  past?: true;
  /**
   * a place the step names, where nothing went wrong: only its name, under the disc a layer already draws
   * there, with no red dot and no ring (those say "fault")
   */
  place?: true;
}

export interface MarkProperties {
  label: string;
  past: boolean;
  /** present only on a named place (StoryMark.place) */
  place?: true;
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
      properties: {
        label: mark.label[lang],
        past: mark.past === true,
        ...(mark.place ? { place: true as const } : {}),
      },
      geometry: { type: "Point", coordinates: [mark.lng, mark.lat] },
    })),
  };
}

/**
 * The marks a step is about, which the map keeps in view (map/frame.ts): the current ones; when all are of
 * earlier steps (the collapse after both faults), all of them. An earlier mark may fall off the screen while
 * the map shows the next one.
 */
export function marksInView(marks: readonly StoryMark[]): readonly StoryMark[] {
  const current = marks.filter((mark) => mark.past !== true);
  return current.length > 0 ? current : marks;
}
