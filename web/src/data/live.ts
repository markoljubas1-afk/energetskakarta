/**
 * Hourly cross-border flows and day-ahead prices (pipeline/src/energymap/entsoe/live.py).
 * An hour without a value has no arrow and no number: a gap is never drawn as zero.
 */
import type { Feature, FeatureCollection, LineString, Polygon } from "geojson";
import { z } from "zod";

import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import type { Lang } from "../state/url";
import { assetUrl, DataError } from "./current";
import { countryRecord } from "./scope";

export const LiveSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  timezone: z.string(),
  hours: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:00/)),
  flows: z.array(z.object({ from: z.string(), to: z.string(), mw: z.array(z.number().nullable()) })),
  prices: z.record(z.string(), z.object({ zone: z.string(), eurPerMwh: z.array(z.number().nullable()) })),
  /** actual generation, MW per technology per hour (Faza 19); an hour a country did not fully report is null */
  generation: countryRecord(z.record(z.string(), z.array(z.number().nullable()))).optional(),
  missing: z.object({
    flows: z.array(z.string()),
    prices: z.array(z.string()),
    generation: z.array(z.string()).optional(),
  }),
  /** set only on synthetic development data */
  fixture: z.string().optional(),
});
export type Live = z.infer<typeof LiveSchema>;

export type LiveLoad = { kind: "none" } | { kind: "ready"; live: Live };

/**
 * A live document, checked: every column has one value per hour. Shared with the static pages' prerender
 * (Faza 58-B), which read the same file for the price page.
 */
export function checkLive(live: Live): Live {
  const n = live.hours.length;
  const bad =
    live.flows.some((f) => f.mw.length !== n) ||
    Object.values(live.prices).some((p) => p.eurPerMwh.length !== n) ||
    Object.values(live.generation ?? {}).some((techs) => Object.values(techs).some((v) => v.length !== n));
  if (bad) throw new DataError("live data columns do not match its hours");
  return live;
}

function checkedLive(raw: unknown): LiveLoad {
  return { kind: "ready", live: checkLive(LiveSchema.parse(raw)) };
}

export async function loadLive(base: URL, signal: AbortSignal): Promise<LiveLoad> {
  const url = `${assetUrl(base, "live/current.json")}?t=${Math.floor(Date.now() / 300_000)}`;
  const response = await fetch(url, { signal });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`live data returned HTTP ${response.status}`);
  return checkedLive(await response.json());
}

/**
 * Record days (pipeline entsoe/records.py): days on which Croatia set a record in our own daily data, each
 * with the hours around it in the live document's shape, so the map shows a past day as it shows today.
 */
export const RECORD_KINDS = ["wind", "solar", "load_high", "load_low", "renewable_share"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const LiveDaysSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  source: z.string(),
  country: z.string(),
  days: z.array(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      key: z.string().regex(/^live\/days\/\d{4}-\d{2}-\d{2}\.json$/),
      records: z
        .array(z.object({ kind: z.string(), value: z.number(), unit: z.enum(["MWh", "share"]) }))
        .min(1),
    }),
  ),
  missing: z.array(z.string()),
});
export type LiveDays = z.infer<typeof LiveDaysSchema>;
export type LiveDay = LiveDays["days"][number];

export const LIVE_DAYS_KEY = "live/days/index.json";

