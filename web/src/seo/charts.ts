/**
 * Key figures and charts of the static pages (Faza 54-2), drawn when the page is built: HTML for the words and
 * numbers, small SVGs for the bars. No script, and no `style` attribute anywhere (the content security policy
 * of the pages allows only the one stylesheet), so a bar's length is a `<rect>` attribute and its colour a class.
 *
 * A chart repeats a table that is on the same page, so it is hidden from assistive technology and the table
 * stays the accessible copy.
 */
import { type Technology } from "../domain";
import type { I18n } from "../i18n";
import { escapeHtml as e } from "./markup";

/** One tile of the key figures: a label, a value with its unit and, below, what it is compared with. */
export interface KeyFigure {
  label: string;
  value: string;
  unit: string;
  /** the change against an earlier period, when there is one to compare with */
  change?: Change;
  /** a line under the value, plain text */
  note?: string;
}

export interface Change {
  /** signed, in the unit of `text` (points or per cent) */
  value: number;
  /** "3,4 p. b.", "14,7 %": the size of the change, formatted, without a sign */
  text: string;
  /** what it is compared with: "prema listopadu 2025." */
  against: string;
  /** whether a rise is good news (renewable share), bad news (CO₂) or neither (generation) */
  rise: "good" | "bad" | "neutral";
}

function changeHtml(change: Change): string {
  const tone =
    change.rise === "neutral" || change.value === 0
      ? "neutral"
      : change.value > 0 === (change.rise === "good")
        ? "good"
        : "bad";
  const arrow = change.value > 0 ? "▲" : change.value < 0 ? "▼" : "=";
  return `<span class="delta ${tone}"><b aria-hidden="true">${arrow}</b> ${e(change.text)}</span> ${e(change.against)}`;
}

/** The tiles, in a row of up to four on a wide screen, two on a phone; `plain` under a picture that leads. */
export function keyFigures(figures: readonly KeyFigure[], label: string, plain = false): string {
  if (figures.length === 0) return "";
  const tiles = figures.map(
    (figure, index) =>
      `<div class="kpi${index === 0 && !plain ? " main" : ""}"><p class="label">${e(figure.label)}</p><p class="big">${e(figure.value)}<small>${e(figure.unit)}</small></p>${
        figure.change ? `<p>${changeHtml(figure.change)}</p>` : ""
      }${figure.note ? `<p>${e(figure.note)}</p>` : ""}</div>`,
  );
  return `<section class="kpis${plain ? " plain" : ""}" aria-label="${e(label)}">${tiles.join("")}</section>`;
}

/** "879 GWh" → ["879", "GWh"]: the number and its unit, for a tile. */
export function splitUnit(text: string): [string, string] {
  const at = text.lastIndexOf(" ");
  return at < 0 ? [text, ""] : [text.slice(0, at), text.slice(at + 1)];
}

/** Width in the 0–1000 space of the bars' SVG, never less than a sliver for a value above zero. */
const span = (value: number, max: number): number =>
  max > 0 && value > 0 ? Math.max(4, Math.round((value / max) * 1000)) : 0;

const bar = (cls: string, value: number, max: number, y = 0, height = 10): string =>
  `<rect class="${cls}" x="0" y="${String(y)}" width="${String(span(value, max))}" height="${String(height)}" rx="2"/>`;

const svg = (body: string, height: number): string =>
  `<svg viewBox="0 0 1000 ${String(height)}" preserveAspectRatio="none" focusable="false">${body}</svg>`;

/** The mix of a period in one bar, each source its share, in the order given. */
export function mixBar(parts: readonly { tech: Technology; value: number }[]): string {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0);
  if (total <= 0) return "";
  let x = 0;
  const rects = parts
    .filter((part) => part.value > 0)
    .map((part) => {
      const width = (part.value / total) * 1000;
      const rect = `<rect class="t-${part.tech}" x="${x.toFixed(1)}" y="0" width="${Math.max(0, width - 3).toFixed(1)}" height="10"/>`;
      x += width;
      return rect;
    });
  return `<div class="mix" aria-hidden="true">${svg(rects.join(""), 10)}</div>`;
}

