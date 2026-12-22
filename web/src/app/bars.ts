/**
 * Whether the cards under the map are folded. The reader folds the cards that are open now (`folded` holds
 * their names, so opening another card shows the cards again); a guided story's step can ask for all of them
 * to start folded, whichever they are, so that the map it talks about is not behind them (ALL_BARS).
 */
export const ALL_BARS = "*";

export function barsAreFolded(open: string, folded: string | null): boolean {
  return open !== "" && (folded === open || folded === ALL_BARS);
}

/**
 * What `folded` becomes when a story moves to a step: all folded for a step that asks for it; otherwise the
 * story's own fold is lifted and the reader's own stays.
 */
export function foldForStep(folded: string | null, stepFolds: boolean): string | null {
  if (stepFolds) return ALL_BARS;
  return folded === ALL_BARS ? null : folded;
}