/** The list of record days; null when the bucket has none (the layer then simply offers today). */
export async function loadLiveDays(base: URL, signal: AbortSignal): Promise<LiveDays | null> {
  const response = await fetch(assetUrl(base, LIVE_DAYS_KEY), { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new DataError(`record days returned HTTP ${response.status}`);
  return LiveDaysSchema.parse(await response.json());
}

export async function loadLiveDay(base: URL, key: string, signal: AbortSignal): Promise<LiveLoad> {
  const response = await fetch(assetUrl(base, key), { signal });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`record day returned HTTP ${response.status}`);
  return checkedLive(await response.json());
}

/** Noon of a record day in the document's own clock: the hour the map opens that day at. */
export function noonOf(live: Live, day: string): Date | null {
  const hour = live.hours.find((each) => each.startsWith(`${day}T12`));
  return hour === undefined ? null : new Date(Date.parse(hour) + 60_000);
}

/** A point well inside each country: the fallback end of an arrow, and where gas figures stand. */
export const COUNTRY_ANCHORS: Record<CountryCode, [number, number]> = {
  HR: [16.3, 45.45],
  SI: [14.5, 46.25],
  HU: [19.2, 47.1],
  RS: [20.8, 44.0],
  BA: [17.8, 44.2],
  ME: [19.2, 42.8],
  IT: [12.4, 42.9],
  AT: [14.6, 47.55],
  AL: [20.05, 41.1],
  XK: [20.9, 42.6],
};

type Point = [number, number];

/**
 * Where a border's arrow starts and ends: one point on each side, near the shared border, so the arc
 * never crosses a third country (an arc between country centres drew Austria → Italy over Slovenia and
 * Croatia). Keyed as the pipeline names borders (entsoe/live.py BORDERS); a border not listed here falls
 * back to the country points. Checked against Natural Earth outlines in live.geometry.test.ts. HU-SI and RS-HR stay nearer the border:
 * reaching further in, their arcs would cross Croatia and Bosnia and Herzegovina.
 */
export const BORDER_ENDS: Readonly<Record<string, readonly [Point, Point]>> = {
  "AT-HU": [
    [15.82, 47.5],
    [17.41, 47.35],
  ],
  "AT-IT": [
    [12.81, 47.03],
    [12.12, 46.01],
  ],
  "AT-SI": [
    [14.75, 47.17],
    [14.69, 46.39],
  ],
  "HU-HR": [
    [18.32, 46.47],
    [16.93, 45.71],
  ],
  "HU-RS": [
    [19.34, 46.69],
    [19.95, 45.39],
  ],
  "HU-SI": [
    [16.88, 46.8],
    [15.8, 46.59],
  ],
  "SI-HR": [
    [14.77, 46.07],
    [15.85, 45.59],
  ],
  "SI-IT": [
    [14.14, 46.16],
    [13.42, 45.81],
  ],
  "RS-BA": [
    [20.12, 44.09],
    [18.52, 44.2],
  ],
  "RS-HR": [
    [19.51, 45.01],
    [18.53, 45.37],
  ],
  "RS-ME": [
    [20.38, 43.66],
    [19.42, 42.94],
  ],
  "ME-BA": [
    [19.02, 42.94],
    [18.21, 43.75],
  ],
  // across the Adriatic: from the Montenegrin coast to the Abruzzo coast, clear of Croatia
  "ME-IT": [
    [18.8, 42.33],
    [14.07, 42.36],
  ],
  "BA-HR": [
    [17.54, 44.27],
    [16.71, 45.28],
  ],
  "RS-XK": [
    [20.93, 43.54],
    [20.99, 42.7],
  ],
  "ME-AL": [
    [19.35, 42.62],
    [19.86, 41.61],
  ],
  "ME-XK": [
    [19.58, 42.77],
    [20.6, 42.65],
  ],
  "AL-XK": [
    [20.18, 41.56],
    [20.69, 42.46],
  ],
};

/** The two ends of a border's arrow, in the order of `from` and `to`. */
export function borderEnds(from: CountryCode, to: CountryCode): readonly [Point, Point] {
  const ends = BORDER_ENDS[`${from}-${to}`];
  if (ends) return ends;
  const back = BORDER_ENDS[`${to}-${from}`];
  if (back) return [back[1], back[0]];
  return [COUNTRY_ANCHORS[from], COUNTRY_ANCHORS[to]];
}

/**
 * Where a country's price stands. Italy's is the northern zone's (IT_NORD), so it stands in Veneto, not
 * at the country point in central Italy.
 */
export const PRICE_AT: Record<CountryCode, Point> = { ...COUNTRY_ANCHORS, IT: [11.9, 45.55] };

/**
 * Short country names under a flow's MW ("SLO → HR"): in Croatian as Croatian papers write them, in English the
 * ISO codes.
 */
const COUNTRY_SHORT: Record<Lang, Record<CountryCode, string>> = {
  hr: {
    HR: "HR",
    SI: "SLO",
    HU: "HU",
    RS: "SRB",
    BA: "BiH",
    ME: "CG",
    IT: "ITA",
    AT: "AUT",
    AL: "ALB",
    XK: "KOS",
  },
  en: { HR: "HR", SI: "SI", HU: "HU", RS: "RS", BA: "BA", ME: "ME", IT: "IT", AT: "AT", AL: "AL", XK: "XK" },
};

/** "SLO → HR": who sends and who receives, in the direction the power goes. */
export const flowPair = (lang: Lang, from: CountryCode, to: CountryCode): string =>
  `${COUNTRY_SHORT[lang][from]} → ${COUNTRY_SHORT[lang][to]}`;

/**
 * Countries with no day-ahead power exchange: Bosnia and Herzegovina has none, so ENTSO-E has no price for it
 * (the pipeline lists it in `missing.prices`). The map hatches them and says so. A country whose price has only
 * not arrived is left uncoloured and unnamed on the map (owner, 2026-12-19: it may be a passing gap upstream);
 * the live bar's note names it.
 */
export const NO_EXCHANGE: readonly CountryCode[] = ["BA"];

/** Which price zone stands for a country on the map; Italy's northern zone borders the region. */
export const COUNTRY_PRICE_ZONE: Record<CountryCode, string> = {
  HR: "HR",
  SI: "SI",
  HU: "HU",
  RS: "RS",
  BA: "BA",
  ME: "ME",
  AT: "AT",
  IT: "IT_NORD",
  AL: "AL",
  XK: "XK",
};

/**
 * "2026-09-16T13+02": the local hour and its UTC offset, used in links. The offset keeps the two
 * 02:00 hours of the day the clocks go back apart.
 */
export const hourKey = (iso: string): string => `${iso.slice(0, 13)}${iso.slice(-6, -3)}`;

/** The hour to show: the one in the link, else the hour containing `now`, else the last hour. */
export function pickHour(live: Live, wanted: string | null, now: Date): number {
  if (wanted) {
    // exact key first; links made before offsets were added carry only the local hour
    const exact = live.hours.findIndex((h) => hourKey(h) === wanted);
    const legacy = live.hours.findIndex((h) => h.slice(0, 13) === wanted);
    const index = exact >= 0 ? exact : legacy;
    if (index >= 0) return index;
  }
  const t = now.getTime();
  const index = live.hours.findIndex((h) => {
    const start = Date.parse(h);
    return t >= start && t < start + 3_600_000;
  });
  return index >= 0 ? index : live.hours.length - 1;
}

/** The date it is at `now` where the data is from ("2026-09-16"), whatever the visitor's own time zone. */
export const localDate = (live: Live, now: Date): string =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: live.timezone }).format(now);

