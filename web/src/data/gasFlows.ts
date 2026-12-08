/**
 * What entered a country's gas transmission system on a gas day and where it went
 * (pipeline/src/energymap/gas/flows.py), from the ENTSOG Transparency Platform.
 *
 * What the figures are: the transmission operator's own report of the physical flow at each of its points
 * (the LNG terminal, production, storage, each border point in both directions, and the exit to consumers
 * and distribution), usually still marked provisional. What they are not: a statement of who "covered"
 * the country's needs. Gas that enters also leaves across the border and into storage, and the difference
 * between what entered and what left stays in the pipes.
 */
import type { Feature, FeatureCollection, Point as GeoPoint } from "geojson";
import { z } from "zod";

import { assetUrl, DataError } from "./current";
import { countryRecord } from "./scope";

const POINT_KINDS = ["LNG", "PRD", "UGS", "ITP", "VIP", "FNC", "DIS", "OTHER"] as const;
export type PointKind = (typeof POINT_KINDS)[number];

/** Where a point is on the earth, and the OpenStreetMap object that says so (Faza 45-3). */
const PlaceSchema = z.object({
  lon: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
  source: z.string().min(1),
  sourceId: z.string().min(1),
  license: z.string().min(1),
  retrievedAt: z.string(),
  what: z.string(),
});

/**
 * The net flow across one border crossing, as the operator of one side reports it (2026-11-27): one side
 * only, so nothing is counted twice. A positive figure went into `country`.
 */
const BorderSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  country: z.string().length(2),
  neighbour: z.string().length(2),
  operator: z.string().min(1),
  points: z.array(z.string().min(1)).min(1),
  /** where the pipeline crosses the border */
  place: PlaceSchema,
  /** lon, lat of a point on the same pipeline inside `country`: the way an arrow into it points */
  inside: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  /** kWh/d into `country`; null: a point of the crossing gave no figure that day */
  netKwhPerDay: z.array(z.number().nullable()),
  status: z.array(z.enum(["P", "C"]).nullable()),
});
export type GasBorder = z.infer<typeof BorderSchema>;

export const GasFlowsSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  source: z.string().min(1),
  sourceUrl: z.url(),
  unit: z.literal("kWh/d"),
  /** gas days, ascending */
  days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1),
  countries: countryRecord(
    z.object({
      operatorKey: z.string(),
      operator: z.string(),
      points: z.array(
        z.object({
          key: z.string().min(1),
          label: z.string(),
          kind: z.enum(POINT_KINDS),
          direction: z.enum(["entry", "exit"]),
          /** the country across the border, for an interconnection */
          neighbour: z.string().nullable(),
          kwhPerDay: z.array(z.number().nonnegative().nullable()),
          /** P provisional, C confirmed; null: the platform gave neither, or no figure */
          status: z.array(z.enum(["P", "C"]).nullable()),
          /** absent or null: a sum over the country, or a point nobody placed */
          place: PlaceSchema.nullish(),
        }),
      ),
    }),
  ),
  missing: z.array(z.string()),
  /** absent in a document written before the borders were */
  borders: z.array(BorderSchema).default([]),
});
export type GasFlows = z.infer<typeof GasFlowsSchema>;
type Point = GasFlows["countries"][string]["points"][number];

export type GasFlowsLoad = { kind: "none" } | { kind: "ready"; flows: GasFlows };

export const GAS_FLOWS_KEY = "live/gasflows.json";

