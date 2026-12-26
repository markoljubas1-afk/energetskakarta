/**
 * The picture "geothermal energy through the years": a country's electricity and directly used heat, year by
 * year, from Eurostat. Unlike the other pictures it is a chart, because the news is how the two moved. The
 * findings are the ones the geothermal page writes (`geothermalTrend`), so the two cannot disagree.
 */
import { geothermalTrend, usesGeothermal, type GeothermalStats, geothermalOf } from "../data/geothermalStats";
import type { I18n } from "../i18n";
import { roundUp } from "../seo/charts";
import { CARD_COLOURS, CARD_SIZES, paintCard, wrap, type CardFormat } from "./dayCard";

/** "?pic=geothermal" in the address the page was opened with. */
export const GEOTHERMAL_PICTURE = "geothermal";

export function askedGeothermalPicture(search: string): typeof GEOTHERMAL_PICTURE | null {
  return new URLSearchParams(search).get("pic") === GEOTHERMAL_PICTURE ? GEOTHERMAL_PICTURE : null;
}

/** 5,675 GWh, 12 GWh, 48.0 → 48 GWh, 18.5 GWh: whole numbers from 100 up. */
export const gwhText = (value: number, i18n: I18n): string =>
  `${i18n.number(value, value < 100 ? 1 : 0)} GWh`;

/** "−54 %", "+68 %": whole percent, always signed; "–" when there is nothing to compare with. */
export function changeText(change: number | null, i18n: I18n): string {
  if (change === null) return "–";
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";
  return `${sign}${i18n.percent(Math.abs(change))}`;
}

/** Electricity whose best year is under this part of the axis is written, not drawn: its columns would not show. */
const LEAST_DRAWN = 0.05;

export interface GeothermalPanel {
  label: string;
  /** the last year's figure, "0 GWh" */
  value: string;
  /** what the columns say in one line; "" when there is nothing to add */
  finding: string;
  values: number[];
}

export interface GeothermalCardText {
  title: string;
  subtitle: string;
  years: number[];
  /** the top of the axis every panel shares, GWh */
  top: number;
  axis: [string, string, string];
  panels: GeothermalPanel[];
  footer: string;
}

/** The countries a picture can be made for, in the order given. */
export const geothermalCountries = (doc: GeothermalStats, order: readonly string[]): string[] =>
  order.filter((country) => {
    const row = geothermalOf(doc, country);
    return row !== null && usesGeothermal(row) && geothermalTrend(doc, country) !== null;
  });

/** What the picture says, in the reader's language; null for a country without a series. */
export function geothermalCardText(
  doc: GeothermalStats,
  country: string,
  i18n: I18n,
): GeothermalCardText | null {
  const trend = geothermalTrend(doc, country);
  if (!trend) return null;
  const { t } = i18n;
  const { years, first, last, peak } = trend;
  const top = roundUp(trend.highest, "fine");
  const panels: GeothermalPanel[] = [];
  const heat: string[] = [];
  if (trend.heatChange !== null) {
    heat.push(t("geoCardChange", { change: changeText(trend.heatChange, i18n), year: first.year }));
  }
  if (peak) {
    const best = t("geoCardPeak", { value: gwhText(peak.gwh, i18n), year: peak.year });
    if (peak.gwh / top >= LEAST_DRAWN) {
      panels.push({
        label: t("geoCardElectricity"),
        value: gwhText(last.gwh, i18n),
        finding: best,
        values: years.map((each) => each.gwh),
      });
    } else {
      heat.push(t("geoCardElectricityToo", { value: gwhText(last.gwh, i18n), best }));
    }
  }
  panels.push({
    label: t("geoCardHeat"),
    value: gwhText(last.heatGwh, i18n),
    finding: heat.join(" · "),
    values: years.map((each) => each.heatGwh),
  });
  return {
    title: t("geoCardTitle"),
    subtitle: t("geoCardYears", { country: i18n.country(country), first: first.year, last: last.year }),
    years: years.map((each) => each.year),
    top,
    axis: [`${i18n.number(top)} GWh`, i18n.number(top / 2), "0"],
    panels,
    footer: t(trend.flagged ? "geoCardFooterProvisional" : "geoCardFooter"),
  };
}

/** The picture in words, every year's figure included, for a screen reader and for the test. */
export function geothermalCardSummary(text: GeothermalCardText, i18n: I18n): string {
  const panels = text.panels.map((panel) => {
    const series = panel.values
      .map((value, at) => `${String(text.years[at])}: ${i18n.number(value, value < 100 ? 1 : 0)}`)
      .join("; ");
    return `${panel.label} ${panel.value}${panel.finding ? ` (${panel.finding})` : ""}. GWh: ${series}`;
  });
  return `${text.title}. ${text.subtitle}: ${panels.join(". ")}. ${text.footer}`;
}

/** The columns before the last year: the accent held back, still 3:1 against the card. */
const EARLIER = "#4a8f9d";
const GRID = "rgba(169,183,194,0.28)";

/** The measures of one panel, in the picture's pixels. */
interface Measures {
  label: number;
  value: number;
  finding: number;
  tick: number;
  /** the room for the axis' words, left of the columns */
  gutter: number;
}

/**
 * One panel in its box: the words from the top, the years along the bottom, and the columns in whatever height
 * is left between them. `lines` is the room kept for the finding, the same in every panel, so that the panels'
 * columns are equally tall for equal figures.
 */