/**
 * The hour's day as seen at `now`: yesterday (-1), today (0) or tomorrow (1); null for a day further off, which
 * only its date names. Counted from the clock and not from the document: after midnight, until the next hourly
 * document comes, its middle day is already yesterday.
 */
export function dayOf(live: Live, index: number, now: Date): -1 | 0 | 1 | null {
  const day = Date.parse(live.hours[index]?.slice(0, 10) ?? "");
  const days = (day - Date.parse(localDate(live, now))) / 86_400_000;
  return days === -1 || days === 0 || days === 1 ? days : null;
}

const isCountry = (code: string): code is CountryCode =>
  (SCOPE_COUNTRIES as readonly string[]).includes(code);

const bezier = (a: Point, c: Point, b: Point, t: number): Point => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1],
];

/** A bowed arc from `from` to `to`. The bow side is fixed per border, so a reversal keeps the same arc. */
export function arc(from: Point, to: Point, reversed: boolean, steps = 24): Point[] {
  // Always built from → to, so the bow is on the same side whichever way the power flows;
  // a reversed flow walks the same points backwards.
  const control: Point = [
    (from[0] + to[0]) / 2 - (to[1] - from[1]) * 0.18,
    (from[1] + to[1]) / 2 + (to[0] - from[0]) * 0.18,
  ];
  const points = Array.from({ length: steps + 1 }, (_, i) => bezier(from, control, to, i / steps));
  return reversed ? points.reverse() : points;
}

