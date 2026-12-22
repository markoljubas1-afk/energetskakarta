/**
 * Air quality "now" (tasks/todo.md, Faza Z, Z2): `air/now.json` from pipeline/src/energymap/air/now.py, the
 * last seven days of each pilot city's hourly measurements (EEA up-to-date data, not verified) with the
 * weather at the end of each hour (Open-Meteo, NOAA GFS), and the European Air Quality Index they fall in.
 *
 * What a city's colour is: the worst index band among the newest hourly values of its sampling points, when
 * that hour ended at most STALE_AFTER_HOURS before the data was loaded; otherwise no colour at all ("no recent
 * measurement"), never an old colour shown as if it were now. What it is not: the city's average air. The
 * point is the city centre, not where the stations stand.
 */
import type { Feature, FeatureCollection, Point } from "geojson";
import { z } from "zod";

import { assetUrl, DataError } from "./current";

export const AIR_NOW_KEY = "air/now.json";

export const POLLUTANTS = ["pm25", "pm10", "no2"] as const;
export type Pollutant = (typeof POLLUTANTS)[number];

/**
 * Where an hourly series comes from: EEA's up-to-date flow, or, for what that flow lacks, Croatia's own portal
 * (pipeline/src/energymap/air/iszz.py) and, for Sarajevo, the AirNow monitor there through OpenAQ (openaq.py).
 * A word the map does not know is a broken file.
 */
export const AIR_SOURCES = ["eea", "iszz", "openaq"] as const;
export type AirSource = (typeof AIR_SOURCES)[number];

/** The European Air Quality Index bands, best first (EEA, 2024 revision). */
export const EAQI_BANDS = ["good", "fair", "moderate", "poor", "veryPoor", "extremelyPoor"] as const;
export type EaqiBand = (typeof EAQI_BANDS)[number];

/**
 * The highest value of each band but the last, in whole µg/m³, on hourly concentrations (EEA's 2024 revision,
 * aligned with the WHO 2021 guidelines). Checked on 21 December 2026 against Table 5.2, "Final agreed updated
 * EEA European air quality index", of ETC HE Report 2024/17 (González Ortiz et al., 2025,
 * doi:10.5281/zenodo.15781195): reference time 1 h for every pollutant, PM included. EEA's index also needs
 * ozone and is given per station; ours are its bands on PM2.5, PM10 and NO2, the city taking its worst point.
 */
export const EAQI_LIMITS: Record<Pollutant, readonly [number, number, number, number, number]> = {
  pm25: [5, 15, 50, 90, 140],
  pm10: [15, 45, 120, 195, 270],
  no2: [10, 25, 60, 100, 150],
};

/** The band of an hourly value; EEA writes its bands in whole µg/m³, so the value is rounded first. */
export function eaqiBand(pollutant: Pollutant, value: number): EaqiBand {
  const whole = Math.round(value);
  const index = EAQI_LIMITS[pollutant].findIndex((limit) => whole <= limit);
  return EAQI_BANDS[index === -1 ? EAQI_BANDS.length - 1 : index] ?? "extremelyPoor";
}

const worse = (a: EaqiBand, b: EaqiBand): EaqiBand =>
  EAQI_BANDS.indexOf(a) >= EAQI_BANDS.indexOf(b) ? a : b;

/**
 * EEA publishes its up-to-date data in batches about three hours apart, the newest hour some three hours
 * before the batch (measured 17 December 2026): an hour that ended more than this long ago no longer says
 * anything about now.
 */
export const STALE_AFTER_HOURS = 8;

const HOUR_MS = 3_600_000;
const Values = z.array(z.number().nullable());
const IsoHour = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:00:00Z$/);

export const AirNowSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  /** the start of the first hour, UTC */
  firstHour: IsoHour,
  hours: z.number().int().positive(),
  unit: z.literal("µg/m³"),
  weatherModel: z.string().min(1),
  cities: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      country: z.string().length(2),
      point: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
      // false: a town with hourly data only (pipeline, series.HOURLY_CITIES): no patterns file, no page, no
      // place in the winter grid. A file from before the field has winters for every city
      winters: z.boolean().default(true),
      latestHour: IsoHour.nullable(),
      series: z.array(
        z.object({
          samplingPoint: z.string().min(1),
          pollutant: z.enum(POLLUTANTS),
          // where the series comes from (tasks/todo.md, „Zrak, korak B”); a file from before the second
          // source carries none and is EEA's throughout
          source: z.enum(AIR_SOURCES).default("eea"),
          /** the station's own name, where the source gives one */
          station: z.string().min(1).optional(),
          values: Values,
        }),
      ),
      weather: z.object({
        temperature: Values,
        humidity: Values,
        pressure: Values,
        wind: Values,
        boundaryLayer: Values,
      }),
    }),
  ),
  sources: z
    .array(z.object({ name: z.string().min(1), url: z.url(), license: z.string().optional() }))
    .min(1),
});
export type AirNow = z.infer<typeof AirNowSchema>;
export type AirCity = AirNow["cities"][number];

