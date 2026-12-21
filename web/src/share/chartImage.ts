/**
 * A chart as a picture to pass on (Faza 23-2): the chart on the theme's background, with its title and what
 * it shows above, and the source, the date of the data, the site and the link below. Everything a reader needs
 * to trust and find the chart is in the pixels, so it survives being forwarded or posted.
 */
import { wrapText } from "../map/snapshot";

export interface ChartPictureText {
  title: string;
  /** what is shown: "Hrvatska · mjesečno" */
  subtitle: string;
  /** "Izvor: ENTSO-E Transparency Platform · stanje 14. 11. 2026. · GridAtlas" */
  credits: string;
  /** the permalink, written out */
  link: string;
  /** what a reader must know beside the figures (Croatia's half of Krško), above the credits */
  note?: string | null;
  /** what the chart found, as a sentence above it (a comparison's finding); none when absent */
  finding?: string | null;
  /** the finding's key figures as a row of tiles under it */
  tiles?: readonly PictureTile[];
}

export type PictureTone = "good" | "bad" | "neutral";

export interface PictureTile {
  label: string;
  /** "+16,9 %" */
  headline: string;
  /** "1,17 → 1,36 TWh"; empty when the figure stands alone */
  detail: string;
  tone: PictureTone;
}

/** A change's colour by its direction: the monthly card's green and red on a dark picture, darker on a light one. */
const TONE_COLOURS = {
  dark: { good: "#62c98f", bad: "#ef7a66" },
  light: { good: "#1d7a46", bad: "#b3402e" },
} as const;

export const toneColour = (tone: PictureTone, dark: boolean, ink: string): string =>
  tone === "neutral" ? ink : TONE_COLOURS[dark ? "dark" : "light"][tone];

/**
 * Whether a background is dark, from "#rrggbb" or "rgb(r, g, b)" (what a computed style gives). Anything else
 * counts as light: dark text is then the side that stays readable.
 */
export function isDarkColour(colour: string): boolean {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour.trim());
  const rgb = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(colour.trim());
  const parts = hex
    ? hex.slice(1).map((part) => Number.parseInt(part, 16))
    : rgb
      ? rgb.slice(1).map(Number)
      : null;
  if (!parts) return false;
  const [r = 255, g = 255, b = 255] = parts;
  // perceived brightness, 0–255
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

/** the tiles' row: its height and the gap under it, in CSS pixels */
const TILE_HEIGHT = 58;
const TILE_GAP = 10;
/** the finding's letters, in CSS pixels */
const FINDING_SIZE = 12.5;

export interface PictureTheme {
  background: string;
  ink: string;
  muted: string;
  font: string;
}

/** Heights of the parts, in device pixels; pure, so the layout can be checked without a canvas. */
export function pictureLayout(
  scale: number,
  creditLines: number,
  noteLines = 0,
  findingLines = 0,
  tiles = false,
): { pad: number; header: number; footer: number } {
  const pad = 16 * scale;
  const finding = findingLines > 0 ? findingLines * FINDING_SIZE * scale * 1.4 + 8 * scale : 0;
  const tileRow = tiles ? (TILE_HEIGHT + TILE_GAP) * scale : 0;
  const header = pad + 16 * scale * 1.3 + 4 * scale + 12 * scale * 1.3 + 10 * scale + finding + tileRow;
  const note = noteLines > 0 ? 6 * scale + noteLines * 10.5 * scale * 1.4 : 0;
  const footer = 12 * scale + note + (creditLines + 1) * 10.5 * scale * 1.4 + pad;
  return { pad, header, footer };
}

