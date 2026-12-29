/**
 * The comparisons of the "Usporedbe" page (Faza 49): one month across the years, one year against another,
 * and the countries side by side. Pure functions over the monthly and yearly totals the energy page already
 * loads (`energy/periods.json`), counted exactly as the monthly reports count them (`seriesRows`,
 * `rowIntensity`), so a figure here is the figure in the report.
 *
 * Nothing is estimated: a period reported in part is either left out or marked as such by its row, a country
 * without figures for a period is left out (never shown as zero), and a year still under way is compared
 * with the same months of the other year only.
 */
import { ALL, series, type Area, type Periods } from "../data/energy";
import { krskoHalfOfPeriod } from "../data/krsko";
import { priceMonth, type PriceMonths } from "../data/priceMonths";
import { SCOPE_COUNTRIES, TECHNOLOGIES, type CountryCode, type Technology } from "../domain";
import type { I18n } from "../i18n";
import { RENEWABLE, seriesRows, type PeriodRow } from "../seo/energyPages";
import { rowIntensity } from "../seo/report";

export type { PeriodRow };
export { rowIntensity };

/** A period worth comparing: reported in full (the reports' rule), and something was generated. */
export const usable = (row: PeriodRow | undefined): row is PeriodRow =>
  row !== undefined && row.complete && row.total !== null && row.total > 0;

/** The months or years of a country or of the region, oldest first; null when there is nothing for it. */
export function areaRows(periods: Periods, area: Area, unit: "month" | "year"): PeriodRow[] | null {
  if (Object.keys(periods.countries).length === 0) return null;
  if (area !== ALL && !periods.countries[area]) return null;
  return seriesRows(series(periods, area, unit));
}

/** The latest period reported in full, or null. */
export const latestUsable = (rows: readonly PeriodRow[]): string | null =>
  [...rows].reverse().find(usable)?.period ?? null;

// ---------------------------------------------------------------- what a chart stacks

/** One source's values, a value per column of the chart (null: no figure). */
export interface SourceSeries {
  tech: Technology;
  values: readonly (number | null)[];
}

export interface FoldedSources {
  /** the sources drawn under their own names, largest first */
  shown: SourceSeries[];
  /** the small sources as one series, and each of them with its own values; null when nothing is folded */
  rest: { sources: SourceSeries[]; values: (number | null)[] } | null;
}

/** how many sources a comparison's chart names; the rest are one group */
export const SOURCES_SHOWN = 6;

/**
 * The sources a chart draws: the `keep` largest under their names and the rest as one group, so a column is
 * read at a glance (the tooltip and the CSV keep every source). "Largest" is by the sum over the columns, or with
 * `by: "max"` by the largest value in any column: for shares side by side, where a source that leads in one
 * country must not vanish because it is small in the others. The technology "other" always joins the group,
 * so a chart has one grey series, not two. A group of one is not a group: that source keeps its name.
 */
export function foldSources(
  series: readonly SourceSeries[],
  by: "sum" | "max" = "sum",
  keep = SOURCES_SHOWN,
): FoldedSources {
  const weight = (each: SourceSeries): number => {
    const known = each.values.filter((value): value is number => value !== null);
    return by === "sum" ? known.reduce((sum, value) => sum + value, 0) : Math.max(0, ...known);
  };
  const ranked = [...series].sort((a, b) => weight(b) - weight(a));
  const named = ranked.filter((each) => each.tech !== "other");
  const small = [...named.slice(keep), ...ranked.filter((each) => each.tech === "other")];
  const shown = named.slice(0, keep);
  if (small.length <= 1) return { shown: [...shown, ...small], rest: null };
  const columns = Math.max(0, ...small.map((each) => each.values.length));
  const values = Array.from({ length: columns }, (_, column) => {
    const known = small.flatMap((each) => {
      const value = each.values[column] ?? null;
      return value === null ? [] : [value];
    });
    return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0);
  });
  return { shown, rest: { sources: small, values } };
}

const monthKey = (year: string, month: number): string => `${year}-${String(month).padStart(2, "0")}`;

// ---------------------------------------------------------------- what is shown

export interface Choice {
  month: number | null;
  years: readonly [string, string] | null;
  period: string | null;
}

/**
 * What the page shows for the visitor's choices: each one kept when the data has it, otherwise the latest
 * (the latest complete month's month, the two latest years, the latest period two countries reported in
 * full). The page writes the result into its address at once, so a link shared or cited without touching
 * anything still opens these figures next month, not the next month's.
 */
