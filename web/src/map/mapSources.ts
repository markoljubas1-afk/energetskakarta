/**
 * The sources the map's credits name (Faza 56, 4.2): the build's own, plus those of a layer whose data is not
 * part of the build, only while that layer is shown (gas: ENTSOG and GIE; air quality, Faza Z: EEA and the
 * weather from Open-Meteo).
 */
import { DATA_SOURCES, isOneOf, type DataSource } from "../domain";

export interface ShownLayers {
  gas: boolean;
  air: boolean;
}

export function mapSources(built: readonly string[] | undefined, shown: ShownLayers): DataSource[] {
  return [
    ...(built ?? ["openstreetmap", "naturalearth"]).filter((source): source is DataSource =>
      isOneOf(DATA_SOURCES, source),
    ),
    ...(shown.gas ? (["entsog", "gie"] as const) : []),
    ...(shown.air ? (["eea", "openmeteo"] as const) : []),
  ];
}
