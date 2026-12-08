/**
 * Gas in storage per country and gas day, this gas year and the one before (pipeline:
 * energymap/gas/storage_days.py, from GIE AGSI). What the storage analysis reads: how full today against
 * the same day a year earlier, how fast it is being drawn down against last winter, and the two seasons
 * side by side. GIE asks to be named as the source wherever the figures are shown.
 *
 * A country's day is the sum of all its facilities; a day one of them did not report is null, never a
 * smaller total. "Drawn down" is withdrawal minus injection: what left storage, not what the country used.
 */
import { z } from "zod";

import { assetUrl, DataError } from "./current";
import { countryRecord } from "./scope";

const Values = z.array(z.number().nullable());
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const StorageDaysSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  source: z.string(),
  sourceUrl: z.url(),
  attribution: z.string().min(1),
  license: z.string(),
  /** 1 October of the previous gas year */
  start: z.string().regex(DAY),
  /** every gas day from the first to the last reported, ascending */
  days: z.array(z.string().regex(DAY)).min(1),
  countries: countryRecord(
    z.object({
      full: Values,
      storedTwh: Values,
      injectionGwh: Values,
      withdrawalGwh: Values,
      estimated: z.array(z.boolean()),
    }),
  ),
});
export type StorageDays = z.infer<typeof StorageDaysSchema>;
export type StorageDaysLoad = { kind: "none" } | { kind: "ready"; storage: StorageDays };

export const STORAGE_DAYS_KEY = "gas/storage-days.json";

export async function loadStorageDays(base: URL, signal: AbortSignal): Promise<StorageDaysLoad> {
  const url = `${assetUrl(base, STORAGE_DAYS_KEY)}?t=${Math.floor(Date.now() / 3_600_000)}`;
  const response = await fetch(url, { signal });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`daily gas storage returned HTTP ${response.status}`);
  const storage = StorageDaysSchema.parse(await response.json());
  for (const [country, series] of Object.entries(storage.countries)) {
    const columns = [
      series.full,
      series.storedTwh,
      series.injectionGwh,
      series.withdrawalGwh,
      series.estimated,
    ];
    if (columns.some((column) => column.length !== storage.days.length)) {
      throw new DataError(`daily gas storage: ${country} does not have one value per day`);
    }
  }
  return { kind: "ready", storage };
}

/** The same calendar day `years` years away; 29 February becomes the 28th in a year without one. */
export function shiftYear(day: string, years: number): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const target = year + years;
  const last = new Date(Date.UTC(target, month, 0)).getUTCDate();
  return `${String(target)}-${String(month).padStart(2, "0")}-${String(Math.min(date, last)).padStart(2, "0")}`;
}

/** 1 October of the gas year a day belongs to. */
export function gasYearStart(day: string): string {
  const [year = 0, month = 1] = day.split("-").map(Number);
  return `${String(month >= 10 ? year : year - 1)}-10-01`;
}

/** The countries with any day, the home country first. */
export function storageCountries(storage: StorageDays, home: string): string[] {
  return Object.keys(storage.countries)
    .filter((country) => storage.countries[country]?.full.some((value) => value !== null))
    .sort((a, b) => Number(b === home) - Number(a === home) || a.localeCompare(b));
}

/** How many of the last days must have flows for a week's average to stand. */
export const WEEK = 7;
export const WEEK_MIN_DAYS = 5;

export interface Comparison {
  /** the latest gas day with a total */
  day: string;
  full: number;
  estimated: boolean;
  /** the same day a year earlier, and the fill then (null: no total that day) */
  lastYearDay: string;
  lastYearFull: number | null;
  /** today's fill minus last year's, in percentage points */
  difference: number | null;
  /** withdrawal minus injection, average GWh per day over the week to `day`; negative: filling */
  netDraw: number | null;
  /** the same for the week to `lastYearDay` */
  lastYearNetDraw: number | null;
}

