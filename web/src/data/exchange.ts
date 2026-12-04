/**
 * Electricity across each border, month by month (pipeline/src/energymap/entsoe/exchange_months.py,
 * `energy/exchange.json`): the physical flow ENTSO-E's transmission operators measured (A11), per border and
 * direction, with the share of the month's hours they reported.
 *
 * What it is: energy that crossed a border, whoever produced or bought it. What it is not: trade. A contract
 * between two countries may be delivered across a third, so Eurostat's trade by partner differs on some
 * borders. A country's month is whole only when every one of its borders that existed then was reported for
 * at least 98 % of the month, in both directions.
 */
import { z } from "zod";

import { assetUrl, DataError } from "./current";

export const EXCHANGE_KEY = "energy/exchange.json";
/** A month counts from this share of its hours (as the pipeline's MONTH_COMPLETE and the monthly reports). */
export const MONTH_COMPLETE = 0.98;

const Side = z.object({ gwh: z.array(z.number().nonnegative().nullable()), coverage: z.array(z.number()) });

export const ExchangeSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  source: z.string(),
  sourceUrl: z.url(),
  license: z.string(),
  unit: z.literal("GWh"),
  months: z.array(z.string().regex(/^\d{4}-\d{2}$/)).min(1),
  borders: z.array(
    z.object({
      id: z.string(),
      a: z.string(),
      b: z.string(),
      forward: Side,
      backward: Side,
    }),
  ),
});
export type Exchange = z.infer<typeof ExchangeSchema>;
export type ExchangeLoad = { kind: "none" } | { kind: "ready"; exchange: Exchange };

export function parseExchange(raw: unknown): Exchange {
  const exchange = ExchangeSchema.parse(raw);
  for (const border of exchange.borders) {
    for (const side of [border.forward, border.backward]) {
      if (side.gwh.length !== exchange.months.length || side.coverage.length !== exchange.months.length) {
        throw new DataError(`exchange: ${border.id} does not have one value per month`);
      }
    }
  }
  return exchange;
}

export async function loadExchange(base: URL, signal: AbortSignal): Promise<ExchangeLoad> {
  const response = await fetch(`${assetUrl(base, EXCHANGE_KEY)}?t=${Math.floor(Date.now() / 3_600_000)}`, {
    signal,
  });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`exchange returned HTTP ${response.status}`);
  return { kind: "ready", exchange: parseExchange(await response.json()) };
}

export interface NeighbourFlow {
  neighbour: string;
  /** GWh that came in from the neighbour, and that went out to it; null when the month has no figure */
  imported: number | null;
  exported: number | null;
}

export interface CountryMonth {
  month: string;
  /** sums over the borders with a figure */
  imported: number;
  exported: number;
  neighbours: NeighbourFlow[];
  /** every border that existed that month was reported for at least MONTH_COMPLETE, both ways */
  complete: boolean;
}

type Border = Exchange["borders"][number];

/** The first month with a figure in either direction: before it the border did not exist on the platform. */
function firstMonth(border: Border): number {
  const first = (side: Border["forward"]): number => side.gwh.findIndex((value) => value !== null);
  const found = [first(border.forward), first(border.backward)].filter((index) => index >= 0);
  return found.length > 0 ? Math.min(...found) : -1;
}

/** A side that has never had a figure is a flow that does not exist, not a gap. */
const everReported = (side: Border["forward"]): boolean => side.gwh.some((value) => value !== null);

/** A country's months, oldest first: what came in and went out across its borders, by neighbour. */
export function countryMonths(exchange: Exchange, country: string): CountryMonth[] {
  const borders = exchange.borders
    .filter((border) => border.a === country || border.b === country)
    .map((border) => {
      const outward = border.a === country;
      return {
        neighbour: outward ? border.b : border.a,
        // seen from the country: what it sent out, and what it received
        out: outward ? border.forward : border.backward,
        in: outward ? border.backward : border.forward,
        first: firstMonth(border),
      };
    })
    .filter((border) => border.first >= 0);
  return exchange.months.map((month, index) => {
    const existing = borders.filter((border) => border.first <= index);
    const neighbours = existing.map((border) => ({
      neighbour: border.neighbour,
      imported: border.in.gwh[index] ?? null,
      exported: border.out.gwh[index] ?? null,
    }));
    const covered = (side: Border["forward"]): boolean =>
      !everReported(side) || (side.coverage[index] ?? 0) >= MONTH_COMPLETE;
    return {
      month,
      imported: neighbours.reduce((sum, each) => sum + (each.imported ?? 0), 0),
      exported: neighbours.reduce((sum, each) => sum + (each.exported ?? 0), 0),
      neighbours,
      complete: existing.length > 0 && existing.every((border) => covered(border.in) && covered(border.out)),
    };
  });
}

/** The newest whole month of a country; null when it has none. */
export function latestComplete(months: readonly CountryMonth[]): CountryMonth | null {
  for (let index = months.length - 1; index >= 0; index -= 1) {
    const month = months[index];
    if (month?.complete) return month;
  }
  return null;
}

/** The same month a year earlier, when it is whole. */
export function yearEarlier(months: readonly CountryMonth[], month: CountryMonth): CountryMonth | null {
  const before = `${String(Number(month.month.slice(0, 4)) - 1)}${month.month.slice(4)}`;
  const found = months.find((each) => each.month === before);
  return found?.complete ? found : null;
}
