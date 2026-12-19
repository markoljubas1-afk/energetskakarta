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
  sources: z
    .array(z.object({ name: z.string().min(1), url: z.url(), license: z.string().optional() }))
    .min(1),
});
export type AirPatterns = z.infer<typeof AirPatternsSchema>;
export type AirEpisode = NonNullable<AirPatterns["episode"]>;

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
export function episodeDay(episode: AirEpisode, index: number): Date {
  return new Date(Date.parse(`${episode.firstDay}T00:00:00Z`) + index * 86_400_000);
}
