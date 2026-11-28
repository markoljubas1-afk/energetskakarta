/**
 * Simplified country outlines published with every build (pipeline products.outlines), for the small maps of
 * the static pages (D4-B). Read only by the prerender, never by the browser.
 */
import { z } from "zod";

const Point = z.tuple([z.number(), z.number()]);

export const OutlinesSchema = z.object({
  version: z.literal(1),
  source: z.string(),
  toleranceDeg: z.number().positive(),
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  scope: z.array(z.string()),
  /** each country a list of polygons, each its outer ring of [lon, lat], closed */
  countries: z.record(z.string(), z.array(z.array(Point).min(4))),
});
export type Outlines = z.infer<typeof OutlinesSchema>;
