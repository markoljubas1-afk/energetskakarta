/**
 * The sources the map's credits name (Faza 56, 4.2): the build's own, plus those of a layer whose data is not
 * part of the build, only while that layer is shown (gas: ENTSOG and GIE; air quality, Faza Z: EEA and the
 * weather from Open-Meteo).
 */
import type { AirNow } from "../data/air";
import { DATA_SOURCES, isOneOf, type DataSource } from "../domain";

/** the gas layer's sources, then the air quality layer's: fetched apart from the build */
export const GAS_SOURCES = ["entsog", "gie"] as const satisfies readonly DataSource[];
export const AIR_SOURCES = ["eea", "openmeteo"] as const satisfies readonly DataSource[];
/**
 * the second sources of the hourly air data (tasks/todo.md, „Zrak, korak B”): credited when a series of theirs
 * is on the map, in this order
 */
export const AIR_EXTRA_SOURCES = ["iszz", "openaq"] as const satisfies readonly DataSource[];
export type AirExtraSource = (typeof AIR_EXTRA_SOURCES)[number];
/** every source of a layer fetched apart from the build, for the about page, which names them all */
export const OVERLAY_SOURCES: readonly DataSource[] = [...GAS_SOURCES, ...AIR_SOURCES, ...AIR_EXTRA_SOURCES];

export interface ShownLayers {
  gas: boolean;
  air: boolean;
  /** the second sources the loaded air data really carries (`airExtraSources`); none while it loads */
  airExtra?: readonly AirExtraSource[];
}

/** Which second sources have a series in the air data, each once; none without data. */
export function airExtraSources(air: AirNow | null): AirExtraSource[] {
  const used = new Set(air?.cities.flatMap((city) => city.series.map((series) => series.source)));
  return AIR_EXTRA_SOURCES.filter((source) => used.has(source));
}

export function mapSources(built: readonly string[] | undefined, shown: ShownLayers): DataSource[] {
  return [
    ...(built ?? ["openstreetmap", "naturalearth"]).filter((source): source is DataSource =>
      isOneOf(DATA_SOURCES, source),
    ),
    ...(shown.gas ? GAS_SOURCES : []),
    ...(shown.air ? [...AIR_SOURCES, ...(shown.airExtra ?? [])] : []),
  ];
}
