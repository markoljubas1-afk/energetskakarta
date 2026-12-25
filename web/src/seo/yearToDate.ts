/**
 * The year so far, for the monthly card (todo: „Nacrt: mjesečna kartica”): January to a report's month, summed
 * from the same monthly rows the report is made of, against the same months a year earlier. Only complete
 * months count. A figure this year cannot be summed is left out; a figure last year cannot be summed leaves the
 * change out. Nothing is estimated.
 */
import type { PriceMonths } from "../data/priceMonths";
import { COMPLETE_COVERAGE } from "../data/energy";
import type { PeriodRow } from "./energyPages";

export interface YtdValue {
  now: number;
  /** the same months a year earlier; null when one of them is missing or incomplete */
  before: number | null;
}

export interface YtdPrice extends YtdValue {
  /** hours of this year's period with no price at ENTSO-E (fewer than 1 %, or there would be no price) */
  missingHours: number;
  /** the same for last year's period; 0 when last year has no price */
  missingHoursBefore: number;
}

export interface YearToDate {
  /** the last month of the period, "2026-11" */
  month: string;
  /** MWh */
  generation: YtdValue | null;
  /** MWh */
  load: YtdValue | null;
  /** renewable generation over all generation, 0–1 */
  share: YtdValue | null;
  /** MWh */
  solar: YtdValue | null;
  /** MWh; hydro alone, without pumped storage (a store, not a source; not renewable in `RENEWABLE` either) */
  hydro: YtdValue | null;
  /** EUR/MWh, the mean over the hours that have a price */
  price: YtdPrice | null;
}

/** Below this share of hours without a price the mean still stands, with a note; at it or above, no price. */
export const PRICE_GAP_LIMIT = 0.01;

/** "2026-01" … `month`. */
export function periodMonths(month: string): string[] {
  const [year = "", last = "1"] = month.split("-");
  return Array.from({ length: Number(last) }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
}

const yearEarlier = (month: string): string => `${String(Number(month.slice(0, 4)) - 1)}${month.slice(4)}`;

/** The sum of `pick` over the months, or null when a month is missing, incomplete or has no value. */
function sum(
  rows: ReadonlyMap<string, PeriodRow>,
  months: readonly string[],
  pick: (row: PeriodRow) => number | null,
): number | null {
  let total = 0;
  for (const month of months) {
    const row = rows.get(month);
    if (!row?.complete) return null;
    const value = pick(row);
    if (value === null) return null;
    total += value;
  }
  return total;
}

function figure(
  rows: ReadonlyMap<string, PeriodRow>,
  months: readonly string[],
  pick: (row: PeriodRow) => number | null,
): YtdValue | null {
  const now = sum(rows, months, pick);
  return now === null ? null : { now, before: sum(rows, months.map(yearEarlier), pick) };
}

const load = (row: PeriodRow): number | null => (row.loadCoverage >= COMPLETE_COVERAGE ? row.load : null);

/** The mean price over the months' hours that have one, and how many have none; null past the gap limit. */
function meanPrice(
  prices: PriceMonths | null | undefined,
  months: readonly string[],
): { mean: number; missing: number } | null {
  const zone = prices?.zones.HR?.months;
  if (!zone) return null;
  let weighted = 0;
  let reported = 0;
  let hours = 0;
  for (const month of months) {
    const entry = zone[month];
    if (!entry) return null;
    weighted += entry.average * entry.reported;
    reported += entry.reported;
    hours += entry.hours;
  }
  if (reported === 0 || (hours - reported) / hours >= PRICE_GAP_LIMIT) return null;
  return { mean: weighted / reported, missing: hours - reported };
}

export function yearToDate(
  rows: ReadonlyMap<string, PeriodRow>,
  prices: PriceMonths | null | undefined,
  month: string,
): YearToDate {
  const months = periodMonths(month);
  const generation = figure(rows, months, (row) => row.total);
  const renewable = figure(rows, months, (row) => row.renewable);
  const share =
    generation && renewable && generation.now > 0
      ? {
          now: renewable.now / generation.now,
          before:
            generation.before !== null && renewable.before !== null && generation.before > 0
              ? renewable.before / generation.before
              : null,
        }
      : null;
  const now = meanPrice(prices, months);
  const before = meanPrice(prices, months.map(yearEarlier));
  return {
    month,
    generation,
    load: figure(rows, months, load),
    share,
    // a month that lists no solar (or hydro) has no figure for it, not zero: nothing is estimated
    solar: figure(rows, months, (row) => row.byTech.solar ?? null),
    hydro: figure(rows, months, (row) => row.byTech.hydro ?? null),
    price:
      now === null
        ? null
        : {
            now: now.mean,
            before: before?.mean ?? null,
            missingHours: now.missing,
            missingHoursBefore: before?.missing ?? 0,
          },
  };
}