function drawPanel(
  ctx: CanvasRenderingContext2D,
  text: GeothermalCardText,
  panel: GeothermalPanel,
  box: { x: number; y: number; width: number; bottom: number },
  lines: number,
  m: Measures,
  font: string,
): void {
  const { x, width } = box;
  let y = box.y + m.label;
  ctx.textAlign = "left";
  ctx.fillStyle = CARD_COLOURS.ink;
  ctx.font = `500 ${String(m.label)}px ${font}`;
  ctx.fillText(panel.label, x, y);
  y += Math.round(m.value * 1.12);
  ctx.fillStyle = CARD_COLOURS.accent;
  ctx.font = `700 ${String(m.value)}px ${font}`;
  ctx.fillText(panel.value, x, y);
  const after = x + ctx.measureText(panel.value).width + Math.round(m.finding * 0.6);
  ctx.fillStyle = CARD_COLOURS.muted;
  ctx.font = `400 ${String(m.finding)}px ${font}`;
  ctx.fillText(String(text.years.at(-1)), after, y);
  y += Math.round(m.finding * 1.5);
  wrap((each) => ctx.measureText(each).width, panel.finding, width).forEach((line, at) => {
    ctx.fillText(line, x, y + at * Math.round(m.finding * 1.3));
  });
  y += lines * Math.round(m.finding * 1.3);

  const plotTop = y + Math.round(m.tick * 0.6);
  const bottom = box.bottom - Math.round(m.tick * 1.5);
  const plot = bottom - plotTop;
  const left = x + m.gutter;
  ctx.font = `400 ${String(m.tick)}px ${font}`;
  ctx.textAlign = "right";
  text.axis.forEach((words, at) => {
    const line = plotTop + (plot * at) / 2;
    ctx.fillStyle = GRID;
    ctx.fillRect(left, line - 1, width - m.gutter, 2);
    ctx.fillStyle = CARD_COLOURS.muted;
    ctx.fillText(words, left - 12, line + Math.round(m.tick * 0.35));
  });

  const slot = (width - m.gutter) / panel.values.length;
  ctx.textAlign = "center";
  panel.values.forEach((value, at) => {
    const now = at === panel.values.length - 1;
    const height = Math.min(1, value / text.top) * plot;
    if (height > 0) {
      ctx.fillStyle = now ? CARD_COLOURS.accent : EARLIER;
      ctx.beginPath();
      // a year with a little is a thin line, a year of 0 is only the axis
      const drawn = Math.max(2, height);
      const corner = Math.min(4, drawn);
      ctx.roundRect(left + slot * (at + 0.14), bottom - drawn, slot * 0.72, drawn, [corner, corner, 0, 0]);
      ctx.fill();
    }
    if ((panel.values.length - 1 - at) % 3 === 0) {
      ctx.fillStyle = now ? CARD_COLOURS.ink : CARD_COLOURS.muted;
      ctx.fillText(String(text.years[at]), left + slot * (at + 0.5), box.bottom);
    }
  });
  ctx.textAlign = "left";
}

/** Draw the picture on a canvas of the format's size (CARD_SIZES): panels side by side, or one under another. */
export function drawGeothermalCard(
  ctx: CanvasRenderingContext2D,
  text: GeothermalCardText,
  font: string,
  format: CardFormat = "wide",
): void {
  const { width, height } = CARD_SIZES[format];
  const story = format === "story";
  const margin = story ? 96 : 64;
  const room = width - 2 * margin;
  paintCard(ctx, width, height, story ? 16 : 10);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const measure = (each: string): number => ctx.measureText(each).width;

  let y = story ? 250 : 104;
  ctx.fillStyle = CARD_COLOURS.ink;
  ctx.font = `700 ${story ? "60" : "46"}px ${font}`;
  for (const line of wrap(measure, text.title, room)) {
    ctx.fillText(line, margin, y);
    y += story ? 72 : 48;
  }
  ctx.fillStyle = CARD_COLOURS.muted;
  ctx.font = `400 ${story ? "39" : "30"}px ${font}`;
  ctx.fillText(text.subtitle, margin, story ? y + 10 : y);
  y += story ? 80 : 34;

  // the footer first: the panels fill the height it leaves
  ctx.fillStyle = CARD_COLOURS.muted;
  ctx.font = `400 ${story ? "34" : "23"}px ${font}`;
  const footer = wrap(measure, text.footer, room);
  const footerLine = story ? 44 : 30;
  const footerTop = height - (story ? 210 : 36) - (footer.length - 1) * footerLine;
  footer.forEach((line, at) => {
    ctx.fillText(line, margin, footerTop + at * footerLine);
  });

  const m = story
    ? { label: 42, value: 96, finding: 34, tick: 28, gutter: 170 }
    : { label: 28, value: 60, finding: 23, tick: 19, gutter: 112 };
  const gap = 56;
  const count = text.panels.length;
  const end = footerTop - (story ? 100 : 48);
  const across = story ? room : (room - gap * (count - 1)) / count;
  const down = story ? (end - y - gap * (count - 1)) / count : end - y;
  ctx.font = `400 ${String(m.finding)}px ${font}`;
  const lines = Math.max(...text.panels.map((panel) => wrap(measure, panel.finding, across).length));
  text.panels.forEach((panel, at) => {
    const x = margin + (story ? 0 : at * (across + gap));
    const top = y + (story ? at * (down + gap) : 0);
    drawPanel(ctx, text, panel, { x, y: top, width: across, bottom: top + down }, lines, m, font);
  });
}