export function resolveChoice(
  choice: Choice,
  monthRows: readonly PeriodRow[],
  periodOptions: readonly string[],
): Choice {
  const latest = latestUsable(monthRows);
  const years = yearsOf(monthRows);
  const [newest, before] = years;
  return {
    month: choice.month ?? (latest ? Number(latest.slice(5, 7)) : null),
    years:
      choice.years && years.includes(choice.years[0]) && years.includes(choice.years[1])
        ? choice.years
        : newest && before
          ? [before, newest]
          : null,
    period:
      choice.period !== null && periodOptions.includes(choice.period)
        ? choice.period
        : (periodOptions[0] ?? null),
  };
}

export const sameChoice = (a: Choice, b: Choice): boolean =>
  a.month === b.month && a.period === b.period && (a.years?.join() ?? "") === (b.years?.join() ?? "");

// ---------------------------------------------------------------- one month across the years

/**
 * The month (1–12) of every year that has figures for it, oldest first. A month reported only in part stays
 * in, and its row says so (`complete`), so the chart draws it pale and the table marks it.
 */
export function monthAcrossYears(monthRows: readonly PeriodRow[], month: number): PeriodRow[] {
  const suffix = `-${String(month).padStart(2, "0")}`;
  return monthRows.filter((row) => row.period.endsWith(suffix) && row.total !== null && row.total > 0);
}

// ---------------------------------------------------------------- one year against another

export interface YearPair {
  a: string;
  b: string;
  /** the months (1–12) reported in full in both years: the only ones compared */
  months: number[];
  /** by source, the larger first; a source neither year had is left out */
  rows: { tech: Technology; a: number; b: number }[];
  total: { a: number; b: number };
  renewable: { a: number; b: number };
}

/** The years with at least one month reported in full, newest first. */
export function yearsOf(monthRows: readonly PeriodRow[]): string[] {
  const years = new Set(monthRows.filter(usable).map((row) => row.period.slice(0, 4)));
  return [...years].sort().reverse();
}

/**
 * Year `a` against year `b`, by source, over the months both reported in full: a year under way is compared
 * with the same months of the other one (January to October against January to October), never with all
 * of it. Null when the two years share no complete month.
 */
export function yearAgainstYear(monthRows: readonly PeriodRow[], a: string, b: string): YearPair | null {
  const byPeriod = new Map(monthRows.map((row) => [row.period, row]));
  const months: number[] = [];
  const sums = { a: new Map<Technology, number>(), b: new Map<Technology, number>() };
  for (let month = 1; month <= 12; month += 1) {
    const first = byPeriod.get(monthKey(a, month));
    const second = byPeriod.get(monthKey(b, month));
    if (!usable(first) || !usable(second)) continue;
    months.push(month);
    for (const [side, row] of [
      ["a", first],
      ["b", second],
    ] as const) {
      for (const tech of TECHNOLOGIES) {
        const value = row.byTech[tech];
        if (value !== undefined) sums[side].set(tech, (sums[side].get(tech) ?? 0) + value);
      }
    }
  }
  if (months.length === 0) return null;
  const rows = TECHNOLOGIES.filter((tech) => sums.a.has(tech) || sums.b.has(tech))
    .map((tech) => ({ tech, a: sums.a.get(tech) ?? 0, b: sums.b.get(tech) ?? 0 }))
    .filter((row) => row.a !== 0 || row.b !== 0)
    .sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
  const add = (side: "a" | "b", only?: readonly Technology[]): number =>
    rows.reduce((sum, row) => sum + (only === undefined || only.includes(row.tech) ? row[side] : 0), 0);
  return {
    a,
    b,
    months,
    rows,
    total: { a: add("a"), b: add("b") },
    renewable: { a: add("a", RENEWABLE), b: add("b", RENEWABLE) },
  };
}

/** "listopad" / "October" */
export function monthNames(i18n: Pick<I18n, "locale">): string[] {
  const format = new Intl.DateTimeFormat(i18n.locale, { month: "long", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, i) => format.format(new Date(Date.UTC(2024, i, 15))));
}

/** Up to this many months left out, the sentence names those instead of the eleven kept. */
const FEW_LEFT_OUT = 3;

/**
 * The months compared, in words: nothing for the whole year, a span ("siječanj–listopad"), the few left out
 * ("but" holds "ožujak"), or a list ("siječanj, ožujak i lipanj").
 */