/** The cities with validated winters: the ones the air page, the winter grid and the static pages are about. */
export const withWinters = <C extends { winters: boolean }>(cities: readonly C[]): C[] =>
  cities.filter((city) => city.winters);

export type AirNowLoad = { kind: "none" } | { kind: "ready"; air: AirNow; loadedAt: Date };

export function parseAirNow(raw: unknown): AirNow {
  const air = AirNowSchema.parse(raw);
  for (const city of air.cities) {
    const columns = [...city.series.map((s) => s.values), ...Object.values(city.weather)];
    if (columns.some((column) => column.length !== air.hours)) {
      throw new DataError(`Air quality: ${city.id} does not have one value per hour`);
    }
  }
  return air;
}

export async function loadAirNow(base: URL, signal: AbortSignal, now = new Date()): Promise<AirNowLoad> {
  // the file is rebuilt every hour and cached for five minutes; the query keeps a stale copy from lingering
  const url = `${assetUrl(base, AIR_NOW_KEY)}?t=${String(Math.floor(now.getTime() / 300_000))}`;
  const response = await fetch(url, { signal });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`Air quality returned HTTP ${String(response.status)}`);
  return { kind: "ready", air: parseAirNow(await response.json()), loadedAt: now };
}

/** The start of the window's hour `index`. */
export function hourStart(air: AirNow, index: number): Date {
  return new Date(Date.parse(air.firstHour) + index * HOUR_MS);
}

export interface Reading {
  samplingPoint: string;
  source: AirSource;
  /** the station's own name, where the source gives one */
  station?: string;
  pollutant: Pollutant;
  value: number;
  band: EaqiBand;
  /** the end of the hour the value is the mean of */
  hourEnd: Date;
  /** that hour ended within STALE_AFTER_HOURS of now */
  fresh: boolean;
}

export interface CityNow {
  city: AirCity;
  /** the newest value of each sampling point that has one, in the file's order */
  readings: Reading[];
  /** the worst band among the fresh readings; null when none is fresh */
  band: EaqiBand | null;
  /**
   * the pollutant whose reading gave that band (the first of them, in the file's order). Cities measure
   * different things, so a colour is only read rightly with it; null with no band
   */
  by: Pollutant | null;
  /** the file carries hourly series for the city at all; false: nothing to wait for, only its winters */
  hourly: boolean;
  /** the end of the newest measured hour; null when nothing was measured in the window */
  latest: Date | null;
}

export function cityNow(air: AirNow, city: AirCity, now: Date): CityNow {
  const readings: Reading[] = [];
  for (const series of city.series) {
    const index = series.values.findLastIndex((value) => value !== null);
    const value = series.values[index];
    if (index === -1 || value == null) continue;
    const hourEnd = hourStart(air, index + 1);
    readings.push({
      samplingPoint: series.samplingPoint,
      source: series.source,
      ...(series.station === undefined ? {} : { station: series.station }),
      pollutant: series.pollutant,
      value,
      band: eaqiBand(series.pollutant, value),
      hourEnd,
      fresh: now.getTime() - hourEnd.getTime() <= STALE_AFTER_HOURS * HOUR_MS,
    });
  }
  const fresh = readings.filter((reading) => reading.fresh);
  const band = fresh.reduce<EaqiBand | null>(
    (worst, reading) => (worst ? worse(worst, reading.band) : reading.band),
    null,
  );
  const by = fresh.find((reading) => reading.band === band)?.pollutant ?? null;
  const latest = readings.reduce<Date | null>(
    (newest, reading) => (newest && newest >= reading.hourEnd ? newest : reading.hourEnd),
    null,
  );
  return { city, readings, band, by, hourly: city.series.length > 0, latest };
}

export interface AirProperties {
  id: string;
  name: string;
  /** the index band, or "none" for a city without a recent measurement (drawn grey) */
  band: EaqiBand | "none";
  /** false for a city with no hourly measurements at all: drawn as a ring, not as a late grey point */
  hourly: boolean;
}

/** One point per city, at its centre, coloured by the band it is in at the moment the data was loaded. */
export function airOverlay(loaded: { air: AirNow; loadedAt: Date }): FeatureCollection<Point, AirProperties> {
  const features = loaded.air.cities.map<Feature<Point, AirProperties>>((city) => {
    const now = cityNow(loaded.air, city, loaded.loadedAt);
    return {
      type: "Feature",
      geometry: { type: "Point", coordinates: [...city.point] },
      properties: { id: city.id, name: city.name, band: now.band ?? "none", hourly: now.hourly },
    };
  });
  return { type: "FeatureCollection", features };
}

/** A series' or a reading's place in words: its station's name, or EEA's number of the sampling point. */
export function pointName(series: { samplingPoint: string; station?: string | undefined }): string {
  return series.station ?? shortPoint(series.samplingPoint);
}

/** "HR/HR_DOC_TYPE_D_SPO_402" → "SPO 402": the reporting country's own number of the sampling point */
export function shortPoint(samplingPoint: string): string {
  const match = /SPO_(\w+)$/.exec(samplingPoint);
  return match ? `SPO ${match[1] ?? ""}` : samplingPoint;
}