export async function loadGasFlows(base: URL, signal: AbortSignal): Promise<GasFlowsLoad> {
  const url = `${assetUrl(base, GAS_FLOWS_KEY)}?t=${Math.floor(Date.now() / 3_600_000)}`;
  const response = await fetch(url, { signal });
  if (response.status === 404) return { kind: "none" };
  if (!response.ok) throw new DataError(`gas flows returned HTTP ${response.status}`);
  const flows = GasFlowsSchema.parse(await response.json());
  for (const [country, system] of Object.entries(flows.countries)) {
    for (const point of system.points) {
      if (point.kwhPerDay.length !== flows.days.length || point.status.length !== flows.days.length) {
        throw new DataError(`gas flows: ${country} ${point.key} does not have one value per day`);
      }
    }
  }
  for (const border of flows.borders) {
    if (border.netKwhPerDay.length !== flows.days.length || border.status.length !== flows.days.length) {
      throw new DataError(`gas flows: border ${border.id} does not have one value per day`);
    }
  }
  return { kind: "ready", flows };
}

export interface FlowRow {
  key: string;
  /** the platform's own name of the point */
  label: string;
  kind: PointKind;
  direction: "entry" | "exit";
  neighbour: string | null;
  kwh: number;
  /** its part of everything that entered (or left), 0 to 1; 0 when nothing did */
  share: number;
  /**
   * Another point of the same kind is on the same side (Hungary has two storage points, and its
   * distribution and its direct customers apart): the kind's name alone would not tell them apart.
   */
  shared: boolean;
}

export interface Balance {
  country: string;
  operator: string;
  /** the gas day the figures are of */
  day: string;
  /** largest first; a point through which nothing flowed is kept, with a zero */
  entries: FlowRow[];
  exits: FlowRow[];
  enteredKwh: number;
  leftKwh: number;
  /** what left to final consumers and distribution inside the country; null when no such point reports */
  consumersKwh: number | null;
  /** at least one figure of the day is still provisional */
  provisional: boolean;
  /**
   * What went to consumers on average over the seven gas days before this one; null unless every one of
   * those seven days is in the data with a figure (an average of the days that happen to be there misleads).
   */
  usualConsumersKwh: number | null;
}

/** The days the day's deliveries are compared with. */
export const USUAL_DAYS = 7;

/** What left to consumers and distribution on the day at `index`; null when a point has no figure. */
function consumersOn(points: readonly Point[], index: number): number | null {
  const exits = points.filter(
    (point) => point.direction === "exit" && (point.kind === "FNC" || point.kind === "DIS"),
  );
  if (exits.length === 0 || index < 0) return null;
  let total = 0;
  for (const point of exits) {
    const kwh = point.kwhPerDay[index];
    if (kwh == null) return null;
    total += kwh;
  }
  return total;
}

function usualBefore(points: readonly Point[], index: number): number | null {
  let total = 0;
  for (let back = 1; back <= USUAL_DAYS; back += 1) {
    const kwh = consumersOn(points, index - back);
    if (kwh === null) return null;
    total += kwh;
  }
  return total / USUAL_DAYS;
}

function side(points: readonly Point[], direction: "entry" | "exit", index: number): [FlowRow[], number] {
  const rows = points
    .filter((point) => point.direction === direction)
    .map((point) => ({ point, kwh: point.kwhPerDay[index] ?? 0 }));
  const total = rows.reduce((sum, row) => sum + row.kwh, 0);
  // consumers and distribution are one name in the reader's words, whichever of the two kinds reports them
  const group = (kind: PointKind): string => (kind === "DIS" ? "FNC" : kind);
  const count = new Map<string, number>();
  for (const { point } of rows) count.set(group(point.kind), (count.get(group(point.kind)) ?? 0) + 1);
  return [
    rows
      .map(({ point, kwh }) => ({
        key: point.key,
        label: point.label,
        kind: point.kind,
        direction,
        neighbour: point.neighbour,
        kwh,
        share: total > 0 ? kwh / total : 0,
        shared: (count.get(group(point.kind)) ?? 0) > 1,
      }))
      .sort((a, b) => b.kwh - a.kwh || a.label.localeCompare(b.label)),
    total,
  ];
}

/**
 * A country's balance on the last gas day that every one of its points reported: a day with a point
 * missing would show a system that does not add up. Null when the country is not in the data, or no day is
 * complete, or nothing entered on it.
 */
