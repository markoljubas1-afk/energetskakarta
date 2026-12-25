/** The duel as a picture for the share menu, which frames it with the title, the source and the link. */
import type { I18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import type { PictureTheme } from "../share/chartImage";
import type { DuelState } from "../state/url";
import { duelFigure, duelLength, duelSides, duelSourceName, type Duel } from "./duel";

const SIZE = { width: 760, head: 78, row: 30, gap: 5, name: 170, figure: 74 } as const;

export function paintDuel(
  duel: Duel,
  period: string,
  measure: DuelState["measure"],
  i18n: I18n,
  theme: Theme,
  look: PictureTheme,
  scale: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("2D canvas is not available");
  const pair = duel.at(period);
  const rows = pair?.rows ?? [];
  const height = SIZE.head + rows.length * (SIZE.row + SIZE.gap);
  canvas.width = Math.round(SIZE.width * scale);
  canvas.height = Math.round(height * scale);
  draw.scale(scale, scale);
  draw.fillStyle = look.background;
  draw.fillRect(0, 0, SIZE.width, height);
  draw.textBaseline = "middle";

  const middle = SIZE.width / 2;
  const left = middle - SIZE.name / 2;
  const right = middle + SIZE.name / 2;
  const full = left - SIZE.figure;
  const sides = duelSides(duel, period, i18n);
  for (const [index, row] of [pair?.a, pair?.b].entries()) {
    if (!row) continue;
    const x = index === 0 ? left : right;
    draw.textAlign = index === 0 ? "right" : "left";
    draw.fillStyle = look.ink;
    draw.font = `600 15px ${look.font}`;
    draw.fillText(sides[index] ?? "", x, 10);
    draw.font = `600 30px ${look.font}`;
    draw.fillText(i18n.percent(row.share ?? 0, true), x, 36);
    draw.fillStyle = look.muted;
    draw.font = `12px ${look.font}`;
    draw.fillText(i18n.t("duelOfTotal", { total: i18n.energy(row.total ?? 0) }), x, 60);
  }

  const colours = PALETTES[theme].technology;
  for (const [index, row] of rows.entries()) {
    const y = SIZE.head + index * (SIZE.row + SIZE.gap);
    const mid = y + SIZE.row / 2;
    const a = (duelLength(duel, row.a, measure) / 1000) * full;
    const b = (duelLength(duel, row.b, measure) / 1000) * full;
    draw.fillStyle = colours[row.tech ?? "other"];
    draw.fillRect(left - a, y, a, SIZE.row);
    draw.fillRect(right, y, b, SIZE.row);
    draw.fillStyle = look.ink;
    draw.font = `600 13px ${look.font}`;
    draw.textAlign = "center";
    draw.fillText(duelSourceName(row, i18n), middle, mid);
    draw.font = `13px ${look.font}`;
    draw.textAlign = "right";
    draw.fillText(duelFigure(row.a, measure, i18n), left - a - 7, mid);
    draw.textAlign = "left";
    draw.fillText(duelFigure(row.b, measure, i18n), right + b + 7, mid);
  }
  return canvas;
}
