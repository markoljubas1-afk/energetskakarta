/**
 * The monthly card for journalists, "Croatia's energy in figures" (todo: „Nacrt: mjesečna kartica”): six tiles
 * of the year so far against the same months a year earlier, drawn as an SVG string at 1200 × 630, the size of
 * a link's picture. Pure: the build turns the string into a PNG. The same figures as sentences (`cardText`)
 * stand under the download button and say in words what the picture shows.
 */
import { createI18n, type I18n } from "../i18n";
import type { Lang } from "../state/url";
import { escapeHtml } from "./markup";
import type { YearToDate, YtdValue } from "./yearToDate";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
/** the card is drawn at twice its size, sharp enough for print */
export const CARD_PIXELS = { width: CARD_WIDTH * 2, height: CARD_HEIGHT * 2 } as const;

export interface CardMeta {
  /** the report's address, written out ("gridatlas.eu/izvjestaji/2026-11/") */
  link: string;
  /** what a reader must know beside the figures (Croatia's half of Krško), or null */
  note: string | null;
  /** the day the data is from, written out */
  asOf: string;
}

export type CardTone = "good" | "bad" | "neutral";

export interface CardTile {
  label: string;
  /** the change ("+4,1 %"), or the figure itself when last year has none */
  headline: string;
  /** "11,24 → 11,70 TWh", or that there is nothing to compare with */
  detail: string;
  tone: CardTone;
  /** this year's figure ("11,70 TWh") */
  value: string;
  /** last year's figure was a real zero: compared, but without a percentage */
  fromZero: boolean;
  /** the change, or null when last year has no figure (or a zero) */
  change: string | null;
  /** what the figure leaves out (the price's missing hours) */
  note?: string;
}

/** The card's colours: dark, chosen by the owner on drawn cards (2026-12-20). */
const CARD_COLOURS = {
  background: "#121a23",
  panel: "#1c2632",
  ink: "#eef2f6",
  muted: "#9aa8b6",
  accent: "#7cc7e3",
  good: "#62c98f",
  bad: "#ef7a66",
} as const;

const MINUS = "−";

/** Whether `value` shows as zero at `decimals` decimals ("0,0"): such a change has no sign and no colour. */
const showsZero = (value: number, decimals: number): boolean =>
  Math.round(Math.abs(value) * 10 ** decimals) === 0;

/** "+4,1 %", "−7,9 %", "0,0 %": the sign is the change's, the text is its size shown to one decimal. */
const signed = (text: string, change: number): string =>
  showsZero(change, 1) ? text : change > 0 ? `+${text}` : `${MINUS}${text}`;

/** "11,24 → 11,70 TWh": the unit once, at the end, when both sides share it. */
function pair(before: string, now: string): string {
  // the last word is the unit; Intl writes "61,1 %" with a no-break space, which \s matches
  const split = (text: string) => text.search(/\s\S+$/);
  const [cut, nowCut] = [split(before), split(now)];
  if (cut < 0 || nowCut < 0 || before.slice(cut + 1) !== now.slice(nowCut + 1)) return `${before} → ${now}`;
  return `${before.slice(0, cut)} → ${now}`;
}

/** The change from last year's figure to this year's, as a share of last year's; null without one. */
function relative(i18n: I18n, value: YtdValue): string | null {
  if (value.before === null || value.before <= 0) return null;
  const change = (value.now - value.before) / value.before;
  // `signed` reads the change as shown, in percent
  return signed(i18n.percent(Math.abs(change), true), change * 100);
}

/** Whether the year so far has a figure to draw: a card without a tile is not published (review of #186). */
export const hasFigures = (ytd: YearToDate): boolean =>
  [ytd.generation, ytd.load, ytd.share, ytd.solar, ytd.hydro, ytd.price].some((value) => value !== null);

