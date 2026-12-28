/**
 * Larger oil terminals and refineries (pipeline/src/energymap/oil_sites.py): a hand-kept list, a small product
 * of the OSM build named in current.json as `oilSites`. Every site names where it was read; a capacity is there
 * only when the operator, a public body or an industry association states one, and is otherwise "not known".
 *
 * A terminal holds cubic metres, a refinery processes tonnes a year (or barrels a day, where its source counts
 * so). The two are never added or compared, and one figure for several terminals stays with their group.
 */
import type { FeatureCollection, Point } from "geojson";
import { z } from "zod";

import { SCOPE_COUNTRIES } from "../domain";
import type { I18n } from "../i18n";

export const OIL_KINDS = ["terminal", "refinery"] as const;
export type OilKind = (typeof OIL_KINDS)[number];
export const OIL_STATUSES = ["operating", "stopped", "converting"] as const;
export type OilStatus = (typeof OIL_STATUSES)[number];

/** shown as links, so only https is accepted */
const Link = z.url({ protocol: /^https$/ });
const Stored = {
  crudeM3: z.number().positive().optional(),
  productsM3: z.number().positive().optional(),
  qualifier: z.enum(["at_least", "about"]).optional(),
  capacitySource: Link.optional(),
};

const Group = z.object({ id: z.string().min(1), name: z.string().min(1), ...Stored });
export type OilGroup = z.infer<typeof Group>;

const Site = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(OIL_KINDS),
  status: z.enum(OIL_STATUSES),
  operator: z.string().optional(),
  country: z.enum(SCOPE_COUNTRIES),
  location: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  osm: z.string().regex(/^(way|relation)\/\d+$/),
  group: z.string().optional(),
  ...Stored,
  processingMt: z.number().positive().optional(),
  processingBarrelsPerDay: z.number().positive().optional(),
  noteHr: z.string().optional(),
  noteEn: z.string().optional(),
  source: Link,
  checked: z.string(),
});
export type OilSite = z.infer<typeof Site>;

export const OilSitesSchema = z.object({
  version: z.literal(1),
  source: z.string(),
  license: z.string(),
  checked: z.string(),
  groups: z.array(Group),
  sites: z.array(Site).min(1),
});
export type OilSites = z.infer<typeof OilSitesSchema>;

export interface OilFeatureProperties {
  id: string;
  kind: OilKind;
  operating: boolean;
}

export function oilFeatures(doc: OilSites): FeatureCollection<Point, OilFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: doc.sites.map((site) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: site.location },
      properties: { id: site.id, kind: site.kind, operating: site.status === "operating" },
    })),
  };
}

export const oilGroupOf = (doc: OilSites, site: OilSite): OilGroup | null =>
  doc.groups.find((group) => group.id === site.group) ?? null;

export const oilNote = (site: OilSite, i18n: I18n): string | null =>
  (i18n.lang === "hr" ? site.noteHr : site.noteEn) ?? null;

/** The capacity in words, in the source's own unit: "više od 3 milijuna tona nafte godišnje"; null if unknown. */
export function oilCapacity(record: OilSite | OilGroup, i18n: I18n): string | null {
  const { t, number } = i18n;
  const parts: string[] = [];
  if (record.crudeM3 !== undefined) parts.push(t("oilCrude", { amount: number(record.crudeM3) }));
  if (record.productsM3 !== undefined) parts.push(t("oilProducts", { amount: number(record.productsM3) }));
  if ("processingMt" in record && record.processingMt !== undefined) {
    parts.push(t("oilProcessing", { amount: number(record.processingMt, 2) }));
  }
  if ("processingBarrelsPerDay" in record && record.processingBarrelsPerDay !== undefined) {
    parts.push(t("oilBarrels", { amount: number(record.processingBarrelsPerDay) }));
  }
  if (parts.length === 0) return null;
  const value = parts.join(t("oilAnd"));
  if (record.qualifier === "at_least") return t("oilAtLeast", { value });
  return record.qualifier === "about" ? t("oilAbout", { value }) : value;
}
