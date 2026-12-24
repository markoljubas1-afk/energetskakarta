/**
 * Installed generation capacity per source, by country and year (pipeline/src/energymap/entsoe/installed.py):
 * what the transmission operators report to the ENTSO-E Transparency Platform (A68, "installed capacity per
 * production type"), joined into the map's technologies.
 *
 * A year's figure is the capacity at the start of that year: the platform publishes it for the year ahead,
 * so in December some countries already have the next year, which the pages show once it begins
 * (`startedYears`). What it counts is the operator's: some report
 * small rooftop plants, some do not (Italy's solar is a third of Eurostat's), which is why the static pages
 * set solar and wind against Eurostat (seo/installed.ts). Slovenia's nuclear is the
 * whole of Krško, half of which is Croatia's.
 */
import { z } from "zod";

import { TECHNOLOGIES, type Technology } from "../domain";
import { zagrebDay } from "./occasions";
import { countryList, countryRecord } from "./scope";

const YearSchema = z.object({
  year: z.number().int(),
  total: z.number().positive(),
  /** MW per technology; a technology the country does not have is absent */
  mw: z.partialRecord(z.enum(TECHNOLOGIES), z.number().positive()),
});
export type InstalledYear = z.infer<typeof YearSchema>;

/**
 * Units the platform counts in two countries' capacity (Faza AX, decision 3 (a)): TE Kosovo A and B, in
 * Serbia's lignite in every year and in Kosovo's in the years Kosovo reports. Each country's figure stays as
 * published; the pages say where the units are counted twice.
 */
const OverlapSchema = z.object({
  countries: z.tuple([z.string(), z.string()]),
  technology: z.enum(TECHNOLOGIES),
  mw: z.number().positive(),
  /** the units with their MW, as the pipeline names them ("TE Kosovo A (610 MW)") */
  units: z.array(z.string()).min(1),
  evidence: z.string(),
  /** the years both countries count the units in */
  years: z.array(z.number().int()).min(1),
});
export type Overlap = z.infer<typeof OverlapSchema>;

export const InstalledSchema = z.object({
  version: z.literal(1),
  source: z.string(),
  sourceUrl: z.url(),
  license: z.string(),
  documentType: z.literal("A68"),
  retrievedAt: z.string(),
  /** the latest year every country has, except those in `behind` */
  year: z.number().int(),
  /** countries whose latest year is two or more years before `year`: shown with their own latest year */
  behind: countryList(),
  overlaps: z.array(OverlapSchema),
  /** country → its years, ascending */
  countries: countryRecord(z.array(YearSchema).min(1)),
  contentHash: z.string(),
});
export type Installed = z.infer<typeof InstalledSchema>;

export const INSTALLED_KEY = "energy/capacity.json";

/**
 * The document without the years that have not begun. In December a page would otherwise say what "was"
 * installed at the start of next year, for some countries only. The pages are rebuilt every day, so the new
 * year appears on 1 January; a country whose years are all still to come is left out until then.
 */
export function startedYears(doc: Installed, now: Date): Installed {
  const { year: current } = zagrebDay(now);
  const countries = Object.fromEntries(
    Object.entries(doc.countries)
      .map(([code, years]) => [code, years.filter((each) => each.year <= current)] as const)
      .filter(([, years]) => years.length > 0),
  );
  return { ...doc, year: Math.min(doc.year, current), countries };
}

/** How many years back the growth of a source is measured. */
export const GROWTH_YEARS = 5;

export interface InstalledSource {
  tech: Technology;
  mw: number;
  /** the same source GROWTH_YEARS earlier: 0 when the country had none then, null when that year is unknown */
  before: number | null;
}

export interface InstalledCountry {
  /** the latest year the country has */
  latest: InstalledYear;
  /** the year GROWTH_YEARS before it, when the country has it */
  earlier: InstalledYear | null;
  /** the latest year's sources, the largest first */
  sources: InstalledSource[];
  /** every year, the newest first */
  years: InstalledYear[];
}

/** One country's capacity for a page; null when the document has none for it. */
export function installedCountry(doc: Installed, code: string): InstalledCountry | null {
  const years = doc.countries[code];
  const latest = years?.at(-1);
  if (!years || !latest) return null;
  const earlier = years.find((each) => each.year === latest.year - GROWTH_YEARS) ?? null;
  const sources = TECHNOLOGIES.flatMap((tech) => {
    const mw = latest.mw[tech];
    return mw === undefined ? [] : [{ tech, mw, before: earlier ? (earlier.mw[tech] ?? 0) : null }];
  }).sort((a, b) => b.mw - a.mw);
  return { latest, earlier, sources, years: [...years].reverse() };
}
