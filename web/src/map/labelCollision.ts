/**
 * Which of the live map's labels can be shown without lying on top of another. The labels are HTML markers, so
 * MapLibre's own collision (for symbol layers) does not reach them; this is the same idea for screen boxes.
 * Greedy in order of priority: a label is shown if it touches none already shown. The order is fixed by the
 * caller (never by the figure itself), so playing through the day does not switch labels on and off each hour.
 */

export interface LabelBox {
  key: string;
  /** lower comes first */
  priority: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Room kept between two shown labels, in CSS pixels, so their outlines never touch. */
export const LABEL_GAP = 3;

function overlaps(a: LabelBox, b: LabelBox, gap: number): boolean {
  return a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;
}

/** The keys of the labels to show: by priority, then by key, each kept only if it overlaps none kept before. */
export function shownLabels(boxes: readonly LabelBox[], gap = LABEL_GAP): Set<string> {
  const ordered = [...boxes].sort(
    (a, b) => a.priority - b.priority || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
  const kept: LabelBox[] = [];
  for (const box of ordered) {
    if (kept.every((other) => !overlaps(box, other, gap))) kept.push(box);
  }
  return new Set(kept.map((box) => box.key));
}
