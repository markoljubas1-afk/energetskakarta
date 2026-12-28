/** Per-country totals from `stats.json` (pipeline/src/energymap/products.py). */
import { z } from "zod";

import {
  isOneOf,
  PLANNED_PHASES,
  STATUSES,
  TECHNOLOGIES,
  VOLTAGE_CLASSES,
  type CountryCode,
  type PlannedPhase,
  type Status,
  type Technology,
  type VoltageClass,
} from "../domain";
import type { I18n } from "../i18n";

const PlantBucket = z.object({
  count: z.number().int(),
  capacityMw: z.number(),
  withCapacity: z.number().int(),
  /** of planned plants: MW by phase; absent in builds made before the phases */
  phaseMw: z.record(z.string(), z.number()).optional(),
});

const ChargerBucket = z.object({
  count: z.number().int(),
  fast: z.number().int(),
  /** neither a power nor a plug is recorded: these may be fast or not */
  unknownSpeed: z.number().int(),
  withOperator: z.number().int(),
  /** stations that have the plug, by its kind */
  sockets: z.record(z.string(), z.number().int()),
  /** the largest first: name, stations, fast ones */
  operators: z.array(z.tuple([z.string(), z.number().int(), z.number().int()])),
  /** from the hand-kept list; absent in builds made before it */
  handKept: z.object({ added: z.number().int(), completed: z.number().int() }).optional(),
});
export type ChargerStats = z.infer<typeof ChargerBucket>;

export const StatsSchema = z.object({
  version: z.literal(1),
  voltageClasses: z.array(z.string()),
  note: z.string(),
  plants: z.record(z.string(), z.record(z.string(), z.record(z.string(), PlantBucket))),
  substations: z.record(z.string(), z.record(z.string(), z.number())),
  lineKm: z.record(z.string(), z.record(z.string(), z.record(z.string(), z.number()))),
  /** absent in builds made before data centres were added */
  datacenters: z
    .record(
      z.string(),
      z.record(
        z.string(),
        z.object({ count: z.number().int(), powerMw: z.number(), withPower: z.number().int() }),
      ),
    )
    .optional(),
  /** charging stations in operation by country; absent in builds made before the page about them */
  chargers: z.record(z.string(), ChargerBucket).optional(),
});
export type Stats = z.infer<typeof StatsSchema>;

export interface TechnologyTotal {
  technology: Technology;
  operatingMw: number;
  pipelineMw: number;
  /** every status: operating, under construction, planned */
  plants: number;
  /** operating only, to stand next to `operatingMw` */
  operatingPlants: number;
  /** the pipeline by status, so a page can say how much is being built and how much only planned (Faza V-2) */
  constructionPlants: number;
  constructionMw: number;
  plannedPlants: number;
  plannedMw: number;
  plantsWithoutCapacity: number;
}

export interface CountrySummary {
  technologies: TechnologyTotal[];
  operatingMw: number;
  /** under construction and planned together, and each on its own */
  pipelineMw: number;
  constructionMw: number;
  plannedMw: number;
  /** `plannedMw` by phase; null when nothing is planned or the build does not tell the phases */
  plannedPhases: Record<PlannedPhase | "unknown", number> | null;
  lineKm: { voltage: VoltageClass; km: number }[];
  substations: number;
  /** Data centres: how many, and the published power of those that state one. */
  datacenters: { count: number; powerMw: number; withPower: number };
}

export function emptyTotal(technology: Technology): TechnologyTotal {
  return {
    technology,
    operatingMw: 0,
    pipelineMw: 0,
    plants: 0,
    operatingPlants: 0,
    constructionPlants: 0,
    constructionMw: 0,
    plannedPlants: 0,
    plannedMw: 0,
    plantsWithoutCapacity: 0,
  };
}

/** Add one status bucket (from stats.json or the plant grid) to a technology's total. */
export function addBucket(
  total: TechnologyTotal,
  status: Status,
  count: number,
  withCapacity: number,
  capacityMw: number,
): void {
  if (status === "operating") {
    total.operatingMw += capacityMw;
    total.operatingPlants += count;
  } else {
    total.pipelineMw += capacityMw;
    if (status === "construction") {
      total.constructionPlants += count;
      total.constructionMw += capacityMw;
    } else {
      total.plannedPlants += count;
      total.plannedMw += capacityMw;
    }
  }
  total.plants += count;
  total.plantsWithoutCapacity += count - withCapacity;
}

/** Below this a sum of decimals is only what rounding leaves, not a plant. */
const NO_MW = 0.05;

/** "u pripremi 2,2 GW · najavljeno 1,8 GW": the phases that have any capacity. */
export function phasesText(
  phases: NonNullable<CountrySummary["plannedPhases"]>,
  i18n: Pick<I18n, "t" | "power">,
): string {
  return ([...PLANNED_PHASES, "unknown"] as const)
    .filter((phase) => phases[phase] >= NO_MW)
    .map((phase) => `${i18n.t(`phase_${phase}`)} ${i18n.power(phases[phase])}`)
    .join(" · ");
}

