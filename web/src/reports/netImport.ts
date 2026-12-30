/**
 * How much of each country's electricity comes across its borders (tasks/todo.md, "Plan: cijene struje te uvoz
 * i izvoz u Usporedbama"): net physical import over twelve months as a share of consumption.
 *
 * Net, because electricity passes through some countries, and as a share, because otherwise the largest country
 * always leads. A country is ranked only when flows, generation and consumption were reported in full for each
 * of the twelve months and generation plus net import comes to its consumption, give or take a tenth. Coverage
 * alone is not enough: Montenegro's borders were reported in full in 2025, and yet the sum was a third too high.
 */
import { countryMonths, type CountryMonth, type Exchange } from "../data/exchange";
import { isComplete, type Periods } from "../data/energy";
import { krskoHalfOfPeriod } from "../data/krsko";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { areaRows } from "./compare";

const SPAN = 12;
const HOME: CountryCode = "HR";
/** generation + net import, as a share of consumption, that still counts as adding up */
const BALANCE = { from: 0.9, to: 1.1 } as const;

/** Why a country is not in the ranking: the first of these that holds. */
export type Unranked = "flows" | "generation" | "consumption" | "balance";

export interface NetImport {
  code: CountryCode;
  /** GWh over the twelve months */
  imported: number;
  exported: number;
  consumption: number;
  /** (imported − exported) / consumption; negative for a net exporter */
  share: number;
}

export interface NetImports {
  /** the first and the last of the twelve months: "2025-12", "2026-11" */
  from: string;
  to: string;
  /** the largest share first */
  ranked: NetImport[];
  unranked: { code: CountryCode; why: Unranked }[];
  /** Croatia's half of Krško over the same months, GWh; null when a month of it is not known */
  krskoHalf: number | null;
}

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

function measure(
  flows: readonly CountryMonth[],
  periods: Periods,
  code: CountryCode,
): NetImport | { code: CountryCode; why: Unranked } {
  if (flows.length < SPAN || flows.some((each) => !each.complete)) return { code, why: "flows" };
  const rows = areaRows(periods, code, "month") ?? [];
  const loadCoverage = rows.map((row) => row.loadCoverage);
  const at = flows.map((each) => rows.findIndex((row) => row.period === each.month));
  const generation = at.flatMap((index) => {
    const row = rows[index];
    return row?.complete && row.total !== null ? [row.total / 1000] : [];
  });
  if (generation.length < SPAN) return { code, why: "generation" };
  const load = at.flatMap((index) => {
    const value = rows[index]?.load ?? null;
    return value !== null && isComplete(loadCoverage, index) ? [value / 1000] : [];
  });
  const consumption = sum(load);
  if (load.length < SPAN || consumption <= 0) return { code, why: "consumption" };
  const imported = sum(flows.map((each) => each.imported));
  const exported = sum(flows.map((each) => each.exported));
  const balance = (sum(generation) + imported - exported) / consumption;
  if (balance < BALANCE.from || balance > BALANCE.to) return { code, why: "balance" };
  return { code, imported, exported, consumption, share: (imported - exported) / consumption };
}

/**
 * The newest twelve months in which Croatia can be ranked, with every country of the map either ranked or
 * named with the reason; null when there are no such months or nobody to compare Croatia with.
 */
export function netImports(exchange: Exchange, periods: Periods): NetImports | null {
  const flows = new Map(SCOPE_COUNTRIES.map((code) => [code, countryMonths(exchange, code)]));
  for (let end = exchange.months.length; end >= SPAN; end -= 1) {
    const months = exchange.months.slice(end - SPAN, end);
    const of = (code: CountryCode) => measure((flows.get(code) ?? []).slice(end - SPAN, end), periods, code);
    if ("why" in of(HOME)) continue;
    const all = SCOPE_COUNTRIES.map(of);
    const ranked = all.flatMap((each) => ("why" in each ? [] : [each])).sort((a, b) => b.share - a.share);
    if (ranked.length < 2) return null;
    const halves = months.map((month) => krskoHalfOfPeriod(periods, "month", month));
    return {
      from: months[0] ?? "",
      to: months.at(-1) ?? "",
      ranked,
      unranked: all.flatMap((each) => ("why" in each ? [each] : [])),
      krskoHalf: halves.some((each) => each === null) ? null : sum(halves.map((each) => each ?? 0)) / 1000,
    };
  }
  return null;
}