export function monthSpan(
  months: readonly number[],
  names: readonly string[],
  and: string,
): { kind: "all" | "span" | "but" | "list"; text: string } {
  const name = (month: number): string => names[month - 1] ?? String(month);
  const list = (items: readonly number[]): string =>
    items.length === 1
      ? name(items[0] ?? 0)
      : `${items.slice(0, -1).map(name).join(", ")} ${and} ${name(items.at(-1) ?? 0)}`;
  if (months.length === 12) return { kind: "all", text: "" };
  const first = months[0];
  const last = months.at(-1);
  if (first === undefined || last === undefined) return { kind: "list", text: "" };
  if (last - first + 1 === months.length) {
    return { kind: "span", text: months.length === 1 ? name(first) : `${name(first)}–${name(last)}` };
  }
  const missing = Array.from({ length: 12 }, (_, i) => i + 1).filter((month) => !months.includes(month));
  if (missing.length <= FEW_LEFT_OUT) return { kind: "but", text: list(missing) };
  return { kind: "list", text: list(months) };
}

/** The change from `a` to `b` as a share of `a` (0.12 for +12 %); null when `a` is zero. */
export const change = (a: number, b: number): number | null => (a > 0 ? (b - a) / a : null);

/** A source below this share of the first period's generation has no percentage worth reading. */
export const SMALL_BASE = 0.001;

/**
 * A source's change as a reader should see it: a share of what it gave before, or the difference in MWh when it
 * gave next to nothing (or nothing). Oil from 0.9 to 16.8 GWh is "+16 GWh"; "+1,839 %" would read as a surge.
 * `total` is the first period's whole generation.
 */
export function sourceChange(
  a: number,
  b: number,
  total: number,
): { value: number; unit: "share" | "energy" } {
  return a > 0 && a >= SMALL_BASE * total
    ? { value: (b - a) / a, unit: "share" }
    : { value: b - a, unit: "energy" };
}

// ---------------------------------------------------------------- the countries side by side

export interface CountryRow {
  code: CountryCode;
  row: PeriodRow;
  /** g CO₂-eq/kWh, a calculation from the mix (data/co2.ts) */
  intensity: number | null;
  /** the month's average day-ahead price in €/MWh, when every hour of it has one; never for a year */
  price: number | null;
}

/**
 * Every country reported in full for the period, the highest renewable share first. A country without
 * complete figures for it is left out.
 */
export function countriesSide(
  periods: Periods,
  unit: "month" | "year",
  period: string,
  prices: PriceMonths | null,
): CountryRow[] {
  const found: CountryRow[] = [];
  for (const code of SCOPE_COUNTRIES) {
    if (!periods.countries[code]) continue;
    const row = seriesRows(series(periods, code, unit)).find((each) => each.period === period);
    if (!usable(row)) continue;
    found.push({
      code,
      row,
      intensity: rowIntensity(row),
      price: unit === "month" ? (priceMonth(prices, code, period)?.average ?? null) : null,
    });
  }
  return found.sort((x, y) => (y.row.share ?? 0) - (x.row.share ?? 0));
}

/** The periods at least two countries reported in full (worth putting side by side), newest first. */
export function countryPeriods(periods: Periods, unit: "month" | "year"): string[] {
  const counts = new Map<string, number>();
  for (const code of SCOPE_COUNTRIES) {
    if (!periods.countries[code]) continue;
    for (const row of seriesRows(series(periods, code, unit))) {
      if (usable(row)) counts.set(row.period, (counts.get(row.period) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([period]) => period)
    .sort()
    .reverse();
}

// ---------------------------------------------------------------- Croatia's half of Krško

/** Croatia's half of Krško in each row's period (data/krsko.ts); null for a period Slovenia did not report in full. */
export function krskoOfRows(
  periods: Periods,
  rows: readonly PeriodRow[],
  unit: "month" | "year",
): (number | null)[] {
  return rows.map((row) => krskoHalfOfPeriod(periods, unit, row.period));
}

/** Croatia's half of Krško over the given months (1–12) of a year; null unless every one of them has it. */
export function krskoOverMonths(periods: Periods, year: string, months: readonly number[]): number | null {
  if (months.length === 0) return null;
  let total = 0;
  for (const month of months) {
    const half = krskoHalfOfPeriod(periods, "month", monthKey(year, month));
    if (half === null) return null;
    total += half;
  }
  return total;
}
