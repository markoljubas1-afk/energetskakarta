/**
 * LNG terminals per gas day (pipeline/src/energymap/gas/lng.py, `gas/lng.json`), from GIE's ALSI platform.
 * GIE lets the data be used and repackaged on one condition: that GIE (ALSI) is named as the source wherever
 * it is shown. Every view of it carries `attribution`.
 *
 * What the figures are: the operator's own report for a gas day: LNG in the tanks at its end (10^3 m^3 of
 * LNG, and the same in GWh), what was sent out into the grid (GWh/d), and the two declared capacities the day
 * is measured against: the maximum inventory (DTMI) and the reference send-out (DTRS). What they are not: a
 * measurement of ours. The utilization and the days until the tanks are empty are our calculation from them.
 */
import type { Feature, FeatureCollection, Point } from "geojson";
import { z } from "zod";

import { assetUrl, DataError } from "./current";

const Series = z.array(z.number().nullable());

export const LngSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  source: z.string(),
  sourceUrl: z.url(),
  attribution: z.string().min(1),
  license: z.string(),
  units: z.record(z.string(), z.string()),
  start: z.string(),
  /** gas days, ascending, without gaps */
  days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1),
  terminals: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string(),
      operator: z.string(),
      operatorId: z.string(),
      country: z.string(),
      /** the platform's word: FSRU (a floating terminal) or LAND */
      kind: z.string(),
      lon: z.number().nullable(),
      lat: z.number().nullable(),
      inventoryLng: Series,
      inventoryGwh: Series,
      sendOutGwh: Series,
      dtmiLng: Series,
      dtmiGwh: Series,
      dtrsGwh: Series,
      estimated: z.array(z.boolean()),
    }),
  ),
});
export type Lng = z.infer<typeof LngSchema>;
export type Terminal = Lng["terminals"][number];

export type LngLoad = { kind: "none" } | { kind: "ready"; lng: Lng };

export const LNG_KEY = "gas/lng.json";

const COLUMNS = [
  "inventoryLng",
  "inventoryGwh",
  "sendOutGwh",
  "dtmiLng",
  "dtmiGwh",
  "dtrsGwh",
  "estimated",
] as const;

export function parseLng(raw: unknown): Lng {
  const lng = LngSchema.parse(raw);
  for (const terminal of lng.terminals) {
    if (COLUMNS.some((column) => terminal[column].length !== lng.days.length)) {
      throw new DataError(`LNG terminals: ${terminal.id} does not have one value per day`);
    }
  }
  return lng;
}

export async function loadLng(base: URL, signal: AbortSignal): Promise<LngLoad> {
  const url = `${assetUrl(base, LNG_KEY)}?t=${Math.floor(Date.now() / 3_600_000)}`;
  const response = await fetch(url, { signal });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`LNG terminals returned HTTP ${response.status}`);
  return { kind: "ready", lng: parseLng(await response.json()) };
}

export interface Place {
  lon: number;
  lat: number;
  source: string;
  sourceId: string;
  license: string;
  retrievedAt: string;
  what: string;
}

/**
 * Where a terminal is drawn when ALSI's own point is missing or wrong: from OpenStreetMap (ODbL). Krk: ALSI
 * gives 45.032 N 14.575 E, south of the island and 19 km from the terminal at Omišalj; the point is the one
 * the gas flows already use for it. Panigaglia: ALSI gives none. The other terminals stand where ALSI puts
 * them; for those off the coast (Adriatic LNG, OLT Toscana, Ravenna) that is a point on the shore.
 */
export const PLACES: Readonly<Record<string, Place>> = {
  "31W-0000-G-000-Z": {
    lon: 14.534393,
    lat: 45.199449,
    source: "OpenStreetMap",
    sourceId: "way/1042656312",
    license: "ODbL",
    retrievedAt: "2026-11-18",
    what: "the terminal's end of Plinacro's connecting pipeline at Omišalj",
  },
  "59W0000000000011": {
    lon: 9.831517,
    lat: 44.074249,
    source: "OpenStreetMap",
    sourceId: "way/307705926",
    license: "ODbL",
    retrievedAt: "2026-12-04",
    what: "Rigassificatore di Panigaglia",
  },
};

/** The map's short names; the bar shows the platform's whole name. */
const SHORT_NAMES: Readonly<Record<string, string>> = {
  "31W-0000-G-000-Z": "LNG Krk",
  "21W000000000082W": "Adriatic LNG",
  "59W0000000000011": "Panigaglia",
  "21W0000000000443": "OLT Toscana",
  "59WFSRUGOLARTUNH": "Piombino",
  "59WBWSINGAPORERX": "Ravenna",
};