export interface SourceBar {
  tech: Technology;
  name: string;
  /** "313 GWh" */
  amount: string;
  /** "35,6 %" */
  share: string;
  value: number;
  /** the same source in the period compared with; null when that period is unknown or had none */
  before: number | null;
  /** the change against `before`, formatted ("▼ 4,9 %"), or "novo" for a source that had none */
  change: string;
}

/** One row per source: its bar, a thin bar for the period compared with, the amount, share and change. */
export function sourceBars(rows: readonly SourceBar[], legend: { now: string; before: string }): string {
  const max = Math.max(...rows.flatMap((row) => [row.value, row.before ?? 0]));
  const items = rows.map(
    (row) =>
      `<div class="srow"><span class="sname"><i class="t-${row.tech}"></i>${e(row.name)}</span><span class="sbar">${svg(
        bar(`t-${row.tech}`, row.value, max, 0, 13) +
          (row.before === null ? "" : bar("was", row.before, max, 16, 5)),
        21,
      )}</span><span class="sval"><b>${e(row.amount)}</b> <small>${e(row.share)}</small></span><span class="schg">${e(row.change)}</span></div>`,
  );
  const was = legend.before && rows.some((row) => row.before !== null);
  // with nothing to compare there is one kind of bar, and it needs no key
  const key = legend.now
    ? `<div class="key"><span><i class="cur"></i>${e(legend.now)}</span>${
        was ? `<span><i class="was"></i>${e(legend.before)}</span>` : ""
      }</div>`
    : "";
  return `<div class="sources" aria-hidden="true">${items.join("")}${key}</div>`;
}

export interface Column {
  /** short label under the column ("lis 26") or "" to leave it unlabelled */
  label: string;
  /** 0–1, or null for a gap (a month without complete data is not a zero) */
  value: number | null;
  /** the period the page is about and the one it is compared with, or the highest and the lowest of them all */
  mark?: "now" | "then" | "high" | "low";
  /** a label that a phone leaves out, so the ones it keeps do not run into each other */
  minor?: boolean;
}

/** Class names of the marked columns ("now" is taken by the live box of the home page, style.ts). */
const MARK_CLASS = { now: "cur", then: "prev", high: "cur", low: "low" } as const;

/** Columns of a share (0–100 %), with grid lines at every quarter and the labels in HTML under them. */
export function shareColumns(columns: readonly Column[], gap: string, i18n: I18n): string {
  return valueColumns(columns, 1, [i18n.percent(1), i18n.percent(0.5), i18n.percent(0)], gap);
}

/** What the marked columns are, in words under them: the colours are `high` and `low` of `valueColumns`. */
export const extremesKey = (high: string, low: string): string =>
  `<div class="key" aria-hidden="true"><span><i class="high"></i>${e(high)}</span><span><i class="low"></i>${e(low)}</span></div>`;

/** The steps of a coarse axis (1, 2, 5) and of a fine one, whose halves stay round too (plan P-3). */
const AXIS_STEPS = { coarse: [1, 2, 5, 10], fine: [1, 1.5, 2, 3, 4, 5, 6, 8, 10] } as const;

/**
 * The smallest "round" number (a step times a power of ten) not below `value`: the top of an axis. The fine
 * steps leave less of a chart empty (3.1 GW → 4 GW rather than 5 GW).
 */
export function roundUp(value: number, steps: keyof typeof AXIS_STEPS = "coarse"): number {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = AXIS_STEPS[steps].find((each) => each * power >= value) ?? 10;
  // 1.5 × 0.1 is 0.15000000000000002 in floating point
  return Number((step * power).toPrecision(12));
}

/**
 * Columns of any amount from 0 to `max`, with grid lines at every quarter; `axis` names the top, the middle
 * and the bottom ("200 GWh", "100", "0"). A column's `value` is in the same unit as `max`.
 */