/** The tiles in the agreed order (owner, 2026-12-20); a figure this year cannot give is left out. */
export function cardTiles(ytd: YearToDate, lang: Lang): CardTile[] {
  const i18n = createI18n(lang);
  const { t } = i18n;
  const lastYear = String(Number(ytd.month.slice(0, 4)) - 1);
  const noComparison = t("cardNoComparison", { year: lastYear });
  // always TWh with two decimals, so "before → now" never mixes GWh and TWh
  const twh = (mwh: number) => `${i18n.fixed(mwh / 1e6, 2)} ${t("unitTwh")}`;
  const share = (part: number) => i18n.percent(part, true);
  const eur = (price: number) => `${i18n.number(price, 0)} ${t("unitEurMwh")}`;

  const tile = (
    label: string,
    value: YtdValue,
    format: (n: number) => string,
    change: string | null,
    tone: CardTone = "neutral",
    note?: string,
  ): CardTile => {
    const now = format(value.now);
    // a real zero last year is compared too, only without a percentage (a rise from nothing has none)
    const fromZero = change === null && value.before === 0;
    const before = change === null && !fromZero ? null : value.before;
    return {
      label,
      headline: change ?? now,
      detail: before === null ? noComparison : pair(format(before), now),
      tone: change === null ? "neutral" : tone,
      value: now,
      fromZero,
      change,
      ...(note === undefined ? {} : { note }),
    };
  };

  const tiles: CardTile[] = [];
  if (ytd.generation)
    tiles.push(tile(t("cardGeneration"), ytd.generation, twh, relative(i18n, ytd.generation)));
  if (ytd.load) tiles.push(tile(t("cardLoad"), ytd.load, twh, relative(i18n, ytd.load)));
  if (ytd.share) {
    // the share's change in percentage points; more renewables is the good direction
    const { now, before } = ytd.share;
    const points = before === null ? null : (now - before) * 100;
    const change =
      points === null ? null : signed(`${i18n.fixed(Math.abs(points), 1)} ${t("cardPoints")}`, points);
    // a change that shows as 0,0 is neither good nor bad
    const tone: CardTone = points === null || showsZero(points, 1) ? "neutral" : points > 0 ? "good" : "bad";
    tiles.push(tile(t("cardShare"), ytd.share, share, change, tone));
  }
  if (ytd.solar) tiles.push(tile(t("cardSolar"), ytd.solar, twh, relative(i18n, ytd.solar)));
  if (ytd.hydro) tiles.push(tile(t("cardHydro"), ytd.hydro, twh, relative(i18n, ytd.hydro)));
  if (ytd.price) {
    const { missingHours, missingHoursBefore } = ytd.price;
    // last year's missing hours are said too, so both means are read with what they leave out
    const gap =
      missingHoursBefore > 0
        ? t("cardPriceGaps", {
            now: i18n.number(missingHours),
            year: lastYear,
            before: i18n.number(missingHoursBefore),
          })
        : missingHours > 0
          ? i18n.plural("cardPriceGap", missingHours)
          : undefined;
    tiles.push(tile(t("cardPrice"), ytd.price, eur, relative(i18n, ytd.price), "neutral", gap));
  }
  return tiles;
}

/** The figures as sentences to copy, the same as on the picture. */
export function cardText(ytd: YearToDate, lang: Lang): string[] {
  const { t } = createI18n(lang);
  const year = String(Number(ytd.month.slice(0, 4)) - 1);
  return cardTiles(ytd, lang).map(({ label, value, change, fromZero, note }) => {
    if (change === null && !fromZero) {
      const alone = t("cardLineAlone", { label, value });
      return note === undefined ? alone : `${alone} (${note})`;
    }
    const line =
      change === null
        ? t("cardLineFromZero", { label, value, year })
        : t("cardLine", { label, value, change, year });
    // the note goes inside the closing bracket the sentence ends with
    return note === undefined ? line : `${line.slice(0, -1)}; ${note})`;
  });
}

/** Whether the card covers its whole year: December's card is the year's card (owner, 2026-12-20). */
export const isWholeYear = (ytd: YearToDate): boolean => ytd.month.endsWith("-12");

/** "Hrvatska energetika u brojkama", or "Hrvatska energetika u 2026." on December's card. */
export function cardHeading(ytd: YearToDate, lang: Lang): string {
  const { t } = createI18n(lang);
  return isWholeYear(ytd) ? t("cardTitleYear", { year: ytd.month.slice(0, 4) }) : t("cardTitle");
}

