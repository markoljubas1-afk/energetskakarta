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