/** The capacity of all technologies together, by standing. */
export function capacitySums(
  technologies: readonly TechnologyTotal[],
): Pick<CountrySummary, "operatingMw" | "pipelineMw" | "constructionMw" | "plannedMw"> {
  const sum = (key: "operatingMw" | "pipelineMw" | "constructionMw" | "plannedMw"): number =>
    technologies.reduce((total, row) => total + row[key], 0);
  return {
    operatingMw: sum("operatingMw"),
    pipelineMw: sum("pipelineMw"),
    constructionMw: sum("constructionMw"),
    plannedMw: sum("plannedMw"),
  };
}

/** Aggregate one country, or all given countries when `country` is "ALL". */
export function summarize(
  stats: Stats,
  country: CountryCode | "ALL",
  all: readonly CountryCode[],
): CountrySummary {
  const codes = country === "ALL" ? all : [country];
  const tech = new Map<Technology, TechnologyTotal>();
  const km = new Map<VoltageClass, number>();
  let substations = 0;
  const phases = { pre_construction: 0, announced: 0 };
  let phasesKnown = true;
  const centres = { count: 0, powerMw: 0, withPower: 0 };

  for (const code of codes) {
    for (const [rawTech, byStatus] of Object.entries(stats.plants[code] ?? {})) {
      const technology = isOneOf(TECHNOLOGIES, rawTech) ? rawTech : "other";
      const total = tech.get(technology) ?? emptyTotal(technology);
      for (const [status, bucket] of Object.entries(byStatus)) {
        if (!isOneOf(STATUSES, status)) continue;
        addBucket(total, status, bucket.count, bucket.withCapacity, bucket.capacityMw);
        if (status !== "planned") continue;
        if (!bucket.phaseMw) phasesKnown = false;
        for (const phase of PLANNED_PHASES) phases[phase] += bucket.phaseMw?.[phase] ?? 0;
      }
      tech.set(technology, total);
    }
    for (const [klass, byStatus] of Object.entries(stats.lineKm[code] ?? {})) {
      if (!isOneOf(VOLTAGE_CLASSES, klass)) continue;
      km.set(klass, (km.get(klass) ?? 0) + (byStatus.operating ?? 0));
    }
    for (const count of Object.values(stats.substations[code] ?? {})) substations += count;
    for (const bucket of Object.values(stats.datacenters?.[code] ?? {})) {
      centres.count += bucket.count;
      centres.powerMw += bucket.powerMw;
      centres.withPower += bucket.withPower;
    }
  }

  const technologies = [...tech.values()].sort(
    (a, b) => b.operatingMw - a.operatingMw || b.pipelineMw - a.pipelineMw || b.plants - a.plants,
  );
  const sums = capacitySums(technologies);
  const unknown = Math.max(0, sums.plannedMw - phases.pre_construction - phases.announced);
  return {
    technologies,
    ...sums,
    plannedPhases: phasesKnown && sums.plannedMw > 0 ? { ...phases, unknown } : null,
    lineKm: VOLTAGE_CLASSES.filter((v) => (km.get(v) ?? 0) > 0).map((voltage) => ({
      voltage,
      km: km.get(voltage) ?? 0,
    })),
    substations,
    datacenters: centres,
  };
}

export interface StatusTotal {
  plants: number;
  lineKm: number;
}

/**
 * How many plants and how many kilometres of line there are in each status, in the given countries (all of
 * them when none is chosen). The filter's status switches say it, because "under construction" and "planned"
 * are a tiny part of the map and switching them looks as if nothing happened.
 */
export function statusTotals(
  stats: Stats,
  countries: ReadonlySet<CountryCode>,
): Record<(typeof STATUSES)[number], StatusTotal> {
  const totals = Object.fromEntries(STATUSES.map((status) => [status, { plants: 0, lineKm: 0 }])) as Record<
    (typeof STATUSES)[number],
    StatusTotal
  >;
  const wanted = (code: string): boolean => countries.size === 0 || countries.has(code as CountryCode);
  for (const [code, byTechnology] of Object.entries(stats.plants)) {
    if (!wanted(code)) continue;
    for (const byStatus of Object.values(byTechnology)) {
      for (const [status, bucket] of Object.entries(byStatus)) {
        if (isOneOf(STATUSES, status)) totals[status].plants += bucket.count;
      }
    }
  }
  for (const [code, byClass] of Object.entries(stats.lineKm)) {
    if (!wanted(code)) continue;
    for (const byStatus of Object.values(byClass)) {
      for (const [status, km] of Object.entries(byStatus)) {
        if (isOneOf(STATUSES, status)) totals[status].lineKm += km;
      }
    }
  }
  return totals;
}
