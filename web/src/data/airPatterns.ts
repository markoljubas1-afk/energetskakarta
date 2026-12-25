/**
 * When a city's winter air is bad (tasks/todo.md, Faza Z, Z3): `air/<city>/patterns.json` from
 * pipeline/src/energymap/air/patterns.py. The pipeline does every count and percentile; this only checks the
 * file and hands it over to be drawn.
 *
 * A group with fewer days than `basis.minDays` carries its count only: it says nothing about the weather, so
 * it is shown as "too few days", never as a number.
 */
import { z } from "zod";

import { assetUrl, DataError } from "./current";

export const airPatternsKey = (city: string): string => `air/${city}/patterns.json`;

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Values = z.array(z.number().nullable());
const Stats = z.object({ days: z.number().int().positive(), median: z.number(), p90: z.number() });
const Count = z.object({ days: z.number().int().nonnegative() });
/** a group of days: with enough of them its median and 90th percentile, otherwise only how many there are
 * (the variant with statistics is tried first) */
const Group = z.union([Stats, Count]);
export type Group = z.infer<typeof Group>;
export type GroupStats = z.infer<typeof Stats>;

export const hasStats = (group: Group): group is GroupStats => "median" in group;

const Three = z.tuple([Group, Group, Group]);
const Split = z.object({ weekday: Group, weekend: Group });

export const AirPatternsSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  city: z.object({ id: z.string().min(1), name: z.string().min(1), country: z.string().length(2) }),
  unit: z.literal("µg/m³"),
  basis: z.object({
    pollutant: z.literal("pm25"),
    samplingPoint: z.string().min(1),
    /** a daily (reference) measurement, or the daily mean of an hourly monitor (Z4a); files from before carry
     * no kind and were all daily */
    kind: z.enum(["day", "hourMean"]).default("day"),
    firstDay: Day,
    validatedThrough: Day,
    winterMonths: z.array(z.number().int().min(1).max(12)).min(1),
    minDays: z.number().int().positive(),
    dailyLimit: z.number().positive(),
    thresholds: z.object({
      temperatureMean: z.tuple([z.number(), z.number()]),
      boundaryLayerMax: z.tuple([z.number(), z.number()]),
      windMean: z.tuple([z.number(), z.number()]),
    }),
  }),
  /** [temperature band][boundary layer band], coldest and lowest first */
  regimes: z.tuple([Three, Three, Three]),
  wind: Three,
  /** January first */
  months: z.array(Group).length(12),
  winters: z.array(
    z.intersection(
      z.object({ season: z.string().regex(/^\d{4}\/\d{2}$/), daysOver: z.number().int().nonnegative() }),
      Group,
    ),
  ),
  /**
   * Every calendar day of each winter, in the winters' order (tasks/todo.md, „Novi izgled u osam cjelina”): the
   * validated particles `winters` counts and the day's weather, null for a day without a figure. Absent in a
   * file written before it (the daily update adds it).
   */
  winterDays: z
    .array(
      z.object({
        season: z.string().regex(/^\d{4}\/\d{2}$/),
        firstDay: Day,
        pm25: Values,
        temperatureMean: Values,
        windMean: Values,
      }),
    )
    .optional(),
  weekdays: z.object({
    pm25Winter: Split,
    no2: z.array(z.intersection(z.object({ samplingPoint: z.string().min(1) }), Split)),
  }),
  episode: z
    .object({
      firstDay: Day,
      peakFirstDay: Day,
      peakMean: z.number(),
      pm25: Values,
      temperatureMean: Values,
      boundaryLayerMax: Values,
      boundaryLayerMin: Values,
      windMean: Values,
    })
    .nullable(),
  /**
   * The last twelve months, every day (tasks/todo.md, „Zrak: zadnjih 12 mjeseci”): one particle series, PM2.5
   * when the city has a current one, else PM10, unverified days included, and the day's weather. Absent in a
   * file written before it (the weekly update adds it).
   */
  recent: z
    .object({
      firstDay: Day,
      lastDay: Day,
      pollutant: z.enum(["pm25", "pm10"]),
      samplingPoint: z.string().min(1),
      kind: z.string().min(1),
      unverifiedFrom: Day.nullable(),
      measuredThrough: Day.nullable(),
      weatherThrough: Day.nullable(),
      values: Values,
      temperatureMean: Values,
      boundaryLayerMax: Values,
      boundaryLayerMin: Values,
      windMean: Values,
    })
    .optional(),
  sources: z
    .array(z.object({ name: z.string().min(1), url: z.url(), license: z.string().optional() }))
    .min(1),
});
export type AirPatterns = z.infer<typeof AirPatternsSchema>;
export type AirEpisode = NonNullable<AirPatterns["episode"]>;
export type AirRecent = NonNullable<AirPatterns["recent"]>;
export type WinterDays = NonNullable<AirPatterns["winterDays"]>[number];

export type AirPatternsLoad = { kind: "none" } | { kind: "ready"; patterns: AirPatterns };

export function parsePatterns(raw: unknown, city: string): AirPatterns {
  const patterns = AirPatternsSchema.parse(raw);
  if (patterns.city.id !== city) {
    throw new DataError(`Air patterns: asked for ${city}, the file is ${patterns.city.id}`);
  }
  const episode = patterns.episode;
  if (episode) {
    const lengths = new Set(
      [
        episode.pm25,
        episode.temperatureMean,
        episode.boundaryLayerMax,
        episode.boundaryLayerMin,
        episode.windMean,
      ].map((column) => column.length),
    );
    if (lengths.size !== 1) throw new DataError(`Air patterns: ${city}'s episode columns differ in length`);
  }
  const recent = patterns.recent;
  if (recent) {
    const lengths = new Set(
      [
        recent.values,
        recent.temperatureMean,
        recent.boundaryLayerMax,
        recent.boundaryLayerMin,
        recent.windMean,
      ].map((column) => column.length),
    );
    if (lengths.size !== 1)
      throw new DataError(`Air patterns: ${city}'s last twelve months differ in length`);
  }
  for (const winter of patterns.winterDays ?? []) {
    if (new Set([winter.pm25, winter.temperatureMean, winter.windMean].map((c) => c.length)).size !== 1)
      throw new DataError(`Air patterns: ${city}'s days of ${winter.season} differ in length`);
  }
  return patterns;
}

export async function loadAirPatterns(
  base: URL,
  city: string,
  signal: AbortSignal,
): Promise<AirPatternsLoad> {
  const response = await fetch(assetUrl(base, airPatternsKey(city)), { signal });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`Air patterns returned HTTP ${String(response.status)}`);
  return { kind: "ready", patterns: parsePatterns(await response.json(), city) };
}

/** The day `index` of the episode, counted from its first day. */
export function episodeDay(episode: { firstDay: string }, index: number): Date {
  return new Date(Date.parse(`${episode.firstDay}T00:00:00Z`) + index * 86_400_000);
}
