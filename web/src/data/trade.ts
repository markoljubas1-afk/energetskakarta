/**
 * Imports and exports of electricity, natural gas and oil by country and partner (Eurostat), as the pipeline
 * publishes them (pipeline/src/energymap/eurostat/trade.py, `eurostat/trade.json`).
 *
 * A series is one country's trade in one commodity, one direction and one frequency: its periods ("2024" or
 * "2026-10"), the total of each, Eurostat's flag on it ("p" provisional) and the value per partner. Gas is
 * in GWh, oil in thousand tonnes; `lng` is the part of the gas imports that came as LNG and is never added
 * to `gas`. For gas and crude oil the partner is the country of origin where the reporting country knows
 * it; for electricity the neighbour across whose border it came; for oil products mostly the country they
 * were shipped from. Partners are ISO codes, or Eurostat's residuals ("NSP" not specified, "EUR_OTH" …).
 */
import { z } from "zod";
import { countryRecord } from "./scope";

const DatasetSchema = z.object({ dataset: z.string(), url: z.url(), updated: z.string().nullable() });

const SeriesSchema = z
  .object({
    commodity: z.enum(["electricity", "gas", "lng", "crude", "products"]),
    flow: z.enum(["import", "export"]),
    frequency: z.enum(["year", "month"]),
    unit: z.enum(["GWh", "kt"]),
    dataset: z.string(),
    periods: z.array(z.string().regex(/^\d{4}(-\d{2})?$/)).min(1),
    total: z.array(z.number().nonnegative()),
    flags: z.array(z.string().nullable()),
    partners: z.record(z.string(), z.array(z.number().nonnegative().nullable())),
  })
  .refine(
    (series) =>
      series.total.length === series.periods.length &&
      series.flags.length === series.periods.length &&
      Object.values(series.partners).every((values) => values.length === series.periods.length),
    "every column must align with the periods",
  );

export const TradeSchema = z.object({
  version: z.literal(1),
  source: z.string(),
  license: z.string(),
  retrievedAt: z.string(),
  datasets: z.record(z.string(), DatasetSchema),
  /** Eurostat's English names of the partners that are not countries */
  partnerLabels: z.record(z.string(), z.string()),
  flagLabels: z.record(z.string(), z.string()),
  countries: countryRecord(z.array(SeriesSchema)),
});
export type Trade = z.infer<typeof TradeSchema>;
export type TradeSeries = z.infer<typeof SeriesSchema>;
export type Commodity = TradeSeries["commodity"];
export type Flow = TradeSeries["flow"];
export type Frequency = TradeSeries["frequency"];

export const TRADE_KEY = "eurostat/trade.json";

/** One country's series of a commodity, direction and frequency; null when Eurostat has none. */
export function seriesOf(
  doc: Trade,
  country: string,
  commodity: Commodity,
  flow: Flow,
  frequency: Frequency,
): TradeSeries | null {
  return (
    doc.countries[country]?.find(
      (each) => each.commodity === commodity && each.flow === flow && each.frequency === frequency,
    ) ?? null
  );
}

export interface Share {
  partner: string;
  value: number;
  /** of the period's total, 0–1 (0 when the total is 0) */
  share: number;
}

/** The partners of one period, the largest first; partners with nothing in it are left out. */
export function partnersAt(series: TradeSeries, index: number): Share[] {
  const total = series.total[index] ?? 0;
  return Object.entries(series.partners)
    .flatMap(([partner, values]) => {
      const value = values[index];
      return value ? [{ partner, value, share: total > 0 ? value / total : 0 }] : [];
    })
    .sort((a, b) => b.value - a.value || a.partner.localeCompare(b.partner));
}

export interface Period {
  index: number;
  period: string;
  total: number;
  provisional: boolean;
}

function periodAt(series: TradeSeries, index: number): Period | null {
  const period = series.periods[index];
  const total = series.total[index];
  if (period === undefined || total === undefined) return null;
  return { index, period, total, provisional: (series.flags[index] ?? "").includes("p") };
}

export const latest = (series: TradeSeries): Period | null => periodAt(series, series.periods.length - 1);

/** The same period a year earlier ("2025-10" for "2026-10", "2023" for "2024"), when the series has it. */
export function yearBefore(series: TradeSeries, period: Period): Period | null {
  const year = Number(period.period.slice(0, 4)) - 1;
  const wanted = `${String(year)}${period.period.slice(4)}`;
  const index = series.periods.indexOf(wanted);
  return index < 0 ? null : periodAt(series, index);
}

function previousMonth(month: string): string {
  const year = Number(month.slice(0, 4));
  const number = Number(month.slice(5, 7));
  return number === 1 ? `${String(year - 1)}-12` : `${String(year)}-${String(number - 1).padStart(2, "0")}`;
}

export interface Window {
  /** the first and the last month of the twelve */
  from: string;
  to: string;
  total: number;
  partners: Share[];
}

/**
 * The twelve months up to the series' latest, summed by partner: null when one of them is missing, so a sum
 * never quietly covers fewer months than it says.
 */
export function lastTwelveMonths(series: TradeSeries): Window | null {
  if (series.frequency !== "month") return null;
  const end = series.periods.length - 1;
  const to = series.periods[end];
  if (to === undefined || end < 11) return null;
  const indices: number[] = [];
  let month = to;
  for (let step = 0; step < 12; step += 1) {
    const index = series.periods.indexOf(month);
    if (index < 0) return null;
    indices.push(index);
    month = previousMonth(month);
  }
  const from = series.periods[indices[indices.length - 1] ?? end] ?? to;
  const total = indices.reduce((sum, index) => sum + (series.total[index] ?? 0), 0);
  const partners = Object.entries(series.partners)
    .map(([partner, values]) => ({
      partner,
      value: indices.reduce((sum, index) => sum + (values[index] ?? 0), 0),
    }))
    .filter((each) => each.value > 0)
    .map((each) => ({ ...each, share: total > 0 ? each.value / total : 0 }))
    .sort((a, b) => b.value - a.value || a.partner.localeCompare(b.partner));
  return { from, to, total, partners };
}

/** Eurostat's residual partners in the reader's language; a code not listed keeps Eurostat's English name. */
const RESIDUALS: Record<"hr" | "en", Record<string, string>> = {
  hr: {
    NSP: "nije navedeno",
    EUR_OTH: "ostale europske zemlje",
    AFR_OTH: "ostale afričke zemlje",
    AME_OTH: "ostale američke zemlje",
    ASI_OTH: "ostale azijske zemlje",
    ASI_NME_OTH: "ostale zemlje Bliskog i Srednjeg istoka",
    EX_SU_OTH: "ostale zemlje bivšeg SSSR-a",
    EX_YU_OTH: "ostale zemlje bivše Jugoslavije",
  },
  en: {
    NSP: "not specified",
    EUR_OTH: "other European countries",
    AFR_OTH: "other African countries",
    AME_OTH: "other American countries",
    ASI_OTH: "other Asian countries",
    ASI_NME_OTH: "other Near and Middle East countries",
    EX_SU_OTH: "other countries of the former Soviet Union",
    EX_YU_OTH: "other countries of the former Yugoslavia",
  },
};

/** A partner's name: the country's, or the residual's. */
export function partnerName(
  doc: Trade,
  code: string,
  lang: "hr" | "en",
  country: (code: string) => string,
): string {
  if (/^[A-Z]{2}$/.test(code)) return country(code);
  return RESIDUALS[lang][code] ?? doc.partnerLabels[code] ?? code;
}
