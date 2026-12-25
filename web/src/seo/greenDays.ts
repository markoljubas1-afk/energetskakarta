/**
 * The year in colour (new look, part 7): a row per month, a stripe per day, the colour is the share of
 * renewables in the country's generation that day. Built from ENTSO-E's daily totals the energy page uses
 * (`energy/daily/<year>-….json`), counted as the yearly table on the same page counts them.
 *
 * Only a day the platform reported whole is drawn; a country with too few of them gets no picture, and neither
 * does one whose renewables are missing from the data (energyPages.ts, `droppedSources`).
 */
import type { YearFile } from "../data/energy";
import type { CountryCode } from "../domain";
import { createI18n } from "../i18n";
import type { Lang } from "../state/url";
import { CHART_COPY, tableBehind } from "./charts";
import { RENEWABLE } from "../data/greenShare";
import type { PeriodRow } from "./energyPages";
import { escapeHtml as e, table } from "./markup";
import { stripes } from "./stripes";

/** The pipeline writes 1.0 for a day with every hour (as the pictures for sharing: share/sourcesCard.ts). */
const WHOLE_DAY = 0.999;
/**
 * A day that made less than this share of what the days around it made (the median within a week) is a gap in
 * the data, not a quiet day: the platform's coverage counts any source, so Serbia's 3 August 2026 is "whole"
 * without its lignite and hydro (0.07) and would be its greenest day. Real standstills stay above it (Croatia
 * 0.48, Slovenia 0.48 in 2019-2026); only Montenegro's small system may lose a day of its own in a year.
 */
const GAP = 0.35;
const AROUND = 7;
/** A year with fewer whole days than this share of it is not drawn. */
const ENOUGH_DAYS = 0.9;
/** Upper edges of the colours but the last; an edge belongs to the band under it. */
const EDGES = [0.2, 0.4, 0.6, 0.8] as const;
const MONTH_WIDTH = 31;

export interface GreenDay {
  /** "2025-04-14" */
  date: string;
  /** 0–1 */
  share: number;
}

export interface GreenYear {
  year: string;
  /** every day of the year, null where the platform did not report all of it */
  days: { date: string; share: number | null }[];
  whole: number;
  /** days on which renewables made more than half */
  overHalf: number;
  most: GreenDay;
  least: GreenDay;
}

/** The first of the days with the largest share, and with the smallest. */
function extremes(days: readonly GreenDay[]): { most: GreenDay; least: GreenDay } | null {
  const first = days[0];
  if (!first) return null;
  return {
    most: days.reduce((best, day) => (day.share > best.share ? day : best), first),
    least: days.reduce((best, day) => (day.share < best.share ? day : best), first),
  };
}

/** Whether a day's generation is a fraction of its neighbours': some source is missing from the data. */
function isGap(totals: readonly (number | null)[], index: number): boolean {
  const total = totals[index] ?? null;
  const around = totals
    .slice(Math.max(0, index - AROUND), index + AROUND + 1)
    .filter((each): each is number => each !== null)
    .sort((a, b) => a - b);
  const median = around[Math.floor(around.length / 2)];
  return total !== null && median !== undefined && total < median * GAP;
}

const known = (days: GreenYear["days"]): GreenDay[] =>
  days.flatMap(({ date, share }) => (share === null ? [] : [{ date, share }]));

/** A country's year day by day; null when too few days were reported whole. */
export function greenYear(file: YearFile, country: CountryCode): GreenYear | null {
  const data = file.countries[country];
  if (!data) return null;
  const sum = (techs: readonly string[], index: number): number =>
    techs.reduce((total, tech) => total + (data.generation[tech]?.[index] ?? 0), 0);
  const totals = file.days.map((_, index) => {
    const total = sum(Object.keys(data.generation), index);
    return (data.coverage.generation[index] ?? 0) >= WHOLE_DAY && total > 0 ? total : null;
  });
  const days = file.days.map((date, index) => {
    const total = totals[index] ?? null;
    return { date, share: total === null || isGap(totals, index) ? null : sum(RENEWABLE, index) / total };
  });
  const whole = known(days);
  const found = extremes(whole);
  if (!found || whole.length < days.length * ENOUGH_DAYS) return null;
  return {
    year: String(file.year),
    days,
    whole: whole.length,
    overHalf: whole.filter((day) => day.share > 0.5).length,
    ...found,
  };
}

const band = (share: number): number => {
  const index = EDGES.findIndex((edge) => share <= edge);
  return index < 0 ? EDGES.length : index;
};

interface GreenCopy {
  /** `where` is "u Hrvatskoj" */
  finding: (year: string, where: string, days: string, of: string) => string;
  none: (year: string, where: string) => string;
  /** `date` comes with "first on" when more days show the same share */
  range: (most: string, mostDay: string, least: string, leastDay: string) => string;
  firstOf: (date: string) => string;
  note: string;
  missing: string;
  columns: [string, string, string, string];
}

