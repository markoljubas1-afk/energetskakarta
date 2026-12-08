/**
 * Five-year projections of capacity and production in three scenarios (pipeline/src/energymap/projections.py,
 * `projections/5y.json`).
 *
 * What it is: a scenario model. Conservative adds half the pace a technology measurably kept over three
 * years, base the whole pace, ambitious the pace and the dated projects on the map. Production is capacity
 * times the measured capacity factor. What it is not: a forecast or a guarantee; hydro is an average year.
 */
import { z } from "zod";

import { SCOPE_COUNTRIES } from "../domain";
import { assetUrl, DataError } from "./current";
import { countryRecord } from "./scope";

export const PROJECTIONS_KEY = "projections/5y.json";
export const PROJECTION_TECHNOLOGIES = ["solar", "wind", "hydro", "battery"] as const;
export type ProjectionTechnology = (typeof PROJECTION_TECHNOLOGIES)[number];
export const PROJECTION_MEASURES = ["mw", "gwh"] as const;
export type ProjectionMeasure = (typeof PROJECTION_MEASURES)[number];
export const SCENARIO_NAMES = ["conservative", "base", "ambitious"] as const;
export type ScenarioName = (typeof SCENARIO_NAMES)[number];

const ScenariosSchema = z
  .object({
    conservative: z.number().nonnegative(),
    base: z.number().nonnegative(),
    ambitious: z.number().nonnegative(),
  })
  .refine((s) => s.conservative <= s.base + 1e-6 && s.base <= s.ambitious + 1e-6, "scenarios out of order");

const SeriesSchema = z
  .object({
    technology: z.enum(PROJECTION_TECHNOLOGIES),
    source: z.enum(["eurostat", "entsoe"]),
    measured: z
      .array(
        z.object({
          year: z.number().int(),
          mw: z.number().nonnegative(),
          gwh: z.number().nonnegative().nullable(),
        }),
      )
      .min(1),
    startYear: z.number().int(),
    trendMw: z.number().nonnegative(),
    factor: z.number().positive().lt(1).nullable(),
    factorYears: z.array(z.number().int()),
    projects: z.object({
      constructionMw: z.number().nonnegative(),
      plannedMw: z.number().nonnegative(),
      lateMw: z.number().nonnegative(),
      count: z.number().int().nonnegative(),
    }),
    years: z
      .array(z.object({ year: z.number().int(), mw: ScenariosSchema, gwh: ScenariosSchema.nullable() }))
      .min(1),
  })
  .refine((s) => s.measured.at(-1)?.year === s.startYear, "the start must be the last measured year")
  .refine(
    (s) => s.years.every((each, i) => each.year === s.startYear + 1 + i),
    "projected years must follow the start",
  );
export type ProjectionSeries = z.infer<typeof SeriesSchema>;

export const ProjectionsSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  /** the five years the model looks at */
  horizon: z.tuple([z.number().int(), z.number().int()]),
  assumptions: z.object({
    trendYears: z.number().int().positive(),
    factorYears: z.number().int().positive(),
    /** scenario → share of the trend, of projects under construction, of planned projects */
    scenarios: z.record(z.enum(SCENARIO_NAMES), z.tuple([z.number(), z.number(), z.number()])),
  }),
  sources: z.array(
    z.object({
      name: z.string(),
      dataset: z.string(),
      url: z.string(),
      license: z.string(),
      updated: z.string().nullable(),
    }),
  ),
  buildId: z.string(),
  countries: countryRecord(z.array(SeriesSchema)),
});
export type Projections = z.infer<typeof ProjectionsSchema>;

/** The published document; null when the bucket has none yet (the job has not run). */
export async function loadProjections(base: URL, signal: AbortSignal): Promise<Projections | null> {
  const response = await fetch(assetUrl(base, PROJECTIONS_KEY), { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new DataError(`projections returned HTTP ${response.status}`);
  return ProjectionsSchema.parse(await response.json());
}

/** The countries' series of one technology: one country's, or every country's that has it ("ALL"). */
export function seriesFor(
  doc: Projections,
  area: string,
  technology: ProjectionTechnology,
): { country: string; series: ProjectionSeries }[] {
  return SCOPE_COUNTRIES.filter((code) => area === "ALL" || area === code).flatMap((country) => {
    const series = doc.countries[country]?.find((each) => each.technology === technology);
    return series ? [{ country, series }] : [];
  });
}

/** Technologies that have a series in the area, in a fixed order. */
export function technologiesIn(doc: Projections, area: string): ProjectionTechnology[] {
  return PROJECTION_TECHNOLOGIES.filter((tech) => seriesFor(doc, area, tech).length > 0);
}

/** Production is there only when every series of the choice has a capacity factor (batteries have none). */
export const hasProduction = (doc: Projections, area: string, technology: ProjectionTechnology): boolean => {
  const found = seriesFor(doc, area, technology);
  return found.length > 0 && found.every(({ series }) => series.factor !== null);
};

export interface ProjectionRows {
  years: number[];
  /** the last year every country of the area has measured; the scenarios start from it */
  start: number;
  measured: (number | null)[];
  conservative: (number | null)[];
  base: (number | null)[];
  ambitious: (number | null)[];
}

const round = (value: number): number => Math.round(value * 10) / 10;

/**
 * The chart's and the table's rows. A year up to the area's start is measured (a sum only when every
 * country measured it); after it each country adds its own measured figure while it still has one (Croatia's
 * hydro is measured to 2023, the others' to 2024) and its scenario after. At the start the scenarios equal
 * the measured figure, so the lines meet. Null where a measured figure is missing.
 */
export function projectionRows(
  doc: Projections,
  area: string,
  technology: ProjectionTechnology,
  measure: ProjectionMeasure,
): ProjectionRows | null {
  const found = seriesFor(doc, area, technology);
  if (found.length === 0 || (measure === "gwh" && !hasProduction(doc, area, technology))) return null;
  const start = Math.min(...found.map(({ series }) => series.startYear));
  const first = Math.max(...found.map(({ series }) => series.measured[0]?.year ?? start));
  const last = doc.horizon[1];
  const years = Array.from(
    { length: last - Math.min(first, start) + 1 },
    (_, i) => Math.min(first, start) + i,
  );

  const measuredOf = (series: ProjectionSeries, year: number): number | null => {
    const row = series.measured.find((each) => each.year === year);
    if (!row) return null;
    return measure === "mw" ? row.mw : row.gwh;
  };
  const scenarioOf = (series: ProjectionSeries, year: number, name: ScenarioName): number | null => {
    if (year <= series.startYear) return measuredOf(series, year);
    const row = series.years.find((each) => each.year === year);
    if (!row) return null;
    const values = measure === "mw" ? row.mw : row.gwh;
    return values ? values[name] : null;
  };
  const sum = (parts: (number | null)[]): number | null =>
    parts.some((part) => part === null)
      ? null
      : round(parts.reduce<number>((total, part) => total + (part ?? 0), 0));

  const rows: ProjectionRows = { years, start, measured: [], conservative: [], base: [], ambitious: [] };
  for (const year of years) {
    rows.measured.push(year <= start ? sum(found.map(({ series }) => measuredOf(series, year))) : null);
    for (const name of SCENARIO_NAMES)
      rows[name].push(year < start ? null : sum(found.map(({ series }) => scenarioOf(series, year, name))));
  }
  return rows;
}

/** The value of a row in a year, or null. */
export function valueIn(rows: ProjectionRows, column: (number | null)[], year: number): number | null {
  const index = rows.years.indexOf(year);
  return index < 0 ? null : (column[index] ?? null);
}