function arrowhead(line: Point[], size: number): Point[] {
  const i = Math.round(line.length * 0.58);
  const tip = line[i] ?? line[line.length - 1];
  const back = line[i - 1] ?? line[0];
  if (!tip || !back) return [];
  const length = Math.hypot(tip[0] - back[0], tip[1] - back[1]) || 1;
  const d: Point = [(tip[0] - back[0]) / length, (tip[1] - back[1]) / length];
  const n: Point = [-d[1], d[0]];
  const front: Point = [tip[0] + d[0] * size, tip[1] + d[1] * size];
  const left: Point = [tip[0] + n[0] * size * 0.6, tip[1] + n[1] * size * 0.6];
  const right: Point = [tip[0] - n[0] * size * 0.6, tip[1] - n[1] * size * 0.6];
  return [front, left, right, front];
}

export interface LiveLabel {
  key: string;
  lng: number;
  lat: number;
  kind: "flow" | "price" | "noExchange";
  mw?: number;
  eur?: number;
  from?: CountryCode;
  to?: CountryCode;
  country?: CountryCode;
}

/**
 * Which label keeps its place when two would overlap (lower first; map/labelCollision.ts). Flows that touch
 * Croatia come first, the map's own country; then prices and "no exchange" (the colour says the price too);
 * then the other flows. Never the size of the flow: that changes by the hour, and labels would come and go as
 * the day plays.
 */
export function labelPriority(label: LiveLabel): number {
  if (label.kind !== "flow") return 1;
  return label.from === "HR" || label.to === "HR" ? 0 : 2;
}

export interface LiveOverlay {
  features: FeatureCollection<LineString | Polygon>;
  labels: LiveLabel[];
  /** EUR/MWh at the hour, only for countries that have a price then (the map fills those; Faza 18-2) */
  prices: Partial<Record<CountryCode, number>>;
  /** countries with no exchange: the map hatches them */
  noExchange: readonly CountryCode[];
}

export interface FlowRow {
  from: CountryCode;
  to: CountryCode;
  /** positive MW in the direction from → to */
  mw: number | null;
}

/** Net flows at an hour, oriented in the direction the power actually goes. */
export function flowsAt(live: Live, index: number): FlowRow[] {
  return live.flows.flatMap((flow) => {
    if (!isCountry(flow.from) || !isCountry(flow.to)) return [];
    const value = flow.mw[index] ?? null;
    if (value !== null && value < 0) return [{ from: flow.to, to: flow.from, mw: -value }];
    return [{ from: flow.from, to: flow.to, mw: value }];
  });
}

export interface FlowHour {
  index: number;
  /** the hour's start, as the document writes it */
  hour: string;
}

/**
 * The latest hour, not after `now`, in which any border on the map reported its flow; null when none did.
 * Asked of the flows and not of `generatedAt`: a file can be published on time with no new flows in it.
 */
export function latestFlowHour(live: Live, now: Date): FlowHour | null {
  for (let index = live.hours.length - 1; index >= 0; index -= 1) {
    const hour = live.hours[index];
    if (hour === undefined || Date.parse(hour) > now.getTime()) continue;
    if (flowsAt(live, index).some((flow) => flow.mw !== null)) return { index, hour };
  }
  return null;
}

export interface PriceRow {
  country: CountryCode;
  zone: string;
  eur: number | null;
}

export function pricesAt(live: Live, index: number): PriceRow[] {
  return SCOPE_COUNTRIES.flatMap((country) => {
    const zone = COUNTRY_PRICE_ZONE[country];
    const series = live.prices[zone];
    if (!series) return [];
    return [{ country, zone, eur: series.eurPerMwh[index] ?? null }];
  });
}

