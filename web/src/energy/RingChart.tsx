/**
 * The share of each source as a ring with its legend, drawn on one canvas so that the picture saved from the
 * card carries both (Faza 41-2). The same ring drawing as the pictures for sharing (share/ring.ts).
 * A click or a tap on a part or on its line in the legend chooses that source: its part stands out, the rest
 * fades, and the hole gives its share.
 */
import { useEffect, useRef, useState, type MouseEvent } from "react";

import type { Theme } from "../map/palette";
import { pictureTheme } from "../share/download";
import { drawRing, NOT_CHOSEN_ALPHA, ringPartAt } from "../share/ring";
import styles from "./EnergyView.module.css";
import { nextChoice } from "./highlight";

export interface RingRow {
  label: string;
  colour: string;
  share: number;
  /** "45 %" */
  percent: string;
  /** "320 GWh" */
  amount: string;
}

interface Props {
  rows: readonly RingRow[];
  /** written in the ring's hole */
  centre: { value: string; label: string };
  /** the chart in words, for a screen reader */
  description: string;
  /** redraw when the theme changes: the colours are read from the page */
  theme: Theme;
}

export interface RingLayout {
  height: number;
  centre: { x: number; y: number };
  radius: { outer: number; inner: number };
  legend: { x: number; y: number; row: number; right: number };
}

/** From this width the legend stands beside the ring; under it the legend goes below. */
export const SIDE_BY_SIDE_FROM = 520;
const ROW = 28;

/** Where the ring and the legend go for a width (CSS pixels) and a number of rows. Pure, so it is checked. */
export function ringLayout(width: number, rows: number): RingLayout {
  if (width >= SIDE_BY_SIDE_FROM) {
    const height = Math.max(252, rows * ROW + 32);
    return {
      height,
      centre: { x: 126, y: height / 2 },
      radius: { outer: 110, inner: 70 },
      // on a wide card the legend stays beside the ring instead of spreading to the far edge
      legend: {
        x: 270,
        y: height / 2 - ((rows - 1) * ROW) / 2 + 5,
        row: ROW,
        right: Math.min(width - 8, 700),
      },
    };
  }
  const outer = Math.min(106, Math.max(60, width / 2 - 16));
  return {
    height: 2 * outer + 46 + rows * ROW,
    centre: { x: width / 2, y: outer + 10 },
    radius: { outer, inner: Math.round(outer * 0.64) },
    legend: { x: 8, y: 2 * outer + 50, row: ROW, right: width - 8 },
  };
}

/**
 * The source under a point of the drawing (CSS pixels): a part of the ring or a line of the legend; null over
 * anything else, and over a line whose source has no share (it has no part to stand out). Pure, so it is checked.
 */
export function rowAt(
  layout: RingLayout,
  rows: readonly Pick<RingRow, "share">[],
  point: { x: number; y: number },
): number | null {
  const part = ringPartAt(
    point,
    layout.centre,
    layout.radius,
    rows.map((row) => ({ share: row.share, colour: "" })),
  );
  if (part !== null) return part;
  const { legend } = layout;
  if (point.x < legend.x || point.x > legend.right) return null;
  // a line's text stands on its baseline; its band is the row height around the text
  const at = Math.floor((point.y - (legend.y - legend.row * 0.7)) / legend.row);
  const row = rows[at];
  return at >= 0 && row !== undefined && row.share > 0 ? at : null;
}

function draw(
  canvas: HTMLCanvasElement,
  width: number,
  rows: readonly RingRow[],
  centre: Props["centre"],
  chosen: number | null,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = window.devicePixelRatio || 1;
  const layout = ringLayout(width, rows.length);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(layout.height * scale);
  const colours = pictureTheme(canvas);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = colours.background;
  ctx.fillRect(0, 0, width, layout.height);
  drawRing(ctx, layout.centre, layout.radius, rows, colours.background, chosen);

  // with a source chosen, the hole gives its share instead of the headline figure
  const picked = chosen === null ? undefined : rows[chosen];
  const hole = picked ? { value: picked.percent, label: picked.label } : centre;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = picked ? picked.colour : colours.ink;
  ctx.font = `700 30px ${colours.font}`;
  ctx.fillText(hole.value, layout.centre.x, layout.centre.y + 6);
  ctx.fillStyle = colours.muted;
  ctx.font = `400 13px ${colours.font}`;
  ctx.fillText(hole.label, layout.centre.x, layout.centre.y + 26, 2 * layout.radius.inner - 12);

  rows.forEach((row, at) => {
    const y = layout.legend.y + at * layout.legend.row;
    ctx.globalAlpha = chosen === null || chosen === at ? 1 : NOT_CHOSEN_ALPHA;
    ctx.fillStyle = row.colour;
    ctx.beginPath();
    ctx.arc(layout.legend.x + 6, y - 5, 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = colours.ink;
    ctx.font = `400 14px ${colours.font}`;
    ctx.fillText(row.label, layout.legend.x + 20, y);
    ctx.textAlign = "right";
    ctx.fillStyle = colours.muted;
    ctx.fillText(row.amount, layout.legend.right, y);
    ctx.fillStyle = colours.ink;
    ctx.font = `700 14px ${colours.font}`;
    ctx.fillText(row.percent, layout.legend.right - 96, y);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

export function RingChart({ rows, centre, description, theme }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // the width the canvas is drawn for; a browser without ResizeObserver keeps the first one
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth > 0) setWidth(element.clientWidth);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  // the source chosen by a click or a tap; other figures (a new period, area) clear it
  const [chosen, setChosen] = useState<{ index: number; for: string } | null>(null);
  const picked = chosen?.for === description ? chosen.index : null;

  // what is drawn is what `description` says: redraw when the words, the width, the theme or the choice change
  const latest = useRef({ rows, centre });
  useEffect(() => {
    latest.current = { rows, centre };
  });
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    draw(element, width, latest.current.rows, latest.current.centre, picked);
  }, [width, description, theme, picked]);

  const rowUnder = (event: MouseEvent<HTMLCanvasElement>): number | null => {
    const box = event.currentTarget.getBoundingClientRect();
    // the canvas may be drawn narrower than its width (max-width: 100 %)
    const scale = box.width > 0 ? width / box.width : 1;
    const point = { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale };
    return rowAt(ringLayout(width, rows.length), rows, point);
  };

  return (
    <div ref={box} className={styles.ring}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={description}
        style={{ width: `${String(width)}px`, height: `${String(ringLayout(width, rows.length).height)}px` }}
        onClick={(event) => {
          const index = nextChoice(picked, rowUnder(event));
          setChosen(index === null ? null : { index, for: description });
        }}
        onMouseMove={(event) => {
          event.currentTarget.style.cursor = rowUnder(event) === null ? "default" : "pointer";
        }}
      />
    </div>
  );
}
