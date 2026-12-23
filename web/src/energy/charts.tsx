/**
 * Chart.js behind two small components. Only this module imports Chart.js, so it arrives with the energy
 * view and component tests can replace it.
 */
import {
  type ActiveElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type ChartEvent,
  type Plugin,
  type ScriptableContext,
  type TooltipItem,
} from "chart.js";
import { useEffect, useRef } from "react";

import { bareDot, emphasis, labelWeight, nextChoice } from "./highlight";

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
);

export interface BarSeries {
  label: string;
  color: string;
  values: (number | null)[];
  /** drawn in stripes: a group of sources, told from a single source by more than its colour */
  hatched?: boolean;
}

/**
 * A level the values are read against (the EU daily limit for PM2.5): a dashed horizontal line with its name in
 * the legend, so it is never mistaken for data. Pass a stable object (memoized): the chart redraws on change.
 */
export interface Limit {
  label: string;
  value: number;
  color: string;
}

/** the limit as a line dataset across every label */
function limitLine(limit: Limit, length: number) {
  return {
    type: "line" as const,
    label: limit.label,
    data: Array.from({ length }, () => limit.value),
    borderColor: limit.color,
    backgroundColor: limit.color,
    borderWidth: 1.5,
    borderDash: [6, 4],
    pointRadius: 0,
    pointHitRadius: 0,
    tension: 0,
  };
}

interface Common {
  labels: string[];
  /** accessible summary of what the chart shows */
  description: string;
  /** formats a value in the chart's unit for axes and tooltips */
  format: (value: number) => string;
  ink: string;
  grid: string;
}

export interface StackedProps extends Common {
  bars: BarSeries[];
  /** a line over the bars (total consumption); left out when the bars say it all */
  line?: BarSeries;
  /** 0–1 per label; incomplete periods are drawn lighter */
  coverage: number[];
  /** extra tooltip line for a label index (e.g. "data for 19 of 31 days") */
  note: (index: number) => string | null;
  /** the top of the value axis, when it is known (100 for shares that add up to 100 %) */
  max?: number;
  /** the series side by side instead of stacked (two cities' months); default stacked */
  grouped?: boolean;
  limit?: Limit;
  /** the value axis in one unit, named once by `axisTitle`; the tooltip keeps `format`. Default: `format` */
  tickFormat?: (value: number) => string;
  axisTitle?: string;
  /** columns the chart is about (the two a finding compares): a band behind each and a bold label */
  marked?: readonly number[];
  /** every column keeps its name, tilted when they do not fit side by side; default: some names are skipped */
  everyLabel?: boolean;
}

/** The column (period) chosen by a click or a tap; null when none is. */
type Chosen = () => number | null;

