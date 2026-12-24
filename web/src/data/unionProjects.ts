/**
 * Projects of common and mutual interest (Faza U, step U-2; pipeline/src/energymap/union.py): the EU's Union
 * list of PCIs and PMIs that touch the map's countries, a small product of the OSM build listed in
 * current.json as `unionProjects`.
 *
 * The list names projects by their end points, not by a route: a line is drawn as a straight line between the
 * substations it connects, a storage project as one point. The texts say so ("schematic, not the route"),
 * and a project the list does not place precisely enough is kept out of the map with its reason.
 */
import type { Feature, FeatureCollection, LineString, MultiLineString, Point } from "geojson";
import { z } from "zod";

const Position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

export const UNION_KINDS = ["interconnector", "internal_line", "storage", "smart_grid"] as const;
export type UnionKind = (typeof UNION_KINDS)[number];

const Geometry = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Point"), coordinates: Position }),
  z.object({ type: z.literal("LineString"), coordinates: z.array(Position).min(2) }),
  z.object({ type: z.literal("MultiLineString"), coordinates: z.array(z.array(Position).min(2)).min(1) }),
]);

const Project = z.object({
  code: z.string().regex(/^\d{1,2}\.\d{1,2}(\.\d{1,2})?$/),
  list: z.enum(["PCI", "PMI"]),
  name: z.string().min(1),
  /** the act's Croatian text; builds before step U-3 have neither this nor the two fields below */
  nameHr: z.string().min(1).optional(),
  knownAs: z.string().nullable(),
  knownAsHr: z.string().nullable().optional(),
  kind: z.enum(UNION_KINDS),
  countries: z.array(z.string()).min(1),
  geometry: Geometry.nullable(),
  places: z.array(z.object({ name: z.string(), country: z.string(), ref: z.string() })),
  notDrawn: z.string().nullable(),
  notDrawnHr: z.string().nullable().optional(),
});
export type UnionProject = z.infer<typeof Project>;

export const UnionProjectsSchema = z.object({
  version: z.literal(1),
  source: z.string(),
  act: z.string().min(1),
  /** shown as a link in the legend, so only https is accepted */
  actUrl: z.url({ protocol: /^https$/ }),
  reviewed: z.string(),
  retrievedAt: z.string(),
  license: z.string(),
  locationLicenses: z.record(z.string(), z.string()),
  projects: z.array(Project),
});
export type UnionProjects = z.infer<typeof UnionProjectsSchema>;

/** What the map's tooltip reads from a project; arrays are not kept by MapLibre's properties, so joined. */
export interface UnionFeatureProperties {
  union: true;
  code: string;
  list: "PCI" | "PMI";
  name: string;
  nameHr?: string;
  knownAs?: string;
  knownAsHr?: string;
  kind: UnionKind;
  countries: string;
}

/** The projects drawn on the map; those without a geometry stay in the document with their reason. */
export function unionFeatures(
  doc: UnionProjects,
): FeatureCollection<Point | LineString | MultiLineString, UnionFeatureProperties> {
  const features: Feature<Point | LineString | MultiLineString, UnionFeatureProperties>[] = [];
  for (const project of doc.projects) {
    if (project.geometry === null) continue;
    features.push({
      type: "Feature",
      id: `eu:${project.code}`,
      geometry: project.geometry,
      properties: {
        union: true,
        code: project.code,
        list: project.list,
        name: project.name,
        ...(project.nameHr === undefined ? {} : { nameHr: project.nameHr }),
        ...(project.knownAs === null ? {} : { knownAs: project.knownAs }),
        ...(project.knownAsHr ? { knownAsHr: project.knownAsHr } : {}),
        kind: project.kind,
        countries: project.countries.join(", "),
      },
    });
  }
  return { type: "FeatureCollection", features };
}

/** Whether the document has the names the page "Planirani projekti" is written with (seo/unionPages.ts). */
export const hasCroatianNames = (doc: UnionProjects): boolean =>
  doc.projects.length > 0 && doc.projects.every((project) => project.nameHr !== undefined);

/** How many of the list's projects are on the map, and how many it holds in all. */
export function unionCounts(doc: UnionProjects): { drawn: number; total: number } {
  return {
    drawn: doc.projects.filter((project) => project.geometry !== null).length,
    total: doc.projects.length,
  };
}
