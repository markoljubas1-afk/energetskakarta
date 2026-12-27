/**
 * Oil stocks by country and month (Eurostat), as the pipeline publishes them
 * (pipeline/src/energymap/eurostat/oil_stocks.py, `eurostat/oil-stocks.json`).
 *
 * `days` is how many days of average net imports the emergency stocks equal, as Eurostat states it. It is not
 * `emergency` divided by `dailyNetImports`: for some countries that gives several days more, for others less.
 * Tonnes are in thousands. A month without a value is null, never 0, and a series a country does not report
 * is null as a whole; a country Eurostat has nothing for is not in the document.
 */
import { z } from "zod";

import { countryRecord } from "./scope";

const DatasetSchema = z.object({ dataset: z.string(), url: z.url(), updated: z.string().nullable() });

const SeriesSchema = z.array(z.number().nonnegative().nullable()).nullable();

const CountrySchema = z.object({
  days: SeriesSchema,
  /** the least the country has to hold */
  minimum: SeriesSchema,
  dailyNetImports: SeriesSchema,
  emergency: SeriesSchema,
  /** everything stored on the country's territory, whoever owns it */
  stocks: SeriesSchema,
  crude: SeriesSchema,
  products: SeriesSchema,
  /** series → month → Eurostat's flag ("p" provisional) */
  flags: z.record(z.string(), z.record(z.string(), z.string())),
});
export type CountryOil = z.infer<typeof CountrySchema>;
export type OilSeries = Exclude<keyof CountryOil, "flags">;

const SERIES: readonly OilSeries[] = [
  "days",
  "minimum",
  "dailyNetImports",
  "emergency",
  "stocks",
  "crude",
  "products",
];

export const OilStocksSchema = z
  .object({
    version: z.literal(1),
    source: z.string(),
    license: z.string(),
    retrievedAt: z.string(),
    datasets: z.record(z.string(), DatasetSchema),
    minimumDays: z.number().positive(),
    flagLabels: z.record(z.string(), z.string()),
    /** consecutive, "2013-01" first */
    months: z.array(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)).min(1),
    countries: countryRecord(CountrySchema),
  })
  .refine(
    (doc) =>
      Object.values(doc.countries).every((country) =>
        SERIES.every((name) => country[name] === null || country[name].length === doc.months.length),
      ),
    "every series must align with the months",
  );
export type OilStocks = z.infer<typeof OilStocksSchema>;

export const OIL_STOCKS_KEY = "eurostat/oil-stocks.json";

/** The newest month a series has a value for, as its place in the document's months; null when it has none. */
export function newestIndex(series: readonly (number | null)[] | null): number | null {
  const index = series?.findLastIndex((value) => value !== null) ?? -1;
  return index < 0 ? null : index;
}