function inside(box: { left: number; right: number; top: number; bottom: number }, x: number, y: number) {
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

/**
 * The column under a click, or null for a click beside the columns; undefined for a click on the legend, which
 * keeps its own meaning (it hides a series) and leaves the choice as it is.
 */
function clickedColumn(
  chart: Chart,
  event: ChartEvent,
  elements: readonly ActiveElement[],
): number | null | undefined {
  const { x, y } = event;
  if (x === null || y === null) return null;
  const legend = chart.legend;
  if (legend && inside(legend, x, y)) return undefined;
  if (!inside(chart.chartArea, x, y)) return null;
  // the chart's interaction is by index, so these are the elements of the column under the click
  return elements[0]?.index ?? null;
}

/** A soft band behind column `index`. */
function drawBand(chart: Chart, index: number, colour: string, opacity: number): void {
  const scale = chart.scales.x;
  const count = chart.data.labels?.length ?? 0;
  if (!scale || count === 0) return;
  const width = (chart.chartArea.right - chart.chartArea.left) / count;
  const x = scale.getPixelForValue(index);
  const { ctx } = chart;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = colour;
  ctx.fillRect(x - width / 2, chart.chartArea.top, width, chart.chartArea.bottom - chart.chartArea.top);
  ctx.restore();
}

/** A soft band behind the chosen column, so it stands out even where its bars or points are small. */
function chosenBand(chosen: Chosen, colour: string): Plugin {
  return {
    id: "chosenBand",
    beforeDatasetsDraw(chart) {
      const index = chosen();
      if (index !== null) drawBand(chart, index, colour, 0.14);
    },
  };
}

/** A fainter band behind the columns the chart is about; it stays, whatever is chosen by a click. */
function markedBands(marked: readonly number[], colour: string): Plugin {
  return {
    id: "markedBands",
    beforeDatasetsDraw(chart) {
      for (const index of marked) drawBand(chart, index, colour, 0.08);
    },
  };
}

/**
 * A Chart.js chart on the returned canvas, made again when `deps` change. A click or a tap on a column chooses
 * it (the config draws it with `chosen`); on it again, or beside the columns, clears. New data clears too.
 */
function useChart(config: (chosen: Chosen) => ChartConfiguration, band: string, deps: unknown[]) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current) return;
    let current: number | null = null;
    const chosen: Chosen = () => current;
    const made = config(chosen);
    const legend = made.options?.plugins?.legend;
    const chart = new Chart(canvas.current, {
      ...made,
      options: {
        ...made.options,
        plugins: {
          ...made.options?.plugins,
          legend: {
            ...legend,
            labels: {
              ...legend?.labels,
              // the legend's swatch reads the style of the first column: draw it as if nothing were chosen
              generateLabels: (owner) => {
                const kept = current;
                current = null;
                try {
                  return Chart.defaults.plugins.legend.labels.generateLabels(owner);
                } finally {
                  current = kept;
                }
              },
            },
          },
        },
        onClick: (event, elements, owner) => {
          const clicked = clickedColumn(owner, event, elements);
          if (clicked === undefined) return;
          current = nextChoice(current, clicked);
          owner.update("none");
        },
        onHover: (event, _elements, owner) => {
          const { x, y } = event;
          owner.canvas.style.cursor =
            x !== null && y !== null && inside(owner.chartArea, x, y) ? "pointer" : "default";
        },
      },
      plugins: [...(made.plugins ?? []), chosenBand(chosen, band)],
    });
    return () => {
      chart.destroy();
    };
    // the config factory is rebuilt from `deps`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return canvas;
}

/** The column of a drawn element; undefined for the dataset itself (the legend's swatch). */
function columnOf(ctx: { type: string; dataIndex: number }): number | undefined {
  return ctx.type === "data" ? ctx.dataIndex : undefined;
}

