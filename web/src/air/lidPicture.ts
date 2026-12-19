/**
 * The boundary layer as a drawing (Z3b, step 4: "Što zapravo mjerimo"): two panels, a windy day with a deep
 * layer where the smoke from the chimneys thins out, and a cold calm night where warmer air above acts as a lid
 * (NOAA NWS) and the layer is shallow, so the smoke stays near the ground (ECMWF: a low boundary layer lets
 * pollutant concentrations near the surface rise). A schematic, not to scale, and it says so.
 *
 * The same painter draws the page's canvas (with the text beside it for screen readers) and the share picture.
 * The picture and a wide page put the panels side by side ("row"); a narrow page stacks them ("column"), so
 * their words stay readable on a phone instead of shrinking to half. The layout is pure, so it is checked
 * without a canvas; the smoke is placed by a fixed seed, so every picture of it is the same.
 */
import type { PictureTheme } from "../share/chartImage";

/** how far above the ground a chimney's top is: above its roof's ridge, so it shows */
const CHIMNEY_TOP = 46;

/** in CSS pixels; the painter multiplies by its scale */
export const LID = {
  width: 640,
  height: 300,
  gap: 24,
  title: 22,
  ground: 262,
  /** the top of the layer: high on the windy day, low under the lid */
  deepTop: 66,
  shallowTop: 206,
  lidDepth: 26,
  houses: 3,
  smoke: 70,
} as const;

export type LidLayout = "row" | "column";

/** a panel from its title down to its ground line, with room for the line itself */
const PANEL_HEIGHT = LID.ground + 6;
const PANEL_WIDTH = (LID.width - LID.gap) / 2;
/** the note under the panels: one line in a row, two (what it is; its sources) in a column */
const NOTE_LINE = 18;

/** The drawing's size in CSS pixels. */
export function lidSize(layout: LidLayout): { width: number; height: number } {
  return layout === "row"
    ? { width: LID.width, height: LID.height }
    : { width: PANEL_WIDTH, height: PANEL_HEIGHT * 2 + LID.gap + NOTE_LINE * 2 + 8 };
}

export interface LidWords {
  windy: string;
  calm: string;
  top: string;
  lid: string;
  schematic: string;
  sources: string;
}

export interface LidColours {
  smoke: string;
  layer: string;
  lid: string;
  house: string;
}

interface Panel {
  left: number;
  /** how far down the drawing the panel starts: 0 side by side, below the first one when stacked */
  y: number;
  width: number;
  top: number;
  title: string;
  /** the lid's band above the layer, on the calm night only */
  lid: boolean;
}

export function lidPanels(words: LidWords, layout: LidLayout = "row"): [Panel, Panel] {
  const width = PANEL_WIDTH;
  const second = layout === "row" ? { left: width + LID.gap, y: 0 } : { left: 0, y: PANEL_HEIGHT + LID.gap };
  return [
    { left: 0, y: 0, width, top: LID.deepTop, title: words.windy, lid: false },
    { ...second, width, top: LID.shallowTop, title: words.calm, lid: true },
  ];
}

/** The chimneys' tops in a panel, evenly spread along its ground. */
export function chimneys(panel: { left: number; width: number }): { x: number; y: number }[] {
  const step = panel.width / (LID.houses + 1);
  return Array.from({ length: LID.houses }, (_, index) => ({
    x: panel.left + step * (index + 1) + 8,
    y: LID.ground - CHIMNEY_TOP,
  }));
}

/**
 * The smoke of a panel: points between the chimneys' tops and the layer's top, spread across the panel. The
 * same seed gives the same points (a linear congruential generator), so the picture never changes by chance.
 */
export function smoke(
  panel: { left: number; width: number; top: number },
  seed: number,
): { x: number; y: number }[] {
  let state = seed >>> 0;
  const next = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  // from the roofs up: drawn before the houses, so a puff behind a house is hidden by it
  const bottom = LID.ground - 24;
  return Array.from({ length: LID.smoke }, () => ({
    x: panel.left + 6 + next() * (panel.width - 12),
    // denser near the chimneys: the square pulls the points down
    y: bottom - (bottom - panel.top - 4) * next() ** 1.6,
  }));
}

