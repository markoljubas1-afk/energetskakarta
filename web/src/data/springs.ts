/**
 * Thermal springs (Faza G, step G-4; pipeline/src/energymap/springs.py): OpenStreetMap's `natural=hot_spring`
 * in the map's countries, a small product of the OSM build listed in current.json as `springs`. Drawn with
 * the geothermal layer, in its GeoJSON source but told apart by the `spring` property, so a spring is never
 * read, coloured or clicked as one of the curated sites.
 *
 * OpenStreetMap also tags cool and mud springs this way, and only a few carry a temperature: the texts say
 * "thermal springs as OpenStreetMap records them" and show a temperature only where one is mapped.
 */
import type { Feature, FeatureCollection, Point, Polygon } from "geojson";
import { z } from "zod";

import { SCOPE_COUNTRIES } from "../domain";

const FIELDS = ["lon", "lat", "country", "name", "temperatureC", "id"] as const;

export const SpringsSchema = z.object({
  version: z.literal(1),
  source: z.string(),
  license: z.string(),
  retrievedAt: z.string().nullable(),
  /** the order of a row's values; a build that changes it is refused rather than read wrongly */
  fields: z.tuple([
    z.literal(FIELDS[0]),
    z.literal(FIELDS[1]),
    z.literal(FIELDS[2]),
    z.literal(FIELDS[3]),
    z.literal(FIELDS[4]),
    z.literal(FIELDS[5]),
  ]),
  springs: z.array(
    z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
      z.string(),
      z.string().nullable(),
      z.number().nullable(),
      z.string(),
    ]),
  ),
});
export type Springs = z.infer<typeof SpringsSchema>;

/** The springs as points of the geothermal source: `spring` sets them apart from the sites. */
export function springFeatures(doc: Springs): Feature<Point>[] {
  return doc.springs.map(([lon, lat, country, name, temperatureC, id]) => ({
    type: "Feature",
    id,
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: {
      spring: true,
      country,
      ...(name === null ? {} : { name }),
      ...(temperatureC === null ? {} : { temperatureC }),
    },
  }));
}

/**
 * The geothermal layer's features with the springs added; the springs alone while the geothermal document
 * is missing or loading, and null when there is neither.
 */
export function withSprings(
  geothermal: FeatureCollection<Polygon | Point> | null,
  springs: Springs | null,
): FeatureCollection<Polygon | Point> | null {
  if (!springs) return geothermal;
  return {
    type: "FeatureCollection",
    features: [...(geothermal?.features ?? []), ...springFeatures(springs)],
  };
}

/** How many springs each country has, most first; ties in the map's order. Countries without any are left out. */
export function springsByCountry(doc: Springs): { country: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const [, , country] of doc.springs) counts.set(country, (counts.get(country) ?? 0) + 1);
  const order = (country: string): number => {
    const at = (SCOPE_COUNTRIES as readonly string[]).indexOf(country);
    return at === -1 ? SCOPE_COUNTRIES.length : at;
  };
  return [...counts]
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count || order(a.country) - order(b.country));
}