/** "siječanj–studeni 2026. prema istom razdoblju 2025.", January alone, or "2026. prema 2025." in December. */
export function cardPeriod(ytd: YearToDate, lang: Lang): string {
  const i18n = createI18n(lang);
  const year = Number(ytd.month.slice(0, 4));
  const last = Number(ytd.month.slice(5, 7));
  if (isWholeYear(ytd)) return i18n.t("cardPeriodYear", { year: String(year), before: String(year - 1) });
  const month = new Intl.DateTimeFormat(i18n.locale, { month: "long", timeZone: "UTC" });
  const name = (m: number) => month.format(new Date(Date.UTC(year, m - 1, 1)));
  const values = { from: name(1), to: name(last), year: String(year), before: String(year - 1) };
  return i18n.t(last === 1 ? "cardPeriodOne" : "cardPeriod", values);
}

/** Lines of at most `width` characters, broken at spaces. */
function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line !== "" && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else line = line === "" ? word : `${line} ${word}`;
  }
  if (line !== "") lines.push(line);
  return lines;
}

const FONT = "IBM Plex Sans";
const PAD = 48;
const TILE_WIDTH = 352;
const TILE_HEIGHT = 166;
const TILE_GAP = 24;
const TILES_TOP = 128;
const FOOTER_SIZE = 14;
/**
 * Characters a footer line holds: Plex's running text measured about 0.42 em a character on a drawn card
 * (2026-12-20); 0.5 keeps a margin.
 */
const FOOTER_WIDTH = Math.floor((CARD_WIDTH - 2 * PAD) / (FOOTER_SIZE * 0.5));

interface TextStyle {
  size: number;
  fill: string;
  weight?: number;
  anchor?: "start" | "end";
}

function text(x: number, y: number, body: string, style: TextStyle): string {
  const { size, fill, weight = 400, anchor = "start" } = style;
  return (
    `<text x="${String(x)}" y="${String(y)}" font-size="${String(size)}" font-weight="${String(weight)}" ` +
    `fill="${fill}" text-anchor="${anchor}">${escapeHtml(body)}</text>`
  );
}

/** The card as an SVG document, 1200 × 630. */
export function cardSvg(ytd: YearToDate, meta: CardMeta, lang: Lang): string {
  const { t } = createI18n(lang);
  const c = CARD_COLOURS;
  const toneFill: Record<CardTone, string> = { good: c.good, bad: c.bad, neutral: c.accent };
  const parts = [
    `<rect width="${String(CARD_WIDTH)}" height="${String(CARD_HEIGHT)}" fill="${c.background}"/>`,
    text(PAD, 66, cardHeading(ytd, lang), { size: 34, fill: c.ink, weight: 600 }),
    text(PAD, 100, cardPeriod(ytd, lang), { size: 19, fill: c.muted }),
  ];
  cardTiles(ytd, lang).forEach((tile, index) => {
    const x = PAD + (index % 3) * (TILE_WIDTH + TILE_GAP);
    const y = TILES_TOP + Math.floor(index / 3) * (TILE_HEIGHT + TILE_GAP);
    parts.push(
      `<rect x="${String(x)}" y="${String(y)}" width="${String(TILE_WIDTH)}" height="${String(TILE_HEIGHT)}" rx="14" fill="${c.panel}"/>`,
      text(x + 24, y + 38, tile.label, { size: 18, fill: c.muted, weight: 500 }),
      text(x + 24, y + 94, tile.headline, { size: 44, fill: toneFill[tile.tone], weight: 600 }),
      text(x + 24, y + 128, tile.detail, { size: 18, fill: c.ink }),
    );
    if (tile.note !== undefined)
      parts.push(text(x + 24, y + 152, tile.note, { size: FOOTER_SIZE, fill: c.muted }));
  });
  const footer = [t("cardSource"), ...(meta.note === null ? [] : [meta.note])].flatMap((line) =>
    wrap(line, FOOTER_WIDTH),
  );
  footer.forEach((line, index) => {
    parts.push(text(PAD, 506 + index * 18, line, { size: FOOTER_SIZE, fill: c.muted }));
  });
  parts.push(
    text(PAD, 606, `GridAtlas · ${meta.link}`, { size: 20, fill: c.ink, weight: 600 }),
    text(CARD_WIDTH - PAD, 606, t("cardAsOf", { date: meta.asOf }), {
      size: 15,
      fill: c.muted,
      anchor: "end",
    }),
  );
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(CARD_WIDTH)} ${String(CARD_HEIGHT)}" ` +
    `width="${String(CARD_WIDTH)}" height="${String(CARD_HEIGHT)}" font-family="${FONT}">${parts.join("")}</svg>`
  );
}