export function shortName(terminal: Pick<Terminal, "id" | "name">): string {
  return (
    SHORT_NAMES[terminal.id] ??
    terminal.name
      .replace(/\s*\(.*\)\s*$/, "")
      .replace(/\s+LNG Terminal$/i, "")
      .trim()
  );
}

/** A day a year earlier as the platform writes it; 29 February has none. */
export function yearBefore(day: string): string | null {
  const [year, month, date] = day.split("-").map(Number);
  if (year === undefined || month === undefined || date === undefined) return null;
  if (month === 2 && date === 29) return null;
  return `${String(year - 1)}-${day.slice(5)}`;
}

const percent = (value: number | null | undefined, of: number | null | undefined): number | null =>
  value == null || of == null || of <= 0 ? null : (value / of) * 100;

export interface TerminalReading {
  terminal: Terminal;
  /** the last gas day the terminal reported a send-out for */
  day: string;
  /** GWh/d */
  sendOut: number;
  /** the declared reference send-out, GWh/d */
  dtrs: number | null;
  /** send-out as a part of the reference send-out, %; null without a declared capacity */
  utilization: number | null;
  /** 10^3 m^3 of LNG */
  inventoryLng: number | null;
  dtmiLng: number | null;
  /** the tanks' fill, % of the declared maximum inventory */
  fill: number | null;
  /** how many days today's send-out empties the tanks, without a new cargo; null when nothing is sent out */
  daysToEmpty: number | null;
  estimated: boolean;
  /** the same day a year earlier, when the data reaches it */
  yearAgo: { day: string; sendOut: number; utilization: number | null } | null;
  /** the send-out of every day of the last year, oldest first, for the small curve */
  history: { day: string; sendOut: number }[];
}

/** One year of days for the curve. */
const HISTORY_DAYS = 365;

/** A terminal's last day with a send-out; null when it reported none. */
export function latestTerminal(lng: Lng, terminal: Terminal): TerminalReading | null {
  for (let index = lng.days.length - 1; index >= 0; index -= 1) {
    const sendOut = terminal.sendOutGwh[index];
    const day = lng.days[index];
    if (sendOut == null || day === undefined) continue;
    const dtrs = terminal.dtrsGwh[index] ?? null;
    const inventoryGwh = terminal.inventoryGwh[index] ?? null;
    const before = yearBefore(day);
    const at = before === null ? -1 : lng.days.indexOf(before);
    const pastSendOut = at < 0 ? null : (terminal.sendOutGwh[at] ?? null);
    return {
      terminal,
      day,
      sendOut,
      dtrs,
      utilization: percent(sendOut, dtrs),
      inventoryLng: terminal.inventoryLng[index] ?? null,
      dtmiLng: terminal.dtmiLng[index] ?? null,
      fill: percent(terminal.inventoryLng[index], terminal.dtmiLng[index]),
      daysToEmpty: inventoryGwh !== null && sendOut > 0 ? inventoryGwh / sendOut : null,
      estimated: terminal.estimated[index] ?? false,
      yearAgo:
        before === null || pastSendOut === null
          ? null
          : {
              day: before,
              sendOut: pastSendOut,
              utilization: percent(pastSendOut, terminal.dtrsGwh[at]),
            },
      history: lng.days.slice(Math.max(0, index + 1 - HISTORY_DAYS), index + 1).flatMap((each, offset) => {
        const value = terminal.sendOutGwh[Math.max(0, index + 1 - HISTORY_DAYS) + offset];
        return value == null ? [] : [{ day: each, sendOut: value }];
      }),
    };
  }
  return null;
}

/** Every terminal's last reading: the reader's country first, then by country and name. */
export function lngReadings(lng: Lng, first: string | null = null): TerminalReading[] {
  return lng.terminals
    .map((terminal) => latestTerminal(lng, terminal))
    .filter((reading): reading is TerminalReading => reading !== null)
    .sort((a, b) => {
      const rank = (reading: TerminalReading): number => (reading.terminal.country === first ? 0 : 1);
      return (
        rank(a) - rank(b) ||
        a.terminal.country.localeCompare(b.terminal.country) ||
        shortName(a.terminal).localeCompare(shortName(b.terminal))
      );
    });
}

export interface LngProperties {
  id: string;
  /** the map's label: the short name, and the utilization when there is one */
  text: string;
}

/** The terminals as points for the map: from `PLACES` where ALSI's point is missing or wrong. */
export function lngOverlay(lng: Lng): FeatureCollection<Point, LngProperties> {
  const features = lngReadings(lng).flatMap<Feature<Point, LngProperties>>((reading) => {
    const { terminal } = reading;
    const place = PLACES[terminal.id];
    const lon = place?.lon ?? terminal.lon;
    const lat = place?.lat ?? terminal.lat;
    if (lon === null || lat === null) return [];
    const name = shortName(terminal);
    return [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [lon, lat] },
        properties: {
          id: terminal.id,
          text: reading.utilization === null ? name : `${name}\n${String(Math.round(reading.utilization))} %`,
        },
      },
    ];
  });
  return { type: "FeatureCollection", features };
}