const COPY: Record<Lang, GreenCopy> = {
  hr: {
    finding: (year, where, days, of) =>
      `Obnovljivi izvori dali su ${year}. više od pola struje proizvedene ${where} u ${days} od ${of} dana`,
    none: (year, where) =>
      `Obnovljivi izvori ${year}. ni jednog dana nisu dali više od pola struje proizvedene ${where}`,
    range: (most, mostDay, least, leastDay) =>
      `Najveći dnevni udio bio je ${most} (${mostDay}), a najmanji ${least} (${leastDay}).`,
    firstOf: (date) => `prvi put ${date}`,
    note: "Red je mjesec, crtica je dan, a boja udio obnovljivih izvora u proizvodnji tog dana. Desno je udio za cijeli mjesec. To je udio u proizvodnji zemlje, a ne u potrošnji: uvoz se ne računa. Prazan je dan bez potpunih podataka i dan s manje od 35 % proizvodnje okolnih dana, jer mu očito nedostaje neki izvor.",
    missing: "nema podatka",
    columns: ["Mjesec", "Udio obnovljivih", "Dan s najvećim udjelom", "Dan s najmanjim udjelom"],
  },
  en: {
    finding: (year, where, days, of) =>
      `Renewables made more than half of the electricity generated ${where} on ${days} of ${of} days in ${year}`,
    none: (year, where) =>
      `On no day in ${year} did renewables make more than half of the electricity generated ${where}`,
    range: (most, mostDay, least, leastDay) =>
      `The largest daily share was ${most} (${mostDay}), the smallest ${least} (${leastDay}).`,
    firstOf: (date) => `first on ${date}`,
    note: "A row is a month, a stripe is a day, and the colour is the share of renewables in that day's generation. On the right is the share of the whole month. It is a share of the country's generation, not of its consumption: imports are not counted. A day stays empty without complete data, or when it has less than 35% of the generation of the days around it, as some source is then plainly missing.",
    missing: "no data",
    columns: ["Month", "Renewable share", "Day with the largest share", "Day with the smallest share"],
  },
};

/** The picture with its finding, and the table behind it; `months` are the country's monthly rows. */
export function greenYearFigure(
  year: GreenYear,
  lang: Lang,
  where: string,
  months: readonly PeriodRow[],
): string {
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const percent = (share: number): string => i18n.percent(share);
  const dated = (day: GreenDay): string => i18n.date(`${day.date}T12:00:00Z`);
  const said = ({ date, share }: GreenDay): string => {
    const same = known(year.days).filter((day) => percent(day.share) === percent(share)).length;
    return same > 1 ? copy.firstOf(dated({ date, share })) : dated({ date, share });
  };
  // the first day that shows the largest (smallest) share as it is written, so "first on" is true
  const shownAs = (day: GreenDay): GreenDay =>
    known(year.days).find((each) => percent(each.share) === percent(day.share)) ?? day;
  const finding =
    year.overHalf > 0
      ? copy.finding(year.year, where, i18n.number(year.overHalf), i18n.number(year.whole))
      : copy.none(year.year, where);
  const range = copy.range(
    percent(year.most.share),
    said(shownAs(year.most)),
    percent(year.least.share),
    said(shownAs(year.least)),
  );
  const short = new Intl.DateTimeFormat(i18n.locale, { month: "short", timeZone: "UTC" });
  const long = new Intl.DateTimeFormat(i18n.locale, { month: "long", timeZone: "UTC" });
  const byMonth = Array.from({ length: 12 }, (_, index) => {
    const key = `${year.year}-${String(index + 1).padStart(2, "0")}`;
    const row = months.find((each) => each.period === key);
    return {
      start: Date.UTC(Number(year.year), index, 1),
      days: year.days.filter((day) => day.date.startsWith(key)),
      share: row?.complete && row.share !== null ? percent(row.share) : "–",
    };
  });
  const rows = byMonth.map(({ start, days, share }) => {
    const paths = stripes(
      days.map((day) => day.share),
      band,
      EDGES.length + 1,
    ).map((d, index) => (d === "" ? "" : `<path class="g${String(index)}" d="${d}"/>`));
    return `<div><span>${e(short.format(start))}</span><svg viewBox="0 0 ${String(MONTH_WIDTH)} 10" preserveAspectRatio="none" shape-rendering="crispEdges" focusable="false">${paths.join("")}</svg><b>${e(share)}</b></div>`;
  });
  const key = [0, ...EDGES].map((from, index) => {
    const to = EDGES[index] ?? 1;
    return `<span><i class="g${String(index)}"></i>${e(`${i18n.number(from * 100)}–${percent(to)}`)}</span>`;
  });
  const tableRows = byMonth.map(({ start, days, share }) => {
    const found = extremes(known(days));
    const cell = (day: GreenDay | undefined): string => (day ? `${dated(day)}: ${percent(day.share)}` : "–");
    return [long.format(start), share, cell(found?.most), cell(found?.least)];
  });
  return `<section class="green"><h2>${e(finding)}</h2><p>${e(range)}</p><div class="days year" aria-hidden="true"><div class="mon"><span></span><span>1.</span><span>11.</span><span>21.</span><span></span></div>${rows.join("")}<div class="key">${key.join("")}<span><i class="none"></i>${e(copy.missing)}</span></div></div><p class="from">${e(copy.note)}</p>${tableBehind(CHART_COPY[lang].table, table([...copy.columns], tableRows))}</section>`;
}