export function balance(flows: GasFlows, country: string): Balance | null {
  const system = flows.countries[country];
  if (!system || system.points.length === 0) return null;
  for (let index = flows.days.length - 1; index >= 0; index -= 1) {
    if (system.points.some((point) => point.kwhPerDay[index] == null)) continue;
    return balanceOn(flows, country, index);
  }
  return null;
}

/**
 * A country's balance on the gas day at `index`; null when a point did not report that day, or nothing
 * entered on it.
 */
function balanceOn(flows: GasFlows, country: string, index: number): Balance | null {
  const system = flows.countries[country];
  const day = flows.days[index];
  if (!system || system.points.length === 0 || day === undefined) return null;
  if (system.points.some((point) => point.kwhPerDay[index] == null)) return null;
  const [entries, enteredKwh] = side(system.points, "entry", index);
  const [exits, leftKwh] = side(system.points, "exit", index);
  if (!(enteredKwh > 0)) return null;
  return {
    country,
    operator: system.operator,
    day,
    entries,
    exits,
    enteredKwh,
    leftKwh,
    consumersKwh: consumersOn(system.points, index),
    provisional: system.points.some((point) => point.status[index] === "P"),
    usualConsumersKwh: usualBefore(system.points, index),
  };
}

/**
 * The balances of every gas day in the data that has one, oldest first, up to the day `balance` gives:
 * the days the bar lets the reader go back through. Empty when `balance` is null.
 */
export function balances(flows: GasFlows, country: string): Balance[] {
  const latest = balance(flows, country);
  if (!latest) return [];
  const days: Balance[] = [];
  for (let index = 0; index < flows.days.length; index += 1) {
    const day = balanceOn(flows, country, index);
    if (day) days.push(day);
    if (flows.days[index] === latest.day) break;
  }
  return days;
}

/** The countries that have a balance, in the order given. */
export function flowCountries(flows: GasFlows, order: readonly string[]): string[] {
  return order.filter((code) => balance(flows, code) !== null);
}

export interface FlowPointProperties {
  key: string;
  /** the larger of what entered and what left through the point that day, in kWh */
  kwh: number;
  direction: "entry" | "exit";
  /** the point's name and its flow, in the reader's words */
  text: string;
}

/**
 * The points of a country's system that are one place on the earth, as points for the map, each with its
 * flow on the gas day `day`: the circle's size on the map. A border point reports both directions; the one
 * that carried more that day is the one shown. Empty when the day has no balance.
 */
