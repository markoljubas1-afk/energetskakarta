/**
 * Geothermal energy by country and year (Faza G, step G-1; pipeline/src/energymap/eurostat/geothermal.py):
 * three official Eurostat figures for each of the map's countries.
 *
 * - electricity: gross production of geothermal plants (`nrg_bal_peh`, GWh);
 * - capacity: their **net** electrical capacity (`nrg_inf_epcrw`, MW), which can differ from the installed
 *   capacity a plant's owner gives;
 * - heat: geothermal heat used directly, the final consumption for energy use (`nrg_bal_c`, TJ). Heat pumps
 *   are not in it, nor is heat that reaches a district network through a heat plant.
 *
 * A country without geothermal energy is an explicit 0 in Eurostat's tables, so a 0 is a figure here too.
 * The countries are compared in `year`; a country two or more years behind (`behind`) has its own last year.
 */
import { z } from "zod";

import { assetUrl, DataError } from "./current";
import { countryList, countryRecord } from "./scope";

const DatasetSchema = z.object({ dataset: z.string(), url: z.url(), updated: z.string().nullable() });

const YearSchema = z.object({
  year: z.number().int(),
  gwh: z.number().nonnegative(),
  mw: z.number().nonnegative(),
  heatTj: z.number().nonnegative(),
  /** Eurostat's flag on each figure ("p" provisional, "e" estimated …), or null */
  generationFlag: z.string().nullable(),
  capacityFlag: z.string().nullable(),
  heatFlag: z.string().nullable(),
});

export const GeothermalStatsSchema = z.object({
  version: z.literal(1),
  source: z.string(),
  license: z.string(),
  generation: DatasetSchema,
  capacity: DatasetSchema,
  heat: DatasetSchema,
  retrievedAt: z.string(),
  /** the latest year every country has all three figures for, except those in `behind` */
  year: z.number().int(),
  /** country → its years with all three figures, ascending */
  countries: countryRecord(z.array(YearSchema).min(1)),
  /** countries whose latest year is two or more years before the newest country's */
  behind: countryList(),
  /** Eurostat's own English words for the flags in use */
  flagLabels: z.record(z.string(), z.string()),
});
export type GeothermalStats = z.infer<typeof GeothermalStatsSchema>;

export const GEOTHERMAL_STATS_KEY = "eurostat/geothermal.json";

/** The figures by country and year; null when the build has none. */
export async function loadGeothermalStats(base: URL, signal: AbortSignal): Promise<GeothermalStats | null> {
  const response = await fetch(assetUrl(base, GEOTHERMAL_STATS_KEY), { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new DataError(`geothermal energy by year returned HTTP ${response.status}`);
  return GeothermalStatsSchema.parse(await response.json());
}

/** Terajoules in gigawatt-hours: 1 GWh is 3.6 TJ. */
export const TJ_PER_GWH = 3.6;

export interface CountryGeothermal {
  country: string;
  year: number;
  /** gross electricity production, GWh */
  gwh: number;
  /** net electrical capacity, MW */
  mw: number;
  /** heat used directly, GWh (from Eurostat's terajoules) */
  heatGwh: number;
  /** shown with its own last year, because its figures end two or more years before the others' */
  behind: boolean;
}

/** Any of the three above zero: the country uses geothermal energy, by Eurostat's figures. */
export const usesGeothermal = (row: CountryGeothermal): boolean =>
  row.gwh > 0 || row.mw > 0 || row.heatGwh > 0;

/** Capacity listed while the plants made nothing that year (Croatia and Austria in 2024). */
export const idleCapacity = (row: CountryGeothermal): boolean => row.mw > 0 && row.gwh === 0;

/**
 * Every country of the document in the year it is compared in (its own last year when behind), most
 * electricity first, then most heat, then most capacity; ties keep the map's order (`countryRecord` keeps it
 * and the sort is stable). Three different quantities, so they are compared one after the other, never added
 * up.
 */
export function geothermalRows(doc: GeothermalStats): CountryGeothermal[] {
  const behind = new Set<string>(doc.behind);
  return Object.entries(doc.countries)
    .flatMap(([country, years]) => {
      const late = behind.has(country);
      const entry = late ? years.at(-1) : years.find((each) => each.year === doc.year);
      return entry
        ? [
            {
              country,
              year: entry.year,
              gwh: entry.gwh,
              mw: entry.mw,
              heatGwh: entry.heatTj / TJ_PER_GWH,
              behind: late,
            },
          ]
        : [];
    })
    .sort((a, b) => b.gwh - a.gwh || b.heatGwh - a.heatGwh || b.mw - a.mw);
}

export interface GeothermalYear {
  year: number;
  gwh: number;
  heatGwh: number;
  /** Eurostat marks the electricity or the heat of that year */
  flagged: boolean;
}

/** A country's electricity and heat year by year, both in GWh, oldest first; empty when it is not there. */
export const geothermalYears = (doc: GeothermalStats, country: string): GeothermalYear[] =>
  (Object.entries(doc.countries).find(([code]) => code === country)?.[1] ?? []).map((each) => ({
    year: each.year,
    gwh: each.gwh,
    heatGwh: each.heatTj / TJ_PER_GWH,
    flagged: each.generationFlag !== null || each.heatFlag !== null,
  }));

/** Fewer years than this are not a series worth a chart. */
export const LEAST_YEARS = 3;

/** How a country's geothermal energy moved through the years: what the page and the picture both say. */
export interface GeothermalTrend {
  years: GeothermalYear[];
  first: GeothermalYear;
  last: GeothermalYear;
  /** the first year with electricity, and the year with the most; null when there never was any */
  started: GeothermalYear | null;
  peak: GeothermalYear | null;
  /** change in heat from the first year to the last, to a whole percent (−0.54); null without heat to start from */
  heatChange: number | null;
  /** the highest figure of either kind, GWh */
  highest: number;
  /** Eurostat marks one of the electricity or heat figures (provisional, estimated …) */
  flagged: boolean;
}

/** A share of change to a whole percent; null when there is nothing to compare with. */
export const changeOf = (from: number, to: number): number | null =>
  from > 0 ? Math.round((to / from - 1) * 100) / 100 : null;

/** A year of 0 GWh is a figure, not a gap. Null when the series is short or all zeros. */
export function geothermalTrend(doc: GeothermalStats, country: string): GeothermalTrend | null {
  const years = geothermalYears(doc, country);
  const [first, last] = [years[0], years.at(-1)];
  const highest = Math.max(...years.flatMap((each) => [each.gwh, each.heatGwh]));
  if (!first || !last || years.length < LEAST_YEARS || !(highest > 0)) return null;
  const started = years.find((each) => each.gwh > 0) ?? null;
  return {
    years,
    first,
    last,
    started,
    peak: started && years.reduce((best, each) => (each.gwh > best.gwh ? each : best)),
    heatChange: changeOf(first.heatGwh, last.heatGwh),
    highest,
    flagged: years.some((each) => each.flagged),
  };
}

/** One country's figures, or null when the document does not have it. */
export const geothermalOf = (doc: GeothermalStats, country: string): CountryGeothermal | null =>
  geothermalRows(doc).find((row) => row.country === country) ?? null;
