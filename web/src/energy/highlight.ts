/**
 * What a click or a tap on a chart chooses (a column, a part of the ring), and how strongly the rest is drawn
 * while something is chosen. Pure, so it is checked without a canvas.
 */

import { NOT_CHOSEN_ALPHA } from "../share/ring";

/**
 * The choice after a click on `clicked` (null: on nothing that can be chosen). A click on another thing chooses
 * it; on what is already chosen, or on nothing, clears the choice.
 */
export function nextChoice(current: number | null, clicked: number | null): number | null {
  return clicked === null || clicked === current ? null : clicked;
}

/** The weight of index `index`: full when nothing is chosen or when it is the one chosen. */
export function emphasis(index: number, chosen: number | null): number {
  return chosen === null || index === chosen ? 1 : NOT_CHOSEN_ALPHA;
}

/** The weight of the axis label of column `index`: bold for the columns a chart marks, as it is otherwise. */
export function labelWeight(index: number, marked: readonly number[]): "bold" | "normal" {
  return marked.includes(index) ? "bold" : "normal";
}

/** the dot of a line drawn without dots, and of its marked value */
export const LONE_DOT = 3;
export const MARK_DOT = 5;

/**
 * The dot at `index` of a line drawn without dots (a long daily series): a value with no value either side has
 * no line to show it, so it gets a small dot; the marked value (the worst day) a larger one; the rest none.
 */
export function bareDot(values: readonly (number | null)[], index: number, mark: number | null): number {
  if (values[index] === null || values[index] === undefined) return 0;
  if (index === mark) return MARK_DOT;
  const before = values[index - 1] ?? null;
  const after = values[index + 1] ?? null;
  return before === null && after === null ? LONE_DOT : 0;
}
