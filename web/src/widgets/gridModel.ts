/**
 * The made-up grid of the learning page ("Održi mrežu na 50 herca"): three sources against four groups of
 * consumers, and the frequency their difference would give. The arithmetic is a teaching aid, not a
 * simulation: the frequency moves in proportion to the imbalance, at once, and nothing answers it.
 *
 * The limits are real, for Continental Europe, read in the original on 2026-12-25:
 *  - Regulation (EU) 2017/1485, Annex III, Table 1: standard frequency range ± 50 mHz, maximum steady-state
 *    deviation 200 mHz, maximum instantaneous deviation 800 mHz;
 *  - Regulation (EU) 2017/2196, Annex: automatic demand disconnection starts at 49 Hz with 5 % of the total
 *    load and reaches 45 % at 48 Hz, in at least six steps. The six even steps between them are this model's.
 */
export const NOMINAL = 50;
export const STANDARD = 0.05;
export const STEADY = 0.2;
/** the ends of the scale; beyond them the model only says "below" and "above" */
export const LOWEST = 48;
export const HIGHEST = 52;
export const SHEDDING = [
  { hz: 49, percent: 5 },
  { hz: 48.8, percent: 13 },
  { hz: 48.6, percent: 21 },
  { hz: 48.4, percent: 29 },
  { hz: 48.2, percent: 37 },
  { hz: 48, percent: 45 },
] as const;
/** hertz per whole load missing or in excess: a fifth of the load missing brings the grid to 49 Hz */
const SLOPE = 5;

export const SOURCES = [
  { id: "wind", max: 500, start: 250 },
  { id: "water", max: 400, start: 250 },
  { id: "gas", max: 500, start: 150 },
] as const;
export const LOADS = [
  { id: "homes", mw: 400, start: true },
  { id: "factory", mw: 250, start: true },
  { id: "cars", mw: 150, start: false },
  { id: "heat", mw: 200, start: false },
] as const;
export type SourceId = (typeof SOURCES)[number]["id"];
export type LoadId = (typeof LOADS)[number]["id"];

export interface GridState {
  sources: Record<SourceId, number>;
  loads: Record<LoadId, boolean>;
}

export const START: GridState = {
  sources: { wind: 250, water: 250, gas: 150 },
  loads: { homes: true, factory: true, cars: false, heat: false },
};

/** "balance" within the standard range, "small" within the steady-state limit, "shed" from 49 Hz down */
export type Verdict = "idle" | "balance" | "small" | "low" | "high" | "shed" | "collapse";

export interface Outcome {
  generation: number;
  load: number;
  /** held to the scale's ends; null when nothing is generated or used */
  hz: number | null;
  verdict: Verdict;
  /** the share of consumers that automatic disconnection would cut off, in per cent */
  shed: number;
}

export function outcome({ sources, loads }: GridState): Outcome {
  const generation = SOURCES.reduce((sum, { id }) => sum + sources[id], 0);
  const load = LOADS.reduce((sum, { id, mw }) => sum + (loads[id] ? mw : 0), 0);
  if (generation === 0 && load === 0) return { generation, load, hz: null, verdict: "idle", shed: 0 };
  const raw = load === 0 ? Infinity : NOMINAL + (SLOPE * (generation - load)) / load;
  // hundredths, as shown: the verdict must not disagree with the figure beside it
  const hz = Math.round(Math.min(HIGHEST, Math.max(LOWEST, raw)) * 100) / 100;
  const off = Math.round(Math.abs(hz - NOMINAL) * 100) / 100;
  const shed = SHEDDING.findLast((step) => hz <= step.hz)?.percent ?? 0;
  const verdict =
    raw < LOWEST
      ? "collapse"
      : shed > 0
        ? "shed"
        : off <= STANDARD
          ? "balance"
          : off <= STEADY
            ? "small"
            : hz < NOMINAL
              ? "low"
              : "high";
  return { generation, load, hz, verdict, shed };
}

/** Water first, then gas, up to what they can give; wind is held back only when it alone is too much. */
export function balanced(state: GridState): GridState {
  const { load } = outcome(state);
  const wind = Math.min(state.sources.wind, load);
  const water = Math.min(SOURCES[1].max, load - wind);
  const gas = Math.min(SOURCES[2].max, load - wind - water);
  return { ...state, sources: { wind, water, gas } };
}
