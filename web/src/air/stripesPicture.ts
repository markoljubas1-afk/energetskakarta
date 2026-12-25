/**
 * The winter in colour as a picture for the share menu, which frames it with the title, the source and the link
 * (share/chartImage.ts): the same stripes the page shows as SVG, drawn on a canvas.
 */
import type { AirPatterns } from "../data/airPatterns";
import type { I18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import type { PictureTheme } from "../share/chartImage";
import { isPartialWinter } from "./facts";
import {
  bandLabels,
  dayBand,
  DAY_MEASURE_NAMES,
  DAY_UNITS,
  WINTER_MONTH_STARTS,
  WINTER_WIDTH,
  type DayMeasure,
} from "./winterDays";

/** in CSS pixels; the painter multiplies by its scale */
const SIZE = { width: 760, season: 64, counts: 70, head: 24, row: 26, gap: 2, legend: 32 } as const;

export function paintStripes(
  patterns: AirPatterns,
  measure: DayMeasure,
  i18n: I18n,
  theme: Theme,
  look: PictureTheme,
  scale: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("2D canvas is not available");
  const winters = patterns.winterDays ?? [];
  const colours: readonly string[] = PALETTES[theme].air.days[measure];
  const height = SIZE.head + winters.length * (SIZE.row + SIZE.gap) + SIZE.legend;
  canvas.width = Math.round(SIZE.width * scale);
  canvas.height = Math.round(height * scale);
  draw.scale(scale, scale);
  draw.fillStyle = look.background;
  draw.fillRect(0, 0, SIZE.width, height);
  draw.textBaseline = "middle";
  const day = (SIZE.width - SIZE.season - SIZE.counts) / WINTER_WIDTH;

  const month = new Intl.DateTimeFormat(i18n.locale, { month: "long", timeZone: "UTC" });
  draw.fillStyle = look.muted;
  draw.font = `12px ${look.font}`;
  for (const { month: number, at } of WINTER_MONTH_STARTS) {
    draw.fillText(month.format(Date.UTC(2001, number - 1, 1)), SIZE.season + at * day, SIZE.head / 2);
  }
  draw.textAlign = "right";
  // the counts are of particles, so they stand beside particles only, as on the page
  const counts = measure === "pm25";
  if (counts) {
    draw.fillText(
      i18n.t("airWinterOver", { limit: i18n.number(patterns.basis.dailyLimit) }),
      SIZE.width,
      SIZE.head / 2,
    );
  }

  for (const [index, winter] of winters.entries()) {
    const y = SIZE.head + index * (SIZE.row + SIZE.gap);
    draw.fillStyle = look.muted;
    draw.font = `12px ${look.font}`;
    draw.textAlign = "left";
    const counted = patterns.winters.find((each) => each.season === winter.season);
    const partial = counted !== undefined && isPartialWinter(counted, patterns.basis);
    draw.fillText(partial ? `${winter.season}*` : winter.season, 0, y + SIZE.row / 2);
    for (const [at, value] of winter[measure].entries()) {
      if (value === null) continue;
      draw.fillStyle = colours[dayBand(measure, value)] ?? look.ink;
      // a hair wider than a day, so no line of the background shows between two days
      draw.fillRect(SIZE.season + at * day, y, day + 0.4, SIZE.row);
    }
    if (counts && counted) {
      draw.fillStyle = look.ink;
      draw.font = `600 14px ${look.font}`;
      draw.textAlign = "right";
      draw.fillText(i18n.number(counted.daysOver), SIZE.width, y + SIZE.row / 2);
    }
  }

  let x = 0;
  const y = height - SIZE.legend / 2 + 2;
  draw.textAlign = "left";
  draw.font = `12px ${look.font}`;
  for (const [index, label] of bandLabels(measure, i18n).entries()) {
    draw.fillStyle = colours[index] ?? look.ink;
    draw.fillRect(x, y - 6, 14, 12);
    draw.fillStyle = look.ink;
    draw.fillText(label, x + 19, y);
    x += 19 + draw.measureText(label).width + 16;
  }
  draw.fillStyle = look.muted;
  draw.fillText(`${i18n.t(DAY_MEASURE_NAMES[measure])}, ${DAY_UNITS[measure]}`, x, y);
  return canvas;
}