export function overlay(live: Live, index: number): LiveOverlay {
  const features: Feature<LineString | Polygon>[] = [];
  const labels: LiveLabel[] = [];
  const prices: Partial<Record<CountryCode, number>> = {};
  for (const flow of live.flows) {
    if (!isCountry(flow.from) || !isCountry(flow.to)) continue;
    const value = flow.mw[index];
    if (value === null || value === undefined) continue;
    const reversed = value < 0;
    const [start, end] = borderEnds(flow.from, flow.to);
    const line = arc(start, end, reversed);
    const mw = Math.abs(value);
    const [from, to] = reversed ? [flow.to, flow.from] : [flow.from, flow.to];
    const properties = { mw, from, to };
    features.push({ type: "Feature", geometry: { type: "LineString", coordinates: line }, properties });
    if (mw > 0) {
      const head = arrowhead(line, 0.2);
      if (head.length)
        features.push({ type: "Feature", geometry: { type: "Polygon", coordinates: [head] }, properties });
    }
    const middle = line[Math.round(line.length / 2)];
    if (middle)
      labels.push({
        key: `flow-${flow.from}-${flow.to}`,
        lng: middle[0],
        lat: middle[1],
        kind: "flow",
        mw,
        from,
        to,
      });
  }
  for (const price of pricesAt(live, index)) {
    if (price.eur === null) continue;
    prices[price.country] = price.eur;
    const [lng, lat] = PRICE_AT[price.country];
    labels.push({
      key: `price-${price.country}`,
      lng,
      lat,
      kind: "price",
      eur: price.eur,
      country: price.country,
    });
  }
  for (const country of NO_EXCHANGE) {
    const [lng, lat] = PRICE_AT[country];
    labels.push({ key: `noexchange-${country}`, lng, lat, kind: "noExchange", country });
  }
  return {
    features: { type: "FeatureCollection", features },
    labels,
    prices,
    noExchange: NO_EXCHANGE,
  };
}

/** First and last index of the calendar day (in the document's local time) that `index` falls on. */
export function dayRange(live: Live, index: number): [number, number] {
  const day = live.hours[index]?.slice(0, 10);
  let first = index;
  let last = index;
  while (first > 0 && live.hours[first - 1]?.slice(0, 10) === day) first--;
  while (last < live.hours.length - 1 && live.hours[last + 1]?.slice(0, 10) === day) last++;
  return [first, last];
}

export interface FreeHour {
  index: number;
  /** the hour as the live data writes it */
  hour: string;
  eur: number;
}

/**
 * The hours of the day `index` falls on in which a country's day-ahead price is zero or below: the market
 * had more electricity on offer than anyone wanted, and sellers paid to deliver it. A wholesale price; a
 * household's tariff does not follow it.
 */
export function freeHours(live: Live, country: CountryCode, index: number): FreeHour[] {
  const series = live.prices[COUNTRY_PRICE_ZONE[country]]?.eurPerMwh;
  if (!series) return [];
  const [first, last] = dayRange(live, index);
  const hours: FreeHour[] = [];
  for (let at = first; at <= last; at += 1) {
    const eur = series[at];
    const hour = live.hours[at];
    if (eur != null && eur <= 0 && hour !== undefined) hours.push({ index: at, hour, eur });
  }
  return hours;
}

/** The country whose free hours a day's notice lists: `home` when it has any, else the one with the most. */
export function freeDay(
  live: Live,
  index: number,
  home: CountryCode = "HR",
): { country: CountryCode; hours: FreeHour[] } | null {
  const days = SCOPE_COUNTRIES.map((country) => ({ country, hours: freeHours(live, country, index) })).filter(
    (day) => day.hours.length > 0,
  );
  return (
    days.find((day) => day.country === home) ??
    days.sort((a, b) => b.hours.length - a.hours.length)[0] ??
    null
  );
}