/** The number of days of a calendar month ("2026-02"). */
function daysOfMonth(month: string): number {
  const [year, number] = month.split("-").map(Number);
  if (year === undefined || number === undefined) return 0;
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
}

export interface LngMonth {
  /** "2026-11" */
  month: string;
  /** what was sent out in the days reported, GWh */
  sendOutGwh: number;
  /** the days with a send-out */
  days: number;
  /** the send-out against the declared send-out of the same days, %; null without a declared capacity */
  utilization: number | null;
  /** every day of the month is in the data and reported: only such a month is a month's figure */
  complete: boolean;
}

/** A terminal's send-out per calendar month, oldest first; a month with no day reported is left out. */
export function lngMonths(lng: Lng, terminal: Terminal): LngMonth[] {
  const months = new Map<string, { sent: number; days: number; declared: number; measured: number }>();
  lng.days.forEach((day, index) => {
    const sendOut = terminal.sendOutGwh[index];
    if (sendOut == null) return;
    const month = day.slice(0, 7);
    const total = months.get(month) ?? { sent: 0, days: 0, declared: 0, measured: 0 };
    total.sent += sendOut;
    total.days += 1;
    const dtrs = terminal.dtrsGwh[index];
    if (dtrs != null && dtrs > 0) {
      total.declared += dtrs;
      total.measured += sendOut;
    }
    months.set(month, total);
  });
  return [...months.entries()].map(([month, total]) => ({
    month,
    sendOutGwh: total.sent,
    days: total.days,
    utilization: total.declared > 0 ? (total.measured / total.declared) * 100 : null,
    complete: total.days === daysOfMonth(month),
  }));
}

/** The month a year before ("2026-11" → "2025-11"). */
export const monthBefore = (month: string): string =>
  `${String(Number(month.slice(0, 4)) - 1)}${month.slice(4)}`;

export interface LngTotal {
  /** the country added up; null for every terminal in the data */
  country: string | null;
  /** the last gas day every one of the terminals reported */
  day: string;
  terminals: Terminal[];
  /** GWh/d */
  sendOut: number;
  /** send-out against the declared send-out, %; null unless every terminal declared one */
  utilization: number | null;
  /** LNG in the tanks against the declared maximum, %, in GWh; null unless every terminal gave both */
  fill: number | null;
  estimated: boolean;
  /** the same day a year earlier, when every terminal reported it */
  yearAgo: { day: string; sendOut: number } | null;
}

/** The terminals of a country (all of them for null) that reported a send-out at least once. */
function terminalsOf(lng: Lng, country: string | null): Terminal[] {
  return lng.terminals.filter(
    (terminal) =>
      (country === null || terminal.country === country) &&
      terminal.sendOutGwh.some((value) => value != null),
  );
}

/** The sum of a column on one day; null unless every terminal has it. */
function sumOn(
  terminals: readonly Terminal[],
  column: "sendOutGwh" | "dtrsGwh" | "inventoryGwh" | "dtmiGwh",
  index: number,
): number | null {
  let sum = 0;
  for (const terminal of terminals) {
    const value = terminal[column][index];
    if (value == null) return null;
    sum += value;
  }
  return sum;
}

/**
 * A country's terminals added up on the last gas day every one of them reported, so the total is of one day
 * and not a mix of two; null when there is no such day.
 */
export function lngTotal(lng: Lng, country: string | null): LngTotal | null {
  const terminals = terminalsOf(lng, country);
  if (terminals.length === 0) return null;
  for (let index = lng.days.length - 1; index >= 0; index -= 1) {
    const day = lng.days[index];
    const sendOut = sumOn(terminals, "sendOutGwh", index);
    if (day === undefined || sendOut === null) continue;
    const before = yearBefore(day);
    const at = before === null ? -1 : lng.days.indexOf(before);
    const past = at < 0 ? null : sumOn(terminals, "sendOutGwh", at);
    return {
      country,
      day,
      terminals,
      sendOut,
      utilization: percent(sendOut, sumOn(terminals, "dtrsGwh", index)),
      fill: percent(sumOn(terminals, "inventoryGwh", index), sumOn(terminals, "dtmiGwh", index)),
      estimated: terminals.some((terminal) => terminal.estimated[index] === true),
      yearAgo: before === null || past === null ? null : { day: before, sendOut: past },
    };
  }
  return null;
}

/** The countries with a total, in the order given. */
export function lngCountries(lng: Lng, order: readonly string[]): string[] {
  return order.filter((country) => lngTotal(lng, country) !== null);
}
