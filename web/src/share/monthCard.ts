/**
 * The monthly card "Croatia's energy in figures" for the pictures dialog (plan „Dijeljenje za novinare”, step
 * 1). The picture itself is the file the build writes next to each monthly report (seo/cardPictures.ts): the
 * dialog shows that file, so the dialog and the report cannot disagree, and its letters are the published ones
 * (an SVG drawn in the browser would not see the page's fonts). The words under it are worked out here from
 * the same rows, with the report's own functions.
 */
import type { PriceMonths } from "../data/priceMonths";
import type { PeriodRow } from "../seo/energyPages";
import { REPORTS_FROM } from "../seo/report";
import { REPORT_COPY } from "../seo/reportCopy";
import { cardHeading, cardPeriod, cardText, hasFigures, isWholeYear } from "../seo/shareCard";
import { PATHS } from "../seo/site";
import { yearToDate } from "../seo/yearToDate";
import type { Lang } from "../state/url";

export interface MonthCard {
  /** "2026-11" */
  month: string;
  /** "Hrvatska energetika u brojkama", or the year's heading in December */
  heading: string;
  /** "siječanj–studeni 2026. prema istom razdoblju 2025." */
  period: string;
  /** the card's figures as sentences, the ones the report writes under it */
  lines: string[];
  /** the picture's address on this site */
  image: string;
  /** the name the picture is saved under */
  fileName: string;
  /** the monthly report the card belongs to */
  report: string;
}

/** A month that has a report: complete, and something was generated (the reports' own rule). */
const reported = (row: PeriodRow): boolean => row.complete && row.total !== null && row.total > 0;

/** The months that have a card, newest first: those with a report whose year so far has figures. */
export function cardMonths(
  rows: ReadonlyMap<string, PeriodRow>,
  prices: PriceMonths | null | undefined,
): string[] {
  return [...rows.values()]
    .filter((row) => reported(row) && row.period >= REPORTS_FROM)
    .map((row) => row.period)
    .filter((month) => hasFigures(yearToDate(rows, prices, month)))
    .sort()
    .reverse();
}

export function monthCard(
  rows: ReadonlyMap<string, PeriodRow>,
  prices: PriceMonths | null | undefined,
  month: string,
  lang: Lang,
): MonthCard | null {
  if (!cardMonths(rows, prices).includes(month)) return null;
  const ytd = yearToDate(rows, prices, month);
  const copy = REPORT_COPY[lang].card;
  return {
    month,
    heading: cardHeading(ytd, lang),
    period: cardPeriod(ytd, lang),
    lines: cardText(ytd, lang),
    image: PATHS[lang].reportCard(month),
    fileName: isWholeYear(ytd) ? copy.yearFile(month.slice(0, 4)) : copy.file(month),
    report: PATHS[lang].report(month),
  };
}
