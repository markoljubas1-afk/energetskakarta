/**
 * The weather grids of the air page (Z3b) as a picture: the page shows them as HTML tables (readable by a screen
 * reader, sharp at any zoom), and this draws the same cells on a canvas for the share menu, which frames it
 * with the title, the source and the link (share/chartImage.ts). One or two cities, one block each.
 *
 * The layout is pure (`gridLayout`), so its sizes are checked without a canvas; `paintGrids` only draws it.
 */
import type { PictureTheme } from "../share/chartImage";

export interface GridCellSpec {
  /** the median as written ("53,9"), or the "too few days" words */
  value: string;
  /** "81 dan" */
  days: string;
  /** the blue step's fill and text; null for a group with too few days (dashed, muted) */
  fill: { background: string; ink: string } | null;
}

export interface GridBlock {
  /** the city, above its grid when there are two; null for one */
  title: string | null;
  /** the top-left words ("Temperatura ↓ · granični sloj →"); empty for a grid without row names */
  corner: string;
  columns: readonly string[];
  rows: readonly { name: string; cells: readonly GridCellSpec[] }[];
}

export interface GridLegend {
  title: string;
  steps: readonly { name: string; color: string }[];
}

/** device pixels per CSS pixel of the picture: as sharp as the charts' (energy/charts.tsx, PICTURE_RATIO) */
export const GRID_SCALE = 2;

/** in CSS pixels; the painter multiplies by its scale */
export const GRID = {
  width: 640,
  rowName: 120,
  title: 24,
  head: 22,
  row: 50,
  gap: 3,
  blockGap: 18,
  legend: 30,
} as const;

/** Each block's top and the picture's height, in CSS pixels. */
export function gridLayout(blocks: readonly GridBlock[]): { tops: number[]; height: number } {
  const tops: number[] = [];
  let y = 0;
  for (const [index, block] of blocks.entries()) {
    if (index > 0) y += GRID.blockGap;
    tops.push(y);
    y += (block.title ? GRID.title : 0) + GRID.head + block.rows.length * (GRID.row + GRID.gap);
  }
  return { tops, height: y + GRID.legend };
}

/** The grids drawn at `scale` device pixels per CSS pixel, on the theme's background. */
export function paintGrids(
  blocks: readonly GridBlock[],
  legend: GridLegend,
  theme: PictureTheme,
  scale: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("2D canvas is not available");
  const { tops, height } = gridLayout(blocks);
  canvas.width = Math.round(GRID.width * scale);
  canvas.height = Math.round(height * scale);
  draw.scale(scale, scale);
  draw.fillStyle = theme.background;
  draw.fillRect(0, 0, GRID.width, height);
  draw.textBaseline = "middle";

  for (const [index, block] of blocks.entries()) {
    let y = tops[index] ?? 0;
    if (block.title) {
      draw.fillStyle = theme.ink;
      draw.font = `600 14px ${theme.font}`;
      draw.textAlign = "left";
      draw.fillText(block.title, 0, y + GRID.title / 2);
      y += GRID.title;
    }
    // a grid without row names (the wind) uses the whole width
    const left = block.corner || block.rows.some((row) => row.name) ? GRID.rowName : 0;
    const cell = (GRID.width - left) / Math.max(block.columns.length, 1);
    draw.fillStyle = theme.muted;
    draw.font = `11px ${theme.font}`;
    draw.textAlign = "left";
    if (left > 0) draw.fillText(block.corner, 0, y + GRID.head / 2, left - 6);
    draw.textAlign = "center";
    for (const [column, name] of block.columns.entries()) {
      draw.fillText(name, left + cell * column + cell / 2, y + GRID.head / 2, cell - 4);
    }
    y += GRID.head;
    for (const row of block.rows) {
      if (left > 0) {
        draw.fillStyle = theme.muted;
        draw.font = `12px ${theme.font}`;
        draw.textAlign = "left";
        draw.fillText(row.name, 0, y + GRID.row / 2, left - 6);
      }
      for (const [column, spec] of row.cells.entries()) {
        const x = left + cell * column + GRID.gap / 2;
        const w = cell - GRID.gap;
        draw.beginPath();
        draw.roundRect(x, y, w, GRID.row, 4);
        if (spec.fill) {
          draw.fillStyle = spec.fill.background;
          draw.fill();
        } else {
          draw.setLineDash([4, 3]);
          draw.strokeStyle = theme.muted;
          draw.stroke();
          draw.setLineDash([]);
        }
        draw.fillStyle = spec.fill ? spec.fill.ink : theme.muted;
        draw.textAlign = "center";
        draw.font = spec.fill ? `600 16px ${theme.font}` : `11px ${theme.font}`;
        draw.fillText(spec.value, x + w / 2, y + GRID.row * 0.38, w - 6);
        draw.font = `11px ${theme.font}`;
        draw.fillText(spec.days, x + w / 2, y + GRID.row * 0.72, w - 6);
      }
      y += GRID.row + GRID.gap;
    }
  }

  // the legend: what each blue step means
  let x = 0;
  const y = height - GRID.legend / 2;
  draw.textAlign = "left";
  draw.font = `11px ${theme.font}`;
  draw.fillStyle = theme.muted;
  draw.fillText(legend.title, x, y);
  x += draw.measureText(legend.title).width + 12;
  for (const step of legend.steps) {
    draw.fillStyle = step.color;
    draw.beginPath();
    draw.roundRect(x, y - 5, 14, 10, 2);
    draw.fill();
    draw.fillStyle = theme.ink;
    draw.fillText(step.name, x + 18, y);
    x += 18 + draw.measureText(step.name).width + 12;
  }
  return canvas;
}
