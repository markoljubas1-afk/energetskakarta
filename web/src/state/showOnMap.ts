/**
 * What the map shows after a "show on the map" button names a technology (the green card's "Prikaži na karti:
 * hidro"): the country's plants with every type and status in view, so the lit technology is never hidden by
 * a filter left from before (only solar, only planned, only the fossil fuels). The spotlight then lights it.
 */
import type { CountryCode } from "../domain";
import { STATUSES, TECHNOLOGIES } from "../domain";
import type { AppState } from "./url";

export const showingCountryPlants = (state: AppState, country: CountryCode): AppState => ({
  ...state,
  page: "map",
  layers: new Set([...state.layers, "plants"]),
  countries: new Set([country]),
  technologies: new Set(TECHNOLOGIES),
  statuses: new Set(STATUSES),
});
