/**
 * Where a flight should put its target so that the panels over the map do not hide it (Faza V-3). The panels
 * that cover the map carry `data-map-cover`; from their boxes this works out the part of the map that is left
 * in view and how far its middle is from the map's. The flight takes that as its `offset`, which, unlike
 * MapLibre's `padding`, does not stay with the map after the flight (later flights and the view in the
 * address are not shifted).
 */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A cover wider than this share of the map is a sheet along its bottom (a phone), not a side panel. */
const SHEET_SHARE = 0.6;
/** Less than this much map left in view either way: no offset, the target stays in the middle. */
const MIN_VIEW_PX = 120;

/** The part of the map no cover hides: its middle's offset from the map's middle, and its size, in pixels. */
export interface FreeArea {
  offset: [number, number];
  width: number;
  height: number;
}

/**
 * The part of the map no cover hides; with too little left either way, the whole map (no offset). `feet` are
 * the rows of buttons and cards along the map's bottom (`data-map-foot`): however narrow, the free part ends
 * above them. One that reaches into the upper half of the map (tall cards, or a phone's row at the top) is left out.
 */
export function freeArea(map: Box, covers: readonly Box[], feet: readonly Box[] = []): FreeArea {
  const { top } = map;
  let { left, right, bottom } = map;
  const width = map.right - map.left;
  const middle = (map.left + map.right) / 2;
  for (const cover of covers) {
    // a cover that is hidden, folded away or beside the map covers nothing of it
    if (
      cover.right <= map.left ||
      cover.left >= map.right ||
      cover.bottom <= map.top ||
      cover.top >= map.bottom
    )
      continue;
    if (cover.right - cover.left <= 0 || cover.bottom - cover.top <= 0) continue;
    if (cover.right - cover.left >= SHEET_SHARE * width) bottom = Math.min(bottom, cover.top);
    else if ((cover.left + cover.right) / 2 >= middle) right = Math.min(right, cover.left);
    else left = Math.max(left, cover.right);
  }
  for (const foot of feet) {
    if (foot.right - foot.left <= 0 || foot.bottom - foot.top <= 0) continue;
    if (foot.top >= (map.top + map.bottom) / 2) bottom = Math.min(bottom, foot.top);
  }
  if (right - left < MIN_VIEW_PX || bottom - top < MIN_VIEW_PX)
    return { offset: [0, 0], width, height: map.bottom - map.top };
  return {
    offset: [(left + right) / 2 - middle, (top + bottom) / 2 - (map.top + map.bottom) / 2],
    width: right - left,
    height: bottom - top,
  };
}

/** The [x, y] offset in pixels from the map's middle to the middle of the part of it no cover hides. */
export function coverOffset(map: Box, covers: readonly Box[]): [number, number] {
  return freeArea(map, covers).offset;
}