export function valueColumns(
  columns: readonly Column[],
  max: number,
  axis: readonly [string, string, string],
  gap = "",
  /** "neutral" for an amount that is neither good nor bad news (gas delivered, CO₂ as a level) */
  tone: "good" | "neutral" = "good",
): string {
  const count = columns.length;
  if (count === 0 || !(max > 0)) return "";
  const scaled = columns.map((column) => ({
    ...column,
    value: column.value === null ? null : column.value / max,
  }));
  return drawColumns(scaled, axis, gap, tone);
}

function drawColumns(
  columns: readonly Column[],
  axis: readonly [string, string, string],
  gap: string,
  tone: "good" | "neutral" = "good",
): string {
  const count = columns.length;
  const width = 1000 / count;
  const grid = [0, 25, 50, 75, 100]
    .map(
      (level) => `<line x1="0" x2="1000" y1="${String(200 - level * 2)}" y2="${String(200 - level * 2)}"/>`,
    )
    .join("");
  const rects = columns
    .map((column, index) => {
      if (column.value === null) return "";
      const height = Math.max(1, Math.min(1, column.value) * 200);
      return `<rect class="col${column.mark ? ` ${MARK_CLASS[column.mark]}` : ""}" x="${(index * width + width * 0.14).toFixed(1)}" y="${(200 - height).toFixed(1)}" width="${(width * 0.72).toFixed(1)}" height="${height.toFixed(1)}" rx="3"/>`;
    })
    .join("");
  const labels = columns
    .map(
      (column) =>
        `<span${column.mark && column.mark !== "then" ? ' class="cur"' : column.minor ? ' class="minor"' : ""}>${e(column.label)}${column.value === null && column.label ? ` <small>${e(gap)}</small>` : ""}</span>`,
    )
    .join("");
  const [top, middle, bottom] = axis;
  return `<div class="columns${tone === "neutral" ? " neutral" : ""}" aria-hidden="true"><div class="axis"><span>${e(top)}</span><span>${e(middle)}</span><span>${e(bottom)}</span></div>${svg(`<g class="grid">${grid}</g>${rects}`, 200)}<div class="ticks">${labels}</div></div>`;
}

export interface RangeColumn {
  /** the year under the column, or "" to leave it unlabelled */
  label: string;
  /** a measured year's value, or null when the year is projected (or not measured) */
  measured: number | null;
  /** a projected year's three scenarios; null for a measured year */
  range: { low: number; base: number; high: number } | null;
  /** a label that a phone leaves out */
  minor?: boolean;
}

/**
 * Measured years as full columns, projected years as a pale column from the lowest to the highest scenario
 * with a line across it at the middle one (Faza P-3): a range, not a forecast, drawn with rect and line only
 * (markdown.ts). Values are in the unit of `max`; `axis` names the top, the middle and the bottom.
 */
