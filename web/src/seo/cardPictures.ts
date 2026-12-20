/**
 * The monthly cards as files (todo: „Nacrt: mjesečna kartica”): one per report month and language, next to its
 * report, drawn at build time. `cardPictures` is pure (paths → SVG); `renderCard` turns one into a PNG with
 * resvg and our own copy of IBM Plex Sans, so the picture is the same on every machine that builds it.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";

import { krskoHalfOfPeriod, krskoNote } from "../data/krsko";
import { createI18n } from "../i18n";
import { LANGS } from "../state/url";
import { periodRows } from "./energyPages";
import { reportMonths } from "./report";
import { CARD_PIXELS, cardSvg, hasFigures, type CardMeta } from "./shareCard";
import { PATHS, type SiteData } from "./site";
import { periodMonths, yearToDate, type YearToDate } from "./yearToDate";

/** IBM Plex Sans 1.3.6 (SIL OFL 1.1, `fonts/OFL.txt`); the build runs in `web/`, as the data it reads does. */
const FONT_DIR = path.resolve(process.cwd(), "src/seo/fonts");
export const CARD_FONTS = ["Regular", "Medium", "SemiBold"].map((weight) =>
  path.join(FONT_DIR, `IBMPlexSans-${weight}.ttf`),
);

/**
 * Croatia's half of Krško over the year so far, as the report words it, or null unless Slovenia reported every
 * month of it in full: a part of the year would read as the whole.
 */
function krskoYear(site: SiteData, ytd: YearToDate, lang: (typeof LANGS)[number]): string | null {
  if (!site.energy) return null;
  let half = 0;
  for (const month of periodMonths(ytd.month)) {
    const part = krskoHalfOfPeriod(site.energy, "month", month);
    if (part === null) return null;
    half += part;
  }
  const i18n = createI18n(lang);
  const load = ytd.load && ytd.load.now > 0 ? i18n.percent(half / ytd.load.now) : null;
  return krskoNote(i18n, "HR", i18n.energy(half), load);
}

/** Every report month's card in both languages: path without the leading slash → SVG. */
export function cardPictures(site: SiteData): Map<string, string> {
  const pictures = new Map<string, string>();
  const rows = site.energy ? periodRows(site.energy, "HR", "month") : null;
  if (!rows) return pictures;
  const byMonth = new Map(rows.map((row) => [row.period, row]));
  const host = (site.siteUrl ?? "").replace(/^https?:\/\//, "");
  const asOf = site.energyUpdatedAt ?? site.current.createdAt;
  for (const month of reportMonths(site)) {
    const ytd = yearToDate(byMonth, site.priceMonths, month);
    if (!hasFigures(ytd)) continue;
    for (const lang of LANGS) {
      const meta: CardMeta = {
        link: `${host}${PATHS[lang].report(month)}`,
        note: krskoYear(site, ytd, lang),
        asOf: createI18n(lang).date(asOf),
      };
      pictures.set(PATHS[lang].reportCard(month).slice(1), cardSvg(ytd, meta, lang));
    }
  }
  return pictures;
}

/** One card as a PNG at twice its size, drawn with our fonts only; throws if one of them is missing. */
export function renderCard(svg: string, fontFiles: readonly string[] = CARD_FONTS): Buffer {
  const missing = fontFiles.filter((file) => !existsSync(file));
  if (missing.length > 0) throw new Error(`The card's fonts are missing: ${missing.join(", ")}`);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: CARD_PIXELS.width },
    font: { fontFiles: [...fontFiles], loadSystemFonts: false, defaultFontFamily: "IBM Plex Sans" },
  });
  return resvg.render().asPng();
}
