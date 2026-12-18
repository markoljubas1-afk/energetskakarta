/**
 * What the weather grids' picture draws (air/gridPicture.ts), built from the same figures and words as the
 * page's tables: one block per city, the median on its blue step and the days under it.
 */
import { hasStats, type AirPatterns, type Group } from "../data/airPatterns";
import type { I18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import type { GridBlock, GridCellSpec, GridLegend } from "./gridPicture";
import { medianStep, stepNames } from "./steps";
import { bandNames } from "./tables";

function cellSpec(group: Group, i18n: I18n, theme: Theme): GridCellSpec {
  const days = i18n.plural("airDays", group.days);
  if (!hasStats(group)) return { value: i18n.t("airTooFew"), days, fill: null };
  const step = medianStep(group.median);
  const air = PALETTES[theme].air;
  return {
    value: i18n.fixed(group.median, 1),
    days,
    fill: { background: air.medianSteps[step], ink: air.medianInk[step] },
  };
}

/** temperature (rows) by the day's highest boundary layer (columns), a block per city */
export function regimeBlocks(cities: readonly AirPatterns[], i18n: I18n, theme: Theme): GridBlock[] {
  return cities.map((patterns) => {
    const temperatures = bandNames(i18n, patterns.basis.thresholds.temperatureMean, "°C");
    return {
      title: cities.length > 1 ? patterns.city.name : null,
      corner: i18n.t("airRegimesCorner"),
      columns: bandNames(i18n, patterns.basis.thresholds.boundaryLayerMax, "m"),
      rows: patterns.regimes.map((row, index) => ({
        name: temperatures[index] ?? "",
        cells: row.map((group) => cellSpec(group, i18n, theme)),
      })),
    };
  });
}

/** the day's mean wind: one block, a row per city (named only when there are two) */
export function windBlocks(cities: readonly AirPatterns[], i18n: I18n, theme: Theme): GridBlock[] {
  const first = cities[0];
  if (!first) return [];
  return [
    {
      title: null,
      corner: "",
      columns: bandNames(i18n, first.basis.thresholds.windMean, "m/s"),
      rows: cities.map((patterns) => ({
        name: cities.length > 1 ? patterns.city.name : "",
        cells: patterns.wind.map((group) => cellSpec(group, i18n, theme)),
      })),
    },
  ];
}

export function gridLegend(i18n: I18n, theme: Theme): GridLegend {
  const steps = PALETTES[theme].air.medianSteps;
  return {
    title: i18n.t("airStepsLegend"),
    steps: stepNames(i18n).map((name, index) => ({ name, color: steps[index] ?? steps[0] })),
  };
}
