/**
 * A ring chart (a pie with a hole) drawn on a canvas: the one drawing behind the pictures for sharing and the
 * "share of sources" card of the energy page (Faza 41-2). The hole is where the headline figure is written.
 */

export interface RingPart {
  /** any non-negative weight; the ring shows each part's share of their sum */
  share: number;
  colour: string;
}

export interface RingArc {
  /** radians, clockwise from twelve o'clock (canvas angles: -π/2 is the top) */
  start: number;
  end: number;
  colour: string;
  /** the part's place in the list given to `ringArcs` (parts without weight have no arc) */
  index: number;
}

const TOP = -Math.PI / 2;

/** Where each part starts and ends; parts without weight are left out. Pure, so it can be checked. */
export function ringArcs(parts: readonly RingPart[]): RingArc[] {
  const shown = parts.flatMap((part, index) => (part.share > 0 ? [{ ...part, index }] : []));
  const total = shown.reduce((sum, part) => sum + part.share, 0);
  if (!(total > 0)) return [];
  let at = TOP;
  return shown.map((part, order) => {
    const start = at;
    // the last arc closes the circle exactly, whatever the rounding before it
    at = order === shown.length - 1 ? TOP + 2 * Math.PI : at + (part.share / total) * 2 * Math.PI;
    return { start, end: at, colour: part.colour, index: part.index };
  });
}

/** How far a chosen part stands out of the ring, as a share of the outer radius. */
export const CHOSEN_OUT = 0.07;
/** How strongly what is not chosen is drawn while something is (1 = as usual); the charts use it too. */
export const NOT_CHOSEN_ALPHA = 0.25;

/**
 * Draw the ring; `gap` is the colour of the thin line between neighbouring parts (the background). With
 * `chosen` (a part's index in `parts`) that part stands out of the ring and the others are drawn faded.
 */
export function drawRing(
  ctx: CanvasRenderingContext2D,
  centre: { x: number; y: number },
  radius: { outer: number; inner: number },
  parts: readonly RingPart[],
  gap: string,
  chosen: number | null = null,
): void {
  const arcs = ringArcs(parts);
  const outerOf = (arc: RingArc): number =>
    arc.index === chosen ? radius.outer * (1 + CHOSEN_OUT) : radius.outer;
  const alpha = ctx.globalAlpha;
  for (const arc of arcs) {
    ctx.globalAlpha = chosen === null || arc.index === chosen ? alpha : alpha * NOT_CHOSEN_ALPHA;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, outerOf(arc), arc.start, arc.end);
    ctx.arc(centre.x, centre.y, radius.inner, arc.end, arc.start, true);
    ctx.closePath();
    ctx.fillStyle = arc.colour;
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
  if (arcs.length < 2) return;
  ctx.strokeStyle = gap;
  ctx.lineWidth = Math.max(2, radius.outer / 80);
  const outer = chosen === null ? radius.outer : radius.outer * (1 + CHOSEN_OUT);
  for (const arc of arcs) {
    ctx.beginPath();
    ctx.moveTo(centre.x + radius.inner * Math.cos(arc.start), centre.y + radius.inner * Math.sin(arc.start));
    ctx.lineTo(centre.x + outer * Math.cos(arc.start), centre.y + outer * Math.sin(arc.start));
    ctx.stroke();
  }
}

/**
 * The part of the ring under a point, as its index in `parts`, or null. Includes the room a chosen part
 * takes when it stands out. Pure, so it can be checked.
 */
export function ringPartAt(
  point: { x: number; y: number },
  centre: { x: number; y: number },
  radius: { outer: number; inner: number },
  parts: readonly RingPart[],
): number | null {
  const dx = point.x - centre.x;
  const dy = point.y - centre.y;
  const distance = Math.hypot(dx, dy);
  if (distance < radius.inner || distance > radius.outer * (1 + CHOSEN_OUT)) return null;
  // canvas angles run from -π to π; the arcs from -π/2 to 3π/2
  const raw = Math.atan2(dy, dx);
  const angle = raw < TOP ? raw + 2 * Math.PI : raw;
  return ringArcs(parts).find((arc) => angle >= arc.start && angle < arc.end)?.index ?? null;
}