export function rangeColumns(
  columns: readonly RangeColumn[],
  max: number,
  axis: readonly [string, string, string],
  legend: { measured: string; range: string; base: string },
): string {
  const count = columns.length;
  if (count === 0 || !(max > 0)) return "";
  const width = 1000 / count;
  const y = (value: number): number => 200 - Math.min(1, Math.max(0, value / max)) * 200;
  const grid = [0, 25, 50, 75, 100]
    .map(
      (level) => `<line x1="0" x2="1000" y1="${String(200 - level * 2)}" y2="${String(200 - level * 2)}"/>`,
    )
    .join("");
  const marks = columns
    .map((column, index) => {
      const x = index * width + width * 0.14;
      const w = width * 0.72;
      if (column.measured !== null) {
        const top = y(column.measured);
        return `<rect class="col cur" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(1, 200 - top).toFixed(1)}" rx="3"/>`;
      }
      if (column.range === null) return "";
      const top = y(column.range.high);
      const bottom = y(column.range.low);
      const middle = y(column.range.base).toFixed(1);
      return `<rect class="rng" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(2, bottom - top).toFixed(1)}" rx="3"/><line class="mid" x1="${x.toFixed(1)}" x2="${(x + w).toFixed(1)}" y1="${middle}" y2="${middle}"/>`;
    })
    .join("");
  const labels = columns
    .map((column) => `<span${column.minor ? ' class="minor"' : ""}>${e(column.label)}</span>`)
    .join("");
  const [top, middle, bottom] = axis;
  // a div, not a paragraph: the Markdown copy reads every <p> as a sentence, and the table says it all
  const key = `<div class="rkey" aria-hidden="true"><span><i class="k-col"></i>${e(legend.measured)}</span><span><i class="k-rng"></i>${e(legend.range)}</span><span><i class="k-mid"></i>${e(legend.base)}</span></div>`;
  return `<div class="columns ranged" aria-hidden="true"><div class="axis"><span>${e(top)}</span><span>${e(middle)}</span><span>${e(bottom)}</span></div>${svg(`<g class="grid">${grid}</g>${marks}`, 200)}<div class="ticks">${labels}</div></div>${key}`;
}

/**
 * The way to a target: a column per measured year (0–100, percent), the target as a line across, and between
 * the latest year and the target's year a dashed field as high as the gap. Only what was measured and the
 * target are drawn, no path between them. Lengths are percentages of an SVG without a `viewBox`, so the words
 * in it keep their size on a phone. A year without a value leaves its place empty.
 */
export function targetColumns(
  measured: readonly { year: number; value: number | null }[],
  target: { year: number; value: number },
  words: { target: string; latest: string; gap: string | null },
): string {
  const first = measured[0]?.year;
  const latest = measured.findLast((each) => each.value !== null);
  if (first === undefined || latest?.value == null) return "";
  const count = Math.max(target.year, latest.year) - first + 1;
  const width = 100 / count;
  const max = Math.max(target.value, ...measured.map((each) => each.value ?? 0)) * 1.18;
  const y = (value: number): number => 100 - (value / max) * 100;
  const pc = (value: number): string => `${value.toFixed(2)}%`;
  const columns = measured
    .map(({ year, value }) =>
      value === null
        ? ""
        : `<rect class="col${year === latest.year ? " cur" : ""}" x="${pc((year - first + 0.12) * width)}" y="${pc(y(value))}" width="${pc(width * 0.76)}" height="${pc(100 - y(value))}" rx="3"/>`,
    )
    .join("");
  const from = (latest.year - first + 1) * width;
  const [top, low] = [y(target.value), y(latest.value)];
  const gap =
    words.gap === null || from >= 100 || low <= top
      ? ""
      : `<rect class="gap" x="${pc(from)}" y="${pc(top)}" width="${pc(100 - from)}" height="${pc(low - top)}"/><text x="${pc((from + 100) / 2)}" y="${pc((top + low) / 2)}" dy=".35em" text-anchor="middle">${e(words.gap)}</text>`;
  const line = `<line x1="0" x2="100%" y1="${pc(top)}" y2="${pc(top)}"/><text x="0" y="${pc(top)}" dy="-.6em">${e(words.target)}</text>`;
  const value = `<text x="${pc((latest.year - first + 0.88) * width)}" y="${pc(low)}" dy="-.5em" text-anchor="end">${e(words.latest)}</text>`;
  const labels = Array.from({ length: count }, (_, index) => {
    const year = first + index;
    const own = year === latest.year || year === target.year;
    // a phone keeps every third measured year, the latest one and the target's
    const minor = !own && (latest.year - year) % 3 !== 0;
    return `<span${own ? ' class="cur"' : minor || year > latest.year ? ' class="minor"' : ""}>${String(year)}</span>`;
  }).join("");
  return `<div class="to-target" aria-hidden="true"><svg focusable="false">${columns}${gap}${line}${value}</svg><div class="ticks">${labels}</div></div>`;
}