/** Today against the same day a year earlier, for one country; null when it has no day at all. */
export function compare(storage: StorageDays, country: string): Comparison | null {
  const series = storage.countries[country];
  if (!series) return null;
  const index = series.full.findLastIndex((value) => value !== null);
  const day = storage.days[index];
  const full = series.full[index];
  if (index < 0 || day === undefined || full === null || full === undefined) return null;
  const lastYearDay = shiftYear(day, -1);
  const before = storage.days.indexOf(lastYearDay);
  const lastYearFull = before < 0 ? null : (series.full[before] ?? null);
  return {
    day,
    full,
    estimated: series.estimated[index] ?? false,
    lastYearDay,
    lastYearFull,
    difference: lastYearFull === null ? null : full - lastYearFull,
    netDraw: weekDraw(series, index),
    lastYearNetDraw: before < 0 ? null : weekDraw(series, before),
  };
}

function weekDraw(series: StorageDays["countries"][string], end: number): number | null {
  const draws: number[] = [];
  for (let index = Math.max(0, end - WEEK + 1); index <= end; index += 1) {
    const out = series.withdrawalGwh[index];
    const into = series.injectionGwh[index];
    if (out !== null && out !== undefined && into !== null && into !== undefined) draws.push(out - into);
  }
  return draws.length < WEEK_MIN_DAYS ? null : draws.reduce((sum, value) => sum + value, 0) / draws.length;
}

/**
 * The days of a gas year as "MM-DD", 1 October to 30 September, without 29 February: the two seasons are
 * laid over each other by calendar day, and a leap day has no partner.
 */
export const SEASON_DAYS: readonly string[] = (() => {
  const days: string[] = [];
  for (let date = new Date(Date.UTC(2001, 9, 1)); days.length < 365; date.setUTCDate(date.getUTCDate() + 1)) {
    days.push(date.toISOString().slice(5, 10));
  }
  return days;
})();

export interface Seasons {
  /** "2026-10-01" and "2025-10-01" */
  current: string;
  previous: string;
  /** the fill on each of SEASON_DAYS; null before the data begins, after today, or where a day is missing */
  currentFull: (number | null)[];
  previousFull: (number | null)[];
}

/** This gas year and the one before, by calendar day, for one country's latest day. */
export function seasons(storage: StorageDays, country: string): Seasons | null {
  const latest = compare(storage, country);
  const series = storage.countries[country];
  if (!latest || !series) return null;
  const byDay = new Map(storage.days.map((day, index) => [day, series.full[index] ?? null]));
  const current = gasYearStart(latest.day);
  const previous = shiftYear(current, -1);
  const fill = (start: string): (number | null)[] => {
    const startYear = Number(start.slice(0, 4));
    return SEASON_DAYS.map((monthDay) => {
      const year = Number(monthDay.slice(0, 2)) >= 10 ? startYear : startYear + 1;
      return byDay.get(`${String(year)}-${monthDay}`) ?? null;
    });
  };
  return { current, previous, currentFull: fill(current), previousFull: fill(previous) };
}

export interface MonthRow {
  /** "10" … "09", in the gas year's order */
  month: string;
  current: number | null;
  previous: number | null;
}

/** A month's end may be this many days before its last day when the last day itself has no total. */
export const END_SLACK_DAYS = 2;

/**
 * The fill at the end of each month, both seasons, in the gas year's order: the month's last day, or one of
 * the two before it when that day has no total. A month of the current season counts only once its last
 * day is reached. February ends on the 28th in both seasons (the leap day has no partner).
 */
export function monthEnds(found: Seasons, latestDay: string): MonthRow[] {
  const monthDay = latestDay.slice(5, 10) === "02-29" ? "02-28" : latestDay.slice(5, 10);
  const reached = SEASON_DAYS.indexOf(monthDay);
  const endOf = (values: (number | null)[], last: number): number | null => {
    for (let index = last; index >= Math.max(0, last - END_SLACK_DAYS); index -= 1) {
      const value = values[index];
      if (value !== null && value !== undefined) return value;
    }
    return null;
  };
  return ["10", "11", "12", "01", "02", "03", "04", "05", "06", "07", "08", "09"].map((month) => {
    const last = SEASON_DAYS.findLastIndex((day) => day.startsWith(`${month}-`));
    return {
      month,
      current: reached >= last ? endOf(found.currentFull, last) : null,
      previous: endOf(found.previousFull, last),
    };
  });
}