/** `scale` is the device pixel ratio the chart was drawn at, so text comes out at its size on screen. */
export function composeChartPicture(
  chart: HTMLCanvasElement,
  text: ChartPictureText,
  theme: PictureTheme,
  scale: number,
): HTMLCanvasElement {
  const output = document.createElement("canvas");
  const draw = output.getContext("2d");
  if (!draw) throw new Error("2D canvas is not available");
  const credit = 10.5 * scale;
  const width = chart.width + 2 * 16 * scale;
  draw.font = `${String(credit)}px ${theme.font}`;
  const measure = (s: string): number => draw.measureText(s).width;
  const lines = wrapText(text.credits, width - 2 * 16 * scale, measure);
  const noteLines = text.note ? wrapText(text.note, width - 2 * 16 * scale, measure) : [];
  const said = FINDING_SIZE * scale;
  draw.font = `${String(said)}px ${theme.font}`;
  const findingLines = text.finding ? wrapText(text.finding, width - 2 * 16 * scale, measure) : [];
  const tiles = text.tiles ?? [];
  const { pad, header, footer } = pictureLayout(
    scale,
    lines.length,
    noteLines.length,
    findingLines.length,
    tiles.length > 0,
  );

  output.width = width;
  output.height = Math.ceil(header + chart.height + footer);
  // resizing resets the context: set everything again
  draw.fillStyle = theme.background;
  draw.fillRect(0, 0, output.width, output.height);
  draw.textBaseline = "top";
  draw.fillStyle = theme.ink;
  draw.font = `600 ${String(16 * scale)}px ${theme.font}`;
  draw.fillText(text.title, pad, pad);
  draw.fillStyle = theme.muted;
  draw.font = `${String(12 * scale)}px ${theme.font}`;
  draw.fillText(text.subtitle, pad, pad + 16 * scale * 1.3 + 4 * scale);
  // the finding and its tiles, between the subtitle and the chart
  let top = pad + 16 * scale * 1.3 + 4 * scale + 12 * scale * 1.3 + 10 * scale;
  if (findingLines.length > 0) {
    draw.fillStyle = theme.ink;
    draw.font = `${String(said)}px ${theme.font}`;
    for (const line of findingLines) {
      draw.fillText(line, pad, top);
      top += said * 1.4;
    }
    top += 8 * scale;
  }
  if (tiles.length > 0) {
    const dark = isDarkColour(theme.background);
    const gap = 8 * scale;
    const tileWidth = (width - 2 * pad - gap * (tiles.length - 1)) / tiles.length;
    tiles.forEach((tile, index) => {
      const left = pad + index * (tileWidth + gap);
      // a panel a shade off the background, whichever theme the picture is in
      draw.globalAlpha = 0.07;
      draw.fillStyle = theme.ink;
      draw.fillRect(left, top, tileWidth, TILE_HEIGHT * scale);
      draw.globalAlpha = 1;
      draw.fillStyle = theme.muted;
      draw.font = `${String(10.5 * scale)}px ${theme.font}`;
      draw.fillText(tile.label, left + 10 * scale, top + 7 * scale);
      draw.fillStyle = toneColour(tile.tone, dark, theme.ink);
      draw.font = `600 ${String(18 * scale)}px ${theme.font}`;
      draw.fillText(tile.headline, left + 10 * scale, top + 21 * scale);
      if (tile.detail !== "") {
        draw.fillStyle = theme.muted;
        draw.font = `${String(10.5 * scale)}px ${theme.font}`;
        draw.fillText(tile.detail, left + 10 * scale, top + 42 * scale);
      }
    });
  }
  draw.drawImage(chart, pad, header);

  let y = header + chart.height + 12 * scale;
  draw.font = `${String(credit)}px ${theme.font}`;
  if (noteLines.length > 0) {
    // in ink, not muted: it changes how the figures are read
    draw.fillStyle = theme.ink;
    for (const line of noteLines) {
      draw.fillText(line, pad, y);
      y += credit * 1.4;
    }
    y += 6 * scale;
    draw.fillStyle = theme.muted;
  }
  for (const line of lines) {
    draw.fillText(line, pad, y);
    y += credit * 1.4;
  }
  draw.fillStyle = theme.ink;
  draw.fillText(text.link, pad, y);
  return output;
}