export function flowOverlay(
  flows: GasFlows,
  country: string,
  day: string,
  describe: (row: FlowRow) => string,
): FeatureCollection<GeoPoint, FlowPointProperties> {
  const system = flows.countries[country];
  const balance = balanceOn(flows, country, flows.days.indexOf(day));
  const features: Feature<GeoPoint, FlowPointProperties>[] = [];
  if (system && balance) {
    const rows = [...balance.entries, ...balance.exits];
    // a border point has its arrow (borderOverlay), which says more than a circle can: which way, and net
    const seen = new Set<string>(flows.borders.flatMap((border) => border.points));
    for (const point of system.points) {
      if (!point.place || seen.has(point.key)) continue;
      seen.add(point.key);
      const row = rows
        .filter((each) => each.key === point.key)
        .reduce<FlowRow | null>((best, each) => (best === null || each.kwh > best.kwh ? each : best), null);
      if (!row) continue;
      features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [point.place.lon, point.place.lat] },
        properties: { key: row.key, kwh: row.kwh, direction: row.direction, text: describe(row) },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

export interface BorderFlow {
  border: GasBorder;
  /** the gas day */
  day: string;
  /** the country the gas went from, and the one it went into; for a day with no flow, the border's own two */
  from: string;
  to: string;
  /** what went across, net, kWh; 0 when nothing did */
  kwh: number;
  provisional: boolean;
}

/** Every border's net flow on the gas day `day`, largest first; a border without a figure that day is left out. */
export function borderFlows(flows: GasFlows, day: string): BorderFlow[] {
  const index = flows.days.indexOf(day);
  if (index < 0) return [];
  return flows.borders
    .flatMap((border) => {
      const net = border.netKwhPerDay[index];
      if (net == null) return [];
      const inward = net >= 0;
      return [
        {
          border,
          day,
          from: inward ? border.neighbour : border.country,
          to: inward ? border.country : border.neighbour,
          kwh: Math.abs(net),
          provisional: border.status[index] !== "C",
        },
      ];
    })
    .sort((a, b) => b.kwh - a.kwh || a.border.label.localeCompare(b.border.label));
}

/** One border crossing over the days the data has: its daily net flow, and what went each way in all. */
export interface CrossingHistory {
  border: GasBorder;
  /** oldest first; kWh into the border's own country (negative: into the neighbour), null without a figure */
  days: { day: string; kwh: number | null }[];
  /** kWh that went, summed over the days with a figure, into the border's own country and into the neighbour */
  intoCountry: number;
  intoNeighbour: number;
}

/** The crossing `id` over the data's days; null when the data has no such crossing. */
export function crossingHistory(flows: GasFlows, id: string): CrossingHistory | null {
  const border = flows.borders.find((each) => each.id === id);
  if (!border) return null;
  let intoCountry = 0;
  let intoNeighbour = 0;
  const days = flows.days.map((day, index) => {
    const kwh = border.netKwhPerDay[index] ?? null;
    if (kwh !== null && kwh > 0) intoCountry += kwh;
    if (kwh !== null && kwh < 0) intoNeighbour -= kwh;
    return { day, kwh };
  });
  return { border, days, intoCountry, intoNeighbour };
}

/** The latest gas day on which at least one border has a figure; null when none has. */
export function latestBorderDay(flows: GasFlows): string | null {
  for (let index = flows.days.length - 1; index >= 0; index -= 1) {
    if (flows.borders.some((border) => border.netKwhPerDay[index] != null)) return flows.days[index] ?? null;
  }
  return null;
}

export interface CrossingProperties {
  id: string;
  /** what went across, net, kWh */
  kwh: number;
  /** the way the gas went (or, with nothing across, the way into the border's own country) as a unit vector,
   * east and north, in a plane where a degree is as long both ways at the crossing's latitude */
  east: number;
  north: number;
  /** the crossing's name, and what went across in the reader's words */
  name: string;
  detail: string;
}

/** A part of a unit vector, to six places; never -0, which a reader of the data would not expect. */
const unitPart = (value: number): number => Math.round(value * 1e6) / 1e6 || 0;

/**
 * The borders' flows on the gas day `day`, one point per crossing where the pipeline crosses the border,
 * with the way the gas went net along the pipeline. The map draws each as an arrow of a fixed size on
 * the screen (map/gasArrows.ts), so the shape depends on the zoom and is not made here.
 */
export function borderOverlay(
  flows: GasFlows,
  day: string,
  describe: (flow: BorderFlow) => string,
): FeatureCollection<GeoPoint, CrossingProperties> {
  const features: Feature<GeoPoint, CrossingProperties>[] = [];
  for (const flow of borderFlows(flows, day)) {
    const { border, kwh } = flow;
    const { lon, lat } = border.place;
    // distances east are shorter at this latitude: work in a plane where a degree is the same both ways
    const scale = Math.cos((lat * Math.PI) / 180) || 1;
    const east = (border.inside[0] - lon) * scale;
    const north = border.inside[1] - lat;
    const length = Math.hypot(east, north);
    if (!(length > 0)) continue;
    const inward = flow.to === border.country ? 1 : -1;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lon, lat] },
      properties: {
        id: border.id,
        kwh,
        east: unitPart((inward * east) / length),
        north: unitPart((inward * north) / length),
        name: border.label,
        detail: describe(flow),
      },
    });
  }
  return { type: "FeatureCollection", features };
}