/** "#rrggbb" at an opacity, for the smoke and the lid drawn over the background */
export function withAlpha(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return `rgba(${String((n >> 16) & 255)}, ${String((n >> 8) & 255)}, ${String(n & 255)}, ${String(alpha)})`;
}

/** The drawing at `scale` device pixels per CSS pixel, on the theme's background. */
export function paintLid(
  words: LidWords,
  colours: LidColours,
  theme: PictureTheme,
  scale: number,
  into?: HTMLCanvasElement,
  layout: LidLayout = "row",
): HTMLCanvasElement {
  const canvas = into ?? document.createElement("canvas");
  const size = lidSize(layout);
  canvas.width = size.width * scale;
  canvas.height = size.height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("The boundary layer drawing has no 2D canvas");
  ctx.scale(scale, scale);
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, size.width, size.height);

  lidPanels(words, layout).forEach((panel, index) => {
    // a panel is drawn in its own coordinates: its heights are the same whichever way the panels are laid out
    ctx.save();
    ctx.translate(0, panel.y);
    // the panel's title
    ctx.fillStyle = theme.ink;
    ctx.font = `600 14px ${theme.font}`;
    ctx.textBaseline = "top";
    ctx.fillText(panel.title, panel.left, 0);

    // the lid: warmer air above the layer
    if (panel.lid) {
      ctx.fillStyle = colours.lid;
      ctx.fillRect(panel.left, panel.top - LID.lidDepth, panel.width, LID.lidDepth);
      ctx.fillStyle = theme.ink;
      ctx.font = `12px ${theme.font}`;
      ctx.textBaseline = "middle";
      ctx.fillText(words.lid, panel.left + 6, panel.top - LID.lidDepth / 2);
      // the layer's top is named in the band too, on its right: under the line the smoke would cover it
      ctx.textAlign = "right";
      ctx.fillText(words.top, panel.left + panel.width - 6, panel.top - LID.lidDepth / 2);
      ctx.textAlign = "left";
    }

    // the smoke, under the layer's top
    ctx.fillStyle = colours.smoke;
    for (const point of smoke(panel, 7 + index)) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // the layer's top, dashed, with its name
    ctx.strokeStyle = colours.layer;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(panel.left, panel.top);
    ctx.lineTo(panel.left + panel.width, panel.top);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = theme.ink;
    ctx.font = `12px ${theme.font}`;
    ctx.textBaseline = "bottom";
    if (!panel.lid) ctx.fillText(words.top, panel.left + 6, panel.top - 4);

    // houses with their chimneys, and the ground
    ctx.fillStyle = colours.house;
    for (const chimney of chimneys(panel)) {
      ctx.fillRect(chimney.x - 26, LID.ground - 22, 34, 22);
      ctx.beginPath();
      ctx.moveTo(chimney.x - 30, LID.ground - 22);
      ctx.lineTo(chimney.x - 9, LID.ground - 38);
      ctx.lineTo(chimney.x + 12, LID.ground - 22);
      ctx.fill();
      ctx.fillRect(chimney.x - 2, chimney.y, 6, CHIMNEY_TOP - 22);
    }
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(panel.left, LID.ground);
    ctx.lineTo(panel.left + panel.width, LID.ground);
    ctx.stroke();
    ctx.restore();
  });

  ctx.fillStyle = theme.muted;
  ctx.font = `12px ${theme.font}`;
  ctx.textBaseline = "bottom";
  if (layout === "row") {
    ctx.fillText(`${words.schematic} ${words.sources}`, 0, size.height - 4);
  } else {
    ctx.fillText(words.schematic, 0, size.height - 4 - NOTE_LINE);
    ctx.fillText(words.sources, 0, size.height - 4);
  }
  return canvas;
}