/**
 * One line over the months from January of the first year to December of the last, on an axis from 0 to `top`
 * with a grid line every `step`; `reference` is a value on that grid, drawn as a dashed line. The latest value
 * is a dot, a month without a value is a gap. Every `every`-th year is named, counted back from the last.
 */
export function monthLine(
  /** "2013-01", the month of the first value */
  first: string,
  values: readonly (number | null)[],
  scale: { top: number; step: number; reference: number },
  every = 1,
): string {
  const start = Number(first.slice(0, 4));
  const offset = Number(first.slice(5, 7)) - 1;
  const years = Math.ceil((offset + values.length) / 12);
  const latest = values.findLastIndex((value) => value !== null);
  if (latest < 0) return "";
  const x = (index: number): string => (((offset + index + 0.5) / (years * 12)) * 1000).toFixed(1);
  const y = (value: number): string => (200 - (value / scale.top) * 200).toFixed(1);
  const d = values
    .map((value, index) =>
      value === null ? "" : `${(values[index - 1] ?? null) === null ? "M" : "L"}${x(index)} ${y(value)}`,
    )
    .join("");
  const levels = Array.from(
    { length: Math.round(scale.top / scale.step) + 1 },
    (_, index) => scale.top - index * scale.step,
  );
  const across = (value: number): string => `<line x1="0" x2="1000" y1="${y(value)}" y2="${y(value)}"/>`;
  const [endX, endY] = [x(latest), y(values[latest] ?? 0)];
  const body =
    `<g class="grid">${levels.map(across).join("")}</g><g class="ref">${across(scale.reference)}</g>` +
    `<path d="${d}"/><line class="dot" x1="${endX}" x2="${endX}" y1="${endY}" y2="${endY}"/>`;
  const axis = levels
    .map((level) => `<span${level === scale.reference ? ' class="cur"' : ""}>${String(level)}</span>`)
    .join("");
  const ticks = Array.from({ length: years }, (_, index) => {
    const back = years - 1 - index;
    const label = back % every === 0 ? String(start + index) : "";
    // a phone keeps every third year of a chart that names them all
    return `<span${every > 1 || back % 3 === 0 ? "" : ' class="minor"'}>${label}</span>`;
  }).join("");
  return `<div class="columns line" aria-hidden="true"><div class="axis">${axis}</div>${svg(body, 200)}<div class="ticks">${ticks}</div></div>`;
}

export interface RankRow {
  /** HTML: the name, usually a link */
  name: string;
  /** 0–1 */
  value: number;
  /** "65,9 %" */
  text: string;
  /** a second line under the value: "173 g/kWh · Hidro" */
  detail: string;
  /** the row the page is about */
  own?: boolean;
}

/** A ranking with a bar of a share (0–100 %) per row; `wide` leaves room for a longer second line. */
export function rankBars(rows: readonly RankRow[], wide = false): string {
  const items = rows.map(
    (row) =>
      `<div class="rrow${row.own ? " own" : ""}"><span class="rname">${row.name}</span><span class="rbar">${svg(
        `<rect class="track" x="0" y="0" width="1000" height="10" rx="5"/>${bar("fill", row.value, 1, 0, 10)}`,
        10,
      )}</span><span class="sval"><b>${e(row.text)}</b>${row.detail === "" ? "" : ` <small>${e(row.detail)}</small>`}</span></div>`,
  );
  return `<div class="ranking${wide ? " wide" : ""}">${items.join("")}</div>`;
}

/** Words every page's charts share. */
export const CHART_COPY = {
  hr: { table: "Tablica s brojkama", figures: "Ključne brojke" },
  en: { table: "The figures as a table", figures: "Key figures" },
} as const;

/** A table behind a summary line, for the reader who wants the exact figures under a chart. */
export function tableBehind(summary: string, table: string): string {
  return `<details class="data"><summary>${e(summary)}</summary>${table}</details>`;
}
