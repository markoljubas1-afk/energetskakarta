/** The blue steps of the weather grids (Z3, Z3b), shared by the page, the bar and the grids' picture. */
import type { I18n } from "../i18n";

/**
 * The medians' steps in µg/m³: fixed, so a colour means the same in every city and every winter. 25 is the
 * daily limit the file carries (`basis.dailyLimit`); the steps either side are round numbers.
 */
export const MEDIAN_EDGES = [15, 25, 35, 50, 75] as const;
export type MedianStep = 0 | 1 | 2 | 3 | 4 | 5;

/** 0–5: which of the six steps a median falls in (an edge belongs to the step above it). */
export function medianStep(median: number): MedianStep {
  const index = MEDIAN_EDGES.findIndex((edge) => median < edge);
  return (index === -1 ? MEDIAN_EDGES.length : index) as MedianStep;
}

/** "< 15", "15–25", … "≥ 75": the steps' names, as the legend writes them */
export function stepNames(i18n: I18n): string[] {
  const { t } = i18n;
  const last = MEDIAN_EDGES[MEDIAN_EDGES.length - 1] ?? 0;
  return [
    t("airBelow", { value: i18n.number(MEDIAN_EDGES[0]), unit: "" }).trim(),
    ...MEDIAN_EDGES.slice(1).map((edge, index) =>
      t("airBetween", {
        from: i18n.number(MEDIAN_EDGES[index] ?? 0),
        to: i18n.number(edge),
        unit: "",
      }).trim(),
    ),
    t("airAbove", { value: i18n.number(last), unit: "" }).trim(),
  ];
}