function alpha(hex: string, value: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${value})`;
}

const hatches = new Map<string, CanvasPattern | string>();

/**
 * Diagonal stripes of `colour` at `opacity`, as a fill; the plain colour where a canvas cannot make a pattern.
 * Kept by colour and opacity, because a bar asks again on every draw.
 */
function hatch(colour: string, opacity: number): CanvasPattern | string {
  const key = `${colour}/${String(opacity)}`;
  const kept = hatches.get(key);
  if (kept !== undefined) return kept;
  const size = 8;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext("2d");
  let made: CanvasPattern | string = alpha(colour, opacity);
  if (ctx) {
    ctx.fillStyle = alpha(colour, opacity * 0.35);
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = alpha(colour, opacity);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "square";
    // one diagonal and its two corners, so the stripes meet across the tiles
    for (const shift of [-size, 0, size]) {
      ctx.beginPath();
      ctx.moveTo(shift, size);
      ctx.lineTo(shift + size, 0);
      ctx.stroke();
    }
    made = ctx.createPattern(tile, "repeat") ?? made;
  }
  hatches.set(key, made);
  return made;
}

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function StackedChart(props: StackedProps) {
  const {
    labels,
    bars,
    line,
    coverage,
    note,
    description,
    format,
    ink,
    grid,
    max,
    grouped = false,
    limit,
    tickFormat,
    axisTitle,
    marked,
    everyLabel = false,
  } = props;
  const canvas = useChart(
    (chosen) => ({
      type: "bar",
      ...(marked && marked.length > 0 ? { plugins: [markedBands(marked, ink)] } : {}),
      data: {
        labels,
        datasets: [
          ...bars.map((bar) => ({
            type: "bar" as const,
            label: bar.label,
            data: bar.values,
            stack: grouped ? bar.label : "generation",
            // incomplete periods are paler, so a short bar is never mistaken for low generation; while a
            // column is chosen, the others fade
            backgroundColor: (ctx: ScriptableContext<"bar">) => {
              const fill = bar.hatched ? hatch : alpha;
              const at = columnOf(ctx);
              if (at === undefined) return fill(bar.color, 0.88);
              return fill(bar.color, ((coverage[at] ?? 1) >= 1 ? 0.88 : 0.35) * emphasis(at, chosen()));
            },
            borderColor: (ctx: ScriptableContext<"bar">) => {
              const at = columnOf(ctx);
              return at === undefined ? bar.color : alpha(bar.color, emphasis(at, chosen()));
            },
            borderWidth: coverage.map((c) => (c >= 1 ? 0 : 1)),
          })),
          ...(line
            ? [
                {
                  type: "line" as const,
                  label: line.label,
                  data: line.values,
                  borderColor: line.color,
                  backgroundColor: line.color,
                  borderWidth: 2,
                  pointRadius: (ctx: ScriptableContext<"line">) => {
                    const at = columnOf(ctx);
                    if (at === undefined) return 2;
                    return at === chosen() ? 6 : (coverage[at] ?? 1) >= 1 ? 2 : 4;
                  },
                  // incomplete periods: hollow point, dashed segments, like the paler bars
                  pointBackgroundColor: coverage.map((c) => (c >= 1 ? line.color : "rgba(0,0,0,0)")),
                  segment: {
                    borderDash: (ctx: { p0DataIndex: number; p1DataIndex: number }) =>
                      (coverage[ctx.p0DataIndex] ?? 0) < 1 || (coverage[ctx.p1DataIndex] ?? 0) < 1
                        ? [5, 4]
                        : undefined,
                  },
                  spanGaps: false,
                  tension: 0.25,
                },
              ]
            : []),
          ...(limit ? [limitLine(limit, labels.length)] : []),
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reducedMotion() ? false : { duration: 300 },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            stacked: !grouped,
            grid: { display: false },
            ticks: {
              color: ink,
              // skipping sizes every slot by the longest name, so one name too wide would drop every second one
              ...(everyLabel ? { autoSkip: false, maxRotation: 90 } : { maxRotation: 0, autoSkipPadding: 8 }),
              ...(marked && marked.length > 0
                ? { font: (ctx: { index: number }) => ({ weight: labelWeight(ctx.index, marked) }) }
                : {}),
            },
          },
          y: {
            stacked: !grouped,
            beginAtZero: true,
            ...(max === undefined ? {} : { max }),
            grid: { color: grid },
            ticks: { color: ink, callback: (value) => (tickFormat ?? format)(Number(value)) },
            ...(axisTitle === undefined ? {} : { title: { display: true, text: axisTitle, color: ink } }),
          },
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: ink, usePointStyle: true, boxWidth: 8, boxHeight: 8 },
          },
          tooltip: {
            callbacks: {
              label: (item: TooltipItem<"bar" | "line">) =>
                item.parsed.y === null
                  ? `${item.dataset.label ?? ""}: —`
                  : `${item.dataset.label ?? ""}: ${format(item.parsed.y)}`,
              footer: (items: TooltipItem<"bar" | "line">[]) => note(items[0]?.dataIndex ?? 0) ?? "",
            },
          },
        },
      },
    }),
    ink,
    [
      labels,
      bars,
      line,
      coverage,
      note,
      format,
      ink,
      grid,
      max,
      grouped,
      limit,
      tickFormat,
      axisTitle,
      marked,
      everyLabel,
    ],
  );
  return <canvas ref={canvas} role="img" aria-label={description} />;
}

export interface LinesProps extends Common {
  lines: BarSeries[];
  /** a dot on every value; off for long daily series, where the dots would be the line */
  points?: boolean;
  /** without dots: the column whose values get a larger dot (the worst day) */
  mark?: number;
  /** the top of the value axis, when it is known (100 for a fill in %) */
  max?: number;
  limit?: Limit;
}

export function LinesChart({
  labels,
  lines,
  description,
  format,
  ink,
  grid,
  points = true,
  mark,
  max,
  limit,
}: LinesProps) {
  const canvas = useChart(
    (chosen) => ({
      type: "line",
      data: {
        labels,
        datasets: [
          ...lines.map((line) => ({
            label: line.label,
            data: line.values,
            borderColor: line.color,
            backgroundColor: line.color,
            borderWidth: 2,
            // the chosen column's points are larger; the rest fade
            // without dots, a value with nothing either side still gets one (no line can show it)
            pointRadius: points
              ? (ctx: ScriptableContext<"line">) => (columnOf(ctx) === chosen() ? 6 : 3)
              : (ctx: ScriptableContext<"line">) => {
                  const at = columnOf(ctx);
                  return at === undefined ? 0 : bareDot(line.values, at, mark ?? null);
                },
            pointHitRadius: points ? 3 : 6,
            pointBackgroundColor: (ctx: ScriptableContext<"line">) => {
              const at = columnOf(ctx);
              return at === undefined ? line.color : alpha(line.color, emphasis(at, chosen()));
            },
            pointBorderColor: (ctx: ScriptableContext<"line">) => {
              const at = columnOf(ctx);
              return at === undefined ? line.color : alpha(line.color, emphasis(at, chosen()));
            },
            spanGaps: false,
            tension: 0.25,
          })),
          ...(limit ? [limitLine(limit, labels.length)] : []),
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reducedMotion() ? false : { duration: 300 },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: { color: ink, maxTicksLimit: points ? undefined : 7 } },
          y: {
            beginAtZero: true,
            ...(max === undefined ? {} : { max }),
            grid: { color: grid },
            ticks: { color: ink, callback: (value) => format(Number(value)) },
          },
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: ink, usePointStyle: true, boxWidth: 8, boxHeight: 8 },
          },
          tooltip: {
            callbacks: {
              label: (item: TooltipItem<"line">) =>
                item.parsed.y === null
                  ? `${item.dataset.label ?? ""}: —`
                  : `${item.dataset.label ?? ""}: ${format(item.parsed.y)}`,
            },
          },
        },
      },
    }),
    ink,
    [labels, lines, format, ink, grid, points, mark, max, limit],
  );
  return <canvas ref={canvas} role="img" aria-label={description} />;
}

export interface ProjectionProps extends Common {
  /** the technology's colour: every line is the same thing, measured or projected */
  color: string;
  measured: BarSeries;
  base: BarSeries;
  conservative: BarSeries;
  ambitious: BarSeries;
  /** the legend's name for the band between conservative and ambitious */
  rangeLabel: string;
}

/**
 * Measured years as a line with points, the base scenario as a dashed line, and the range between the
 * conservative and the ambitious scenario as a pale band with thin edges. One hue: the band says
 * "uncertain", not "another series".
 */
export function ProjectionChart(props: ProjectionProps) {
  const {
    labels,
    color,
    measured,
    base,
    conservative,
    ambitious,
    rangeLabel,
    description,
    format,
    ink,
    grid,
  } = props;
  const canvas = useChart(
    () => ({
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: conservative.label,
            data: conservative.values,
            borderColor: alpha(color, 0.55),
            borderWidth: 1,
            borderDash: [3, 3],
            pointRadius: 0,
            pointHitRadius: 8,
            fill: false,
            spanGaps: false,
          },
          {
            label: ambitious.label,
            data: ambitious.values,
            borderColor: alpha(color, 0.55),
            borderWidth: 1,
            borderDash: [3, 3],
            pointRadius: 0,
            pointHitRadius: 8,
            // the band: filled down to the conservative line
            fill: "-1",
            backgroundColor: alpha(color, 0.16),
            spanGaps: false,
          },
          {
            label: base.label,
            data: base.values,
            borderColor: color,
            backgroundColor: color,
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: 0,
            pointHitRadius: 8,
            fill: false,
            spanGaps: false,
          },
          {
            label: measured.label,
            data: measured.values,
            borderColor: color,
            backgroundColor: color,
            borderWidth: 2,
            pointRadius: 4,
            fill: false,
            spanGaps: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reducedMotion() ? false : { duration: 300 },
        interaction: { mode: "index", intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: { color: ink, maxRotation: 0, autoSkipPadding: 8 } },
          y: {
            beginAtZero: true,
            grid: { color: grid },
            ticks: { color: ink, callback: (value) => format(Number(value)) },
          },
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              color: ink,
              boxWidth: 18,
              boxHeight: 8,
              // three entries: measured, base, and the band (named once, on its lower edge)
              filter: (item) => item.datasetIndex !== 1,
              generateLabels: (chart) =>
                Chart.defaults.plugins.legend.labels.generateLabels(chart).map((item) =>
                  item.datasetIndex === 0
                    ? {
                        ...item,
                        text: rangeLabel,
                        fillStyle: alpha(color, 0.16),
                        strokeStyle: alpha(color, 0.55),
                      }
                    : item,
                ),
            },
          },
          tooltip: {
            itemSort: (a, b) => b.datasetIndex - a.datasetIndex,
            callbacks: {
              label: (item: TooltipItem<"line">) =>
                item.parsed.y === null ? "" : `${item.dataset.label ?? ""}: ${format(item.parsed.y)}`,
            },
            filter: (item) => item.parsed.y !== null,
          },
        },
      },
    }),
    ink,
    [labels, color, measured, base, conservative, ambitious, rangeLabel, format, ink, grid],
  );
  return <canvas ref={canvas} role="img" aria-label={description} />;
}

/** The width, in CSS pixels, a chart is drawn at for a picture to pass on, and the pixels per CSS pixel. */
export const PICTURE_WIDTH = 900;
export const PICTURE_RATIO = 2;

/**
 * The Chart.js chart behind `canvas`, drawn again for a picture: no wider than PICTURE_WIDTH and at twice the
 * pixels, so its labels stay readable when a wide desktop chart is posted and seen on a phone. The chart on the
 * page is not touched: a twin is drawn off screen from a copy of its data and options, and thrown away.
 * Null when the canvas is not a Chart.js chart (the ring is drawn by hand), so the caller keeps the canvas.
 */
export function pictureOfChart(canvas: HTMLCanvasElement, ratio = PICTURE_RATIO): HTMLCanvasElement | null {
  const chart = Chart.getChart(canvas);
  if (!chart) return null;
  const width = Math.min(chart.width, PICTURE_WIDTH);
  const holder = document.createElement("div");
  holder.style.cssText = `position:fixed;left:-10000px;top:0;width:${String(width)}px;height:${String(chart.height)}px`;
  const twinCanvas = document.createElement("canvas");
  holder.append(twinCanvas);
  document.body.append(holder);
  try {
    // the twin is built from what the page's chart was built from (useChart passes a ChartConfiguration)
    const { type, data, options, plugins = [] } = chart.config as ChartConfiguration;
    // copies of the arrays: Chart.js watches a data array, and the twin must not take the page's chart's watch
    const twin = new Chart(twinCanvas, {
      type,
      data: {
        labels: [...(data.labels ?? [])],
        datasets: data.datasets.map((dataset) => ({ ...dataset, data: [...dataset.data] })),
      },
      options: {
        ...options,
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        devicePixelRatio: ratio,
      },
      plugins: [...plugins],
    });
    const picture = document.createElement("canvas");
    picture.width = twinCanvas.width;
    picture.height = twinCanvas.height;
    picture.getContext("2d")?.drawImage(twinCanvas, 0, 0);
    twin.destroy();
    return picture;
  } finally {
    holder.remove();
  }
}
