/**
 * Monthly reports (Faza 29): one page with a permanent address for every complete month of the last two
 * years, about Croatia and the region, plus a list of them all. Everything comes from the ENTSO-E monthly
 * totals the site already publishes (and HEP ODS's release, when one came out that month); there are no
 * projections, only totals, shares and comparisons. A month counts once ENTSO-E has reported it in full
 * (`COMPLETE_COVERAGE`), so a report never shows half a month. No energy data for Croatia, no reports.
 */
import { intensity } from "../data/co2";
import { krskoHalfOfPeriod, krskoNote } from "../data/krsko";
import { priceMonth } from "../data/priceMonths";
import { monthEnd } from "../data/storageMonths";
import { latestShare, RES_TARGET_2030 } from "../data/eurostat";
import { trend } from "../data/hep";
import { SCOPE_COUNTRIES, TECHNOLOGIES, type CountryCode } from "../domain";
import { createI18n } from "../i18n";
import { sourceChange } from "../reports/compare";
import { duelOf } from "../reports/duel";
import { LANGS, PREVIOUS_YEAR, type Lang } from "../state/url";
import { CARD_PIXELS, cardHeading, cardPeriod, cardText, hasFigures } from "./shareCard";
import { yearToDate } from "./yearToDate";
import { SOURCE_TERMS } from "./license";
import {
  extremesKey,
  keyFigures,
  mixBar,
  rankBars,
  shareColumns,
  sourceBars,
  splitUnit,
  tableBehind,
  type Change,
  type Column,
  type KeyFigure,
} from "./charts";
import { duelMarkup } from "./duelMarkup";
import { COMPLETE_COVERAGE } from "../data/energy";
import { largestSource, periodRows, type PeriodRow } from "./energyPages";
import type { FeedEntry } from "./feed";
import { callout, escapeHtml as e, linkedTable, list, stationsOf } from "./markup";
import { countOf, inMonth, midMonth, monthName, REPORT_COPY, shortMonth } from "./reportCopy";
import { TRANSITION_COPY } from "./transitionCopy";
import { gasLinks } from "./gasPages";
import { ogImage } from "./ogImages";
import {
  homeCrumb,
  mapLink,
  other,
  PATHS,
  publisher,
  type Section,
  type SiteData,
  type StaticPage,
} from "./site";

/**
 * The first month with a report: the two years before the reports were launched (November 2026), so each could be
 * compared with the same month a year earlier. From then on every complete month is added and none is removed,
 * because each report promises a permanent address that can be cited (Faza 31: a sliding window of 24 months
 * deleted the oldest report every month).
 */
export const REPORTS_FROM = "2024-11";
/** How many of the latest reports go into the Atom feed. */
export const FEED_REPORTS = 3;
const ENTSOE_URL = "https://transparency.entsoe.eu/";

/**
 * The comparisons page (Faza 49, reports/CompareView.tsx), opened on a report's month: that month across
 * the years, and the countries in that month.
 */
export function compareLink(lang: Lang, month: string | null): string {
  if (month === null) return mapLink(lang, { p: "compare" });
  return mapLink(lang, { p: "compare", cm: String(Number(month.slice(5, 7))), cp: month });
}

/** A table row for `linkedTable` (at least one cell). */
type Row = [string, ...string[]];

interface Context {
  /** country → month ("2026-10") → its totals */
  byCountry: Map<CountryCode, Map<string, PeriodRow>>;
  /** the months with a report, oldest first */
  months: string[];
}

/** A month that can be reported: complete, and something was generated. */
const usable = (row: PeriodRow | undefined): row is PeriodRow =>
  row !== undefined && row.complete && row.total !== null && row.total > 0;

const contexts = new WeakMap<SiteData, Context | null>();

/** The months and their rows, worked out once per release (the pages, the links and the feed all ask). */
function context(site: SiteData): Context | null {
  const known = contexts.get(site);
  if (known !== undefined) return known;
  let found: Context | null = null;
  if (site.energy?.countries.HR) {
    const byCountry = new Map<CountryCode, Map<string, PeriodRow>>();
    for (const code of SCOPE_COUNTRIES) {
      const rows = periodRows(site.energy, code, "month");
      if (rows) byCountry.set(code, new Map(rows.map((row) => [row.period, row])));
    }
    const months = [...(byCountry.get("HR")?.values() ?? [])]
      .filter(usable)
      .map((row) => row.period)
      .filter((month) => month >= REPORTS_FROM);
    found = months.length > 0 ? { byCountry, months } : null;
  }
  contexts.set(site, found);
  return found;
}

/** The months with a report, oldest first (empty without data). */
export function reportMonths(site: SiteData): string[] {
  return context(site)?.months ?? [];
}

/** "2026-10" moved by `delta` months: shiftMonth("2026-01", -1) = "2025-12". */
export function shiftMonth(month: string, delta: number): string {
  const [year = 0, number = 1] = month.split("-").map(Number);
  const index = year * 12 + (number - 1) + delta;
  return `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** g CO₂/kWh of a month's generation (storage not counted), or null. */
export function rowIntensity(row: PeriodRow): number | null {
  return intensity(TECHNOLOGIES.map((tech) => [tech, row.byTech[tech] ?? 0] as const));
}

/** The latest HEP ODS release published in `month`, with how many substations had free capacity. */
function hepRelease(
  site: SiteData,
  month: string,
): { published: string; dataDate: string; free: number; total: number } | null {
  const history = site.capacityHistory;
  if (!history) return null;
  const counts = trend(history);
  for (let index = history.snapshots.length - 1; index >= 0; index--) {
    const snapshot = history.snapshots[index];
    const count = counts[index];
    if (!snapshot || !count) continue;
    const published = snapshot.publishedAt ?? snapshot.dataDate;
    if (published.slice(0, 7) !== month) continue;
    return {
      published,
      dataDate: snapshot.dataDate,
      free: count.stations - count.existing.none,
      total: count.stations,
    };
  }
  return null;
}

/** The report's opening sentence: the month's renewable share against the month before and a year before. */
/** `compared`: with the shares of the month before and the year before in brackets; the description goes without. */
function leadSentence(lang: Lang, ctx: Context, month: string, compared = true): string {
  const copy = REPORT_COPY[lang];
  const i18n = createI18n(lang);
  const hr = ctx.byCountry.get("HR");
  const row = hr?.get(month);
  if (!usable(row)) return "";
  const comparisons = [shiftMonth(month, -1), shiftMonth(month, -12)].flatMap((earlierMonth) => {
    const earlier = hr?.get(earlierMonth);
    return usable(earlier) && earlier.share !== null
      ? [copy.comparison(monthName(lang, earlierMonth), i18n.percent(earlier.share))]
      : [];
  });
  const co2 = rowIntensity(row);
  return copy.lead(
    inMonth(lang, month),
    i18n.percent(row.share ?? 0),
    compared ? comparisons : [],
    co2 === null ? null : i18n.number(Math.round(co2)),
  );
}

/** Croatia's row for a month, when that month is complete. */
const croatia = (ctx: Context, month: string): PeriodRow | null => {
  const row = ctx.byCountry.get("HR")?.get(month);
  return usable(row) ? row : null;
};

/** The relative change from `before` to `now` (0.147 = 14.7 %), or null without a base to compare with. */
const relative = (now: number | null, before: number | null): number | null =>
  now === null || before === null || before <= 0 ? null : (now - before) / before;

/**
 * The tiles under the lead (Faza 54-2): the renewable share, generation, carbon intensity and consumption,
 * each against the same month a year earlier when that month is complete. The changes come from the
 * unrounded figures, so a tile and the table below never disagree by more than their rounding.
 */
function reportFigures(lang: Lang, ctx: Context, month: string): string {
  const copy = REPORT_COPY[lang].figures;
  const i18n = createI18n(lang);
  const row = croatia(ctx, month);
  if (row?.total == null) return "";
  const yearAgoMonth = shiftMonth(month, -12);
  const before = croatia(ctx, yearAgoMonth);
  const against = copy.against(yearAgoMonth.slice(0, 4));
  const percentChange = (change: number | null, rise: Change["rise"]): Change | undefined =>
    change === null ? undefined : { value: change, text: i18n.percent(Math.abs(change)), against, rise };
  const figures: KeyFigure[] = [];
  if (row.share !== null) {
    const points = before?.share == null ? null : (row.share - before.share) * 100;
    figures.push({
      label: copy.share,
      value: i18n.number(row.share * 100, 1),
      unit: "%",
      ...(points === null
        ? {}
        : {
            change: {
              value: points,
              text: `${i18n.number(Math.abs(points), 1)} ${copy.points}`,
              against,
              rise: "good",
            },
          }),
    });
  }
  const [total, totalUnit] = splitUnit(i18n.energy(row.total));
  const generationChange = percentChange(relative(row.total, before?.total ?? null), "neutral");
  figures.push({
    label: copy.generation,
    value: total,
    unit: totalUnit,
    ...(generationChange ? { change: generationChange } : {}),
  });
  const co2 = rowIntensity(row);
  if (co2 !== null) {
    const co2Change = percentChange(relative(co2, before ? rowIntensity(before) : null), "bad");
    figures.push({
      label: copy.co2,
      value: i18n.number(Math.round(co2)),
      unit: "g/kWh",
      ...(co2Change ? { change: co2Change } : {}),
    });
  }
  if (row.load !== null && row.load > 0 && row.loadCoverage >= COMPLETE_COVERAGE) {
    const [load, loadUnit] = splitUnit(i18n.energy(row.load));
    figures.push({
      label: copy.load,
      value: load,
      unit: loadUnit,
      note: copy.covered(i18n.percent(row.total / row.load)),
    });
  }
  return keyFigures(figures, copy.label);
}

/**
 * The report's finding and the picture behind it: the month against the same month a year earlier, source by
 * source. Without both months reported in full there is nothing to set it against, and the report opens as before.
 */
function versusFigure(site: SiteData, lang: Lang, ctx: Context, month: string): string {
  const copy = REPORT_COPY[lang].versus;
  const i18n = createI18n(lang);
  const now = croatia(ctx, month)?.share ?? null;
  const before = croatia(ctx, shiftMonth(month, -12))?.share ?? null;
  const duel = site.energy ? duelOf(site.energy, "HR", PREVIOUS_YEAR) : null;
  if (now === null || before === null || !duel?.at(month)) return "";
  const [nowText, beforeText] = [i18n.percent(now, true), i18n.percent(before, true)];
  // shares that read the same are called the same, whatever the digits behind them say
  const side = nowText === beforeText ? "same" : now > before ? "more" : "less";
  return (
    `<section class="versus"><h2>${e(copy.finding[side](inMonth(lang, month), nowText, beforeText))}</h2>` +
    `${duelMarkup(duel, month, i18n, copy.caption)}<p class="from">${e(copy.note)}</p></section>`
  );
}

/** The renewable share of the 24 months up to the report's month, as columns; a month not complete is a gap. */
function trendSection(lang: Lang, ctx: Context, month: string): Section | null {
  const copy = REPORT_COPY[lang].figures;
  const i18n = createI18n(lang);
  const months = Array.from({ length: 24 }, (_, index) => shiftMonth(month, index - 23));
  const shares = months.map((each) => croatia(ctx, each)?.share ?? null);
  if (shares.filter((share) => share !== null).length < 2) return null;
  const columns = months.map((each, index) => ({
    // every third month from the report's own backwards, so the report's month is always named
    label: (23 - index) % 3 === 0 ? shortMonth(lang, each) : "",
    minor: (23 - index) % 6 !== 0,
    value: shares[index] ?? null,
    ...(index === 23 ? { mark: "now" as const } : index === 11 ? { mark: "then" as const } : {}),
  }));
  const rows: Row[] = months.flatMap((each, index) => {
    const share = shares[index];
    return share == null ? [] : [[e(monthName(lang, each)), i18n.percent(share)] as Row];
  });
  const [c0, c1] = copy.trendColumns;
  return {
    heading: copy.trendHeading,
    html:
      `<p>${e(copy.trendText(monthName(lang, month), monthName(lang, shiftMonth(month, -12))))}</p>` +
      shareColumns(columns, "", i18n) +
      tableBehind(copy.table, linkedTable([c0, c1], rows)),
  };
}

/**
 * The month in a few points, each one a figure from the tables below, and the line that invites sharing. The
 * renewable share is left out when the report opens with it (`shareTold`).
 */
function briefSection(
  site: SiteData,
  lang: Lang,
  ctx: Context,
  month: string,
  shareTold: boolean,
): Section | null {
  const copy = REPORT_COPY[lang].brief;
  const i18n = createI18n(lang);
  const hr = ctx.byCountry.get("HR");
  const row = hr?.get(month);
  if (!usable(row) || row.total === null) return null;
  const points: string[] = [];
  const main = largestSource(row);
  if (main) points.push(copy.main(i18n.technology(main), i18n.percent((row.byTech[main] ?? 0) / row.total)));
  if (row.share !== null && !shareTold) {
    const yearAgo = hr?.get(shiftMonth(month, -12));
    const before = usable(yearAgo) ? yearAgo.share : null;
    points.push(copy.renewable(i18n.percent(row.share), before === null ? null : i18n.percent(before)));
  }
  const co2 = rowIntensity(row);
  if (co2 !== null) points.push(copy.co2(i18n.number(Math.round(co2))));
  let top: { code: CountryCode; share: number } | null = null;
  for (const [code, rows] of ctx.byCountry) {
    const theirs = rows.get(month);
    if (usable(theirs) && theirs.share !== null && (top === null || theirs.share > top.share)) {
      top = { code, share: theirs.share };
    }
  }
  if (top) points.push(copy.top(i18n.country(top.code), i18n.percent(top.share)));
  // only a month whose every hour has a price says how many of them were free
  const prices = priceMonth(site.priceMonths, "HR", month);
  if (prices) {
    const lowest = i18n.number(prices.min, 2);
    points.push(
      prices.freeHours > 0
        ? copy.free(countOf(lang, "day", prices.freeDays), countOf(lang, "hour", prices.freeHours), lowest)
        : copy.neverFree(lowest),
    );
  }
  // the storage at the month's end, and at the same month's end a year earlier when that is known
  const stored = monthEnd(site.storageMonths, "HR", month);
  if (stored && site.storageMonths) {
    const before = monthEnd(site.storageMonths, "HR", shiftMonth(month, -12));
    const percent = (full: number): string => i18n.percent(full / 100);
    points.push(
      copy.storage(
        percent(stored.full),
        i18n.date(stored.day),
        before ? percent(before.full) : null,
        site.storageMonths.attribution,
      ),
    );
  }
  return {
    heading: copy.heading,
    html: `${list(points.map((point) => e(point)))}<p>${e(copy.share)}</p><p><a href="${e(mapLink(lang, { pic: month }))}">${e(copy.picture)}</a></p>`,
  };
}

function sourcesSection(lang: Lang, ctx: Context, month: string): Section {
  const copy = REPORT_COPY[lang];
  const i18n = createI18n(lang);
  const hr = ctx.byCountry.get("HR");
  const months = [month, shiftMonth(month, -1), shiftMonth(month, -12)];
  const [row, previous, yearAgo] = months.map((m) => {
    const found = hr?.get(m);
    return usable(found) ? found : null;
  });
  const columns = [row, previous, yearAgo];
  const techs = TECHNOLOGIES.filter((tech) => columns.some((r) => (r?.byTech[tech] ?? 0) > 0)).sort(
    (a, b) => (row?.byTech[b] ?? 0) - (row?.byTech[a] ?? 0),
  );
  const energy = (r: PeriodRow | null | undefined, value: number | null | undefined): string =>
    r && value != null ? i18n.energy(value) : "";
  const total = row?.total ?? 0;
  const rows: Row[] = techs.map((tech) => [
    e(i18n.technology(tech)),
    energy(row, row?.byTech[tech]),
    row?.byTech[tech] !== undefined && total > 0 ? i18n.percent((row.byTech[tech] ?? 0) / total) : "",
    energy(previous, previous?.byTech[tech]),
    energy(yearAgo, yearAgo?.byTech[tech]),
  ]);
  const summary = (label: string, cell: (r: PeriodRow) => string): Row => [
    e(label),
    row ? cell(row) : "",
    "",
    previous ? cell(previous) : "",
    yearAgo ? cell(yearAgo) : "",
  ];
  const co2 = (r: PeriodRow): string => {
    const value = rowIntensity(r);
    return value === null ? "" : i18n.number(Math.round(value));
  };
  const load = (r: PeriodRow): string =>
    r.load !== null && r.loadCoverage >= COMPLETE_COVERAGE ? i18n.energy(r.load) : "";
  rows.push(
    summary(copy.sources.total, (r) => i18n.energy(r.total ?? 0)),
    summary(copy.sources.renewable, (r) => i18n.energy(r.renewable ?? 0)),
    summary(copy.sources.share, (r) => (r.share === null ? "" : i18n.percent(r.share))),
    summary(copy.sources.co2, co2),
  );
  if (columns.some((r) => r != null && load(r) !== "")) rows.push(summary(copy.sources.load, load));
  const [c0, c1, c2, c3, c4] = copy.sources.columns(
    monthName(lang, month),
    monthName(lang, shiftMonth(month, -1)),
    monthName(lang, shiftMonth(month, -12)),
  );
  // the chart: this month's mix, then each source against the same month a year earlier (Faza 54-2)
  const shown = techs.filter((tech) => (row?.byTech[tech] ?? 0) > 0 || (yearAgo?.byTech[tech] ?? 0) > 0);
  const bars = shown.map((tech) => {
    const value = row?.byTech[tech] ?? 0;
    const before = yearAgo ? (yearAgo.byTech[tech] ?? 0) : null;
    const change = before === null || !yearAgo ? null : sourceChange(before, value, yearAgo.total ?? 0);
    const size = Math.abs(change?.value ?? 0);
    return {
      tech,
      name: i18n.technology(tech),
      amount: value > 0 ? i18n.energy(value) : "",
      share: total > 0 && value > 0 ? i18n.percent(value / total) : "",
      value,
      before,
      unit: change?.unit,
      change:
        change === null
          ? ""
          : `${change.value > 0 ? "▲" : change.value < 0 ? "▼" : "="} ${change.unit === "share" ? i18n.percent(size) : i18n.energy(size)}`,
    };
  });
  const smallBase = bars.some((bar) => bar.unit === "energy")
    ? `<p>${e(i18n.t("compareSmallBase"))}</p>`
    : "";
  const chart =
    row && total > 0
      ? mixBar(shown.map((tech) => ({ tech, value: row.byTech[tech] ?? 0 }))) +
        sourceBars(bars, {
          now: monthName(lang, month),
          before: yearAgo ? monthName(lang, shiftMonth(month, -12)) : "",
        })
      : "";
  const table = linkedTable([c0, c1, c2, c3, c4], rows);
  return {
    heading: copy.sources.heading,
    html:
      (chart ? chart + smallBase + tableBehind(copy.figures.table, table) : table) +
      `<p>${e(copy.sources.note)}</p>`,
  };
}

function regionSection(lang: Lang, ctx: Context, month: string): Section {
  const copy = REPORT_COPY[lang];
  const i18n = createI18n(lang);
  const present = SCOPE_COUNTRIES.flatMap((code) => {
    const row = ctx.byCountry.get(code)?.get(month);
    return usable(row) ? [{ code, row }] : [];
  }).sort((a, b) => (b.row.share ?? 0) - (a.row.share ?? 0));
  const missing = SCOPE_COUNTRIES.filter((code) => !present.some((p) => p.code === code));
  const rows = present.map(({ code, row }): Row => {
    const co2 = rowIntensity(row);
    const largest = largestSource(row);
    return [
      `<a href="${PATHS[lang].country(code.toLowerCase())}">${e(i18n.country(code))}</a>`,
      i18n.energy(row.total ?? 0),
      row.share === null ? "" : i18n.percent(row.share),
      co2 === null ? "" : i18n.number(Math.round(co2)),
      largest ? i18n.technology(largest) : "",
    ];
  });
  const [c0, c1, c2, c3, c4] = copy.region.columns;
  // the ranking as bars of the renewable share, Croatia marked; the table keeps the exact figures (Faza 54-2)
  const ranking = rankBars(
    present.map(({ code, row }) => {
      const co2 = rowIntensity(row);
      const largest = largestSource(row);
      return {
        name: `<a href="${PATHS[lang].country(code.toLowerCase())}">${e(i18n.country(code))}</a>`,
        value: row.share ?? 0,
        text: row.share === null ? "" : i18n.percent(row.share),
        detail: [
          co2 === null ? "" : `${i18n.number(Math.round(co2))} g/kWh`,
          largest ? i18n.technology(largest) : "",
        ]
          .filter(Boolean)
          .join(" · "),
        own: code === "HR",
      };
    }),
  );
  return {
    heading: copy.region.heading(monthName(lang, month)),
    html:
      ranking +
      tableBehind(copy.figures.table, linkedTable([c0, c1, c2, c3, c4], rows)) +
      `<p>${e(copy.region.note)}</p>` +
      (missing.length > 0
        ? `<p>${e(copy.region.missing(missing.map((code) => i18n.country(code)).join(", ")))}</p>`
        : ""),
  };
}

/**
 * The monthly card's section: the download and the card's figures written out (todo: „Nacrt: mjesečna kartica”).
 * December's card is the year's, and its section says so (todo: „Godišnja kartica”).
 */
function cardSection(lang: Lang, month: string, lines: readonly string[]): Section {
  const copy = REPORT_COPY[lang].card;
  const year = month.slice(0, 4);
  const whole = isDecember(month);
  return {
    heading: whole ? copy.yearHeading(year) : copy.heading,
    html:
      callout(whole ? copy.yearIntro(year, String(Number(year) - 1)) : copy.intro, {
        href: PATHS[lang].reportCard(month),
        label: copy.download,
        download: whole ? copy.yearFile(year) : copy.file(month),
      }) + list(lines.map((line) => e(line))),
  };
}

const isDecember = (month: string): boolean => month.endsWith("-12");

/**
 * The index opens with what its months say together: the highest and the lowest renewable share in the heading,
 * and every month as a column (the list below is the table behind it). Null for fewer than two months or when
 * they all read the same.
 */
function monthsSection(lang: Lang, ctx: Context): Section | null {
  const copy = REPORT_COPY[lang].months;
  const i18n = createI18n(lang);
  const first = ctx.months[0];
  const last = ctx.months.at(-1);
  if (first === undefined || last === undefined) return null;
  const months = [first];
  for (let month = first; month !== last;) {
    month = shiftMonth(month, 1);
    months.push(month);
  }
  const shares = months.map((month) => croatia(ctx, month)?.share ?? null);
  const known = shares.filter((share) => share !== null);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  if (known.length < 2 || i18n.percent(low) === i18n.percent(high)) return null;
  const [lowAt, highAt] = [shares.indexOf(low), shares.indexOf(high)];
  const [lowMonth = "", highMonth = ""] = [months[lowAt], months[highAt]];
  // about nine labels fit on a wide screen and half of them on a phone, however many months there are
  const step = Math.ceil(months.length / 9);
  // two marked months side by side have room for one label; the words under the chart name both
  const both = Math.abs(highAt - lowAt) * 3 >= step * 5;
  const columns = months.map((month, index): Column => {
    const back = months.length - 1 - index;
    const mark = index === highAt ? "high" : index === lowAt ? "low" : null;
    const crowded = [lowAt, highAt].some((at) => Math.abs(at - index) < 2 * step);
    return {
      label:
        mark === "high" || (mark === "low" && both) || (back % step === 0 && !crowded)
          ? shortMonth(lang, month)
          : "",
      minor: back % (2 * step) !== 0,
      value: shares[index] ?? null,
      ...(mark === null ? {} : { mark }),
    };
  });
  const [lowText, highText] = [i18n.percent(low), i18n.percent(high)];
  return {
    heading: copy.heading(highText, midMonth(lang, highMonth), lowText, midMonth(lang, lowMonth)),
    html:
      `<p>${e(copy.text)}</p>` +
      shareColumns(columns, "", i18n) +
      extremesKey(
        copy.highest(monthName(lang, highMonth), highText),
        copy.lowest(monthName(lang, lowMonth), lowText),
      ),
  };
}

/** The index's list of the years' cards, newest first: each December report that has a card. */
function yearsSection(site: SiteData, lang: Lang, ctx: Context): Section | null {
  const copy = REPORT_COPY[lang].card;
  const i18n = createI18n(lang);
  const hr = ctx.byCountry.get("HR") ?? new Map<string, PeriodRow>();
  const decembers = [...ctx.months]
    .reverse()
    .filter((month) => isDecember(month) && hasFigures(yearToDate(hr, site.priceMonths, month)));
  if (decembers.length === 0) return null;
  return {
    heading: copy.years.heading,
    html:
      `<p>${e(copy.years.lead)}</p>` +
      list(
        decembers.map((month) => {
          const { share, generation } = yearToDate(hr, site.priceMonths, month);
          const figures = copy.years.figures(
            share && i18n.percent(share.now),
            // the number keeps its unit on the line
            generation && i18n.energy(generation.now).replace(" ", "\u00a0"),
          );
          return `<a href="${PATHS[lang].report(month)}">${e(copy.yearHeading(month.slice(0, 4)))}</a>${figures ? `: ${e(figures)}` : ""}`;
        }),
        "facts",
      ),
  };
}

/** Croatia's half of Krško in the month, with its share of the month's load when that is known. */
function krskoParagraph(site: SiteData, lang: Lang, month: string, row: PeriodRow | undefined): string {
  if (!site.energy) return "";
  const half = krskoHalfOfPeriod(site.energy, "month", month);
  if (half === null) return "";
  const i18n = createI18n(lang);
  const load =
    row && row.load !== null && row.load > 0 && row.loadCoverage >= COMPLETE_COVERAGE ? row.load : null;
  const note = krskoNote(i18n, "HR", i18n.energy(half), load === null ? null : i18n.percent(half / load));
  return note === null ? "" : `<p>${e(note)}</p>`;
}

function reportPage(site: SiteData, lang: Lang, ctx: Context, month: string): StaticPage {
  const copy = REPORT_COPY[lang];
  const i18n = createI18n(lang);
  const name = monthName(lang, month);
  const row = ctx.byCountry.get("HR")?.get(month);
  const load =
    row && row.load !== null && row.loadCoverage >= COMPLETE_COVERAGE ? i18n.energy(row.load) : null;
  // the finding says the share against a year earlier: then neither the lead nor the brief says it again
  const versus = versusFigure(site, lang, ctx, month);
  const brief = briefSection(site, lang, ctx, month, versus !== "");
  const trendOf = trendSection(lang, ctx, month);
  const ytd = yearToDate(ctx.byCountry.get("HR") ?? new Map(), site.priceMonths, month);
  const lines = cardText(ytd, lang);
  // the same test as the picture writer's (cardPictures.ts), so the page never points at a missing card
  const card = hasFigures(ytd);
  const cardOf = card ? [cardSection(lang, month, lines)] : [];
  // December's card is the year's: the year leads its report, the brief follows
  const sections: Section[] = [
    ...(isDecember(month) ? cardOf : []),
    ...(brief ? [brief] : []),
    ...(isDecember(month) ? [] : cardOf),
    sourcesSection(lang, ctx, month),
    ...(trendOf ? [trendOf] : []),
    regionSection(lang, ctx, month),
  ];
  const figures = versus + reportFigures(lang, ctx, month);

  const hep = hepRelease(site, month);
  if (hep) {
    sections.push({
      heading: copy.hep.heading,
      html:
        `<p>${e(copy.hep.sentence(i18n.date(hep.published), i18n.date(hep.dataDate), i18n.number(hep.free), stationsOf(lang, hep.total)))}</p>` +
        (site.capacity ? list([`<a href="${PATHS[lang].capacity}">${e(copy.hep.link)}</a>`]) : ""),
    });
  }
  sections.push({ heading: copy.method.heading, html: list(copy.method.items.map((item) => e(item))) });

  const at = ctx.months.indexOf(month);
  const previous = ctx.months[at - 1];
  const next = ctx.months[at + 1];
  // outside the page hash: the next month's arrival does not make this report look changed
  const nav = {
    heading: copy.nav.heading,
    html: list([
      ...(previous
        ? [`<a href="${PATHS[lang].report(previous)}">${e(copy.nav.previous(monthName(lang, previous)))}</a>`]
        : []),
      ...(next
        ? [`<a href="${PATHS[lang].report(next)}">${e(copy.nav.next(monthName(lang, next)))}</a>`]
        : []),
      `<a href="${PATHS[lang].reports}">${e(copy.linkText)}</a>`,
      `<a href="${PATHS[lang].transition}">${e(TRANSITION_COPY[lang].linkText)}</a>`,
      ...gasLinks(site, lang),
    ]),
  };

  const path = PATHS[lang].report(month);
  // a month without a share has no figure to open with, and must not say 0 %
  const known = croatia(ctx, month)?.share != null;
  const description = copy.description(name, known ? leadSentence(lang, ctx, month, false) : "");
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].report(month),
    title: copy.title(name),
    description,
    heading: copy.title(name),
    lead:
      (versus === "" ? `<p>${e(leadSentence(lang, ctx, month))}</p>` : "") +
      (row?.total != null
        ? `<p>${e(copy.totals(inMonth(lang, month), i18n.energy(row.total), load))}</p>`
        : "") +
      krskoParagraph(site, lang, month, row) +
      callout(copy.compare.month(name), { href: compareLink(lang, month), label: copy.compare.label }),
    ...(figures ? { figures } : {}),
    sections,
    nav,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title(name),
        description,
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: month,
        spatialCoverage: { "@type": "Place", name: i18n.country("HR") },
        variableMeasured: copy.variables.map((variable) => ({ "@type": "PropertyValue", name: variable })),
        isBasedOn: [ENTSOE_URL, ...(hep ? ["https://kapaciteti.hep.hr/"] : [])],
        license: [SOURCE_TERMS.entsoe, ...(hep ? [SOURCE_TERMS.hepOds] : [])],
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
    ],
    lastModified: site.energyUpdatedAt ?? site.current.createdAt,
    ...(card
      ? {
          image: PATHS[lang].reportCard(month),
          // a dash, not a colon: the Croatian period ends with the year's full stop
          imageAlt: `${cardHeading(ytd, lang)}, ${cardPeriod(ytd, lang)} — ${lines.join("; ")}`,
          imageSize: { ...CARD_PIXELS },
        }
      : { image: ogImage("report", lang) }),
    breadcrumbs: [homeCrumb(lang), { name: copy.indexTitle, path: PATHS[lang].reports }],
  };
}

function indexPage(site: SiteData, lang: Lang, ctx: Context, related: readonly string[]): StaticPage {
  const copy = REPORT_COPY[lang];
  const i18n = createI18n(lang);
  const hr = ctx.byCountry.get("HR");
  const rows = [...ctx.months].reverse().flatMap((month): Row[] => {
    const row = hr?.get(month);
    if (!usable(row)) return [];
    const co2 = rowIntensity(row);
    return [
      [
        `<a href="${PATHS[lang].report(month)}">${e(monthName(lang, month))}</a>`,
        row.share === null ? "" : i18n.percent(row.share),
        co2 === null ? "" : i18n.number(Math.round(co2)),
        i18n.energy(row.total ?? 0),
      ],
    ];
  });
  const [c0, c1, c2, c3] = copy.indexColumns;
  const years = yearsSection(site, lang, ctx);
  const months = monthsSection(lang, ctx);
  const sections: Section[] = [
    ...(months ? [months] : []),
    ...(years ? [years] : []),
    {
      heading: copy.indexSection,
      html: linkedTable([c0, c1, c2, c3], rows) + (related.length > 0 ? list([...related]) : ""),
    },
  ];
  // the official yearly share changes once a year: here, not on every report, so the reports stay as they were
  const official = site.renewables ? latestShare(site.renewables, "HR", "REN") : null;
  if (official) {
    sections.push({
      heading: copy.official.heading,
      html:
        `<p>${e(
          copy.official.sentence(
            String(official.year),
            i18n.percent(official.value / 100),
            i18n.percent(RES_TARGET_2030 / 100),
          ),
        )}</p>` + list([`<a href="${PATHS[lang].transition}">${e(TRANSITION_COPY[lang].linkText)}</a>`]),
    });
  }
  sections.push({ heading: copy.method.heading, html: list(copy.method.items.map((item) => e(item))) });
  const first = ctx.months[0] ?? "";
  const last = ctx.months.at(-1) ?? "";
  const path = PATHS[lang].reports;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].reports,
    title: copy.indexTitle,
    description: copy.indexDescription,
    heading: copy.indexTitle,
    lead:
      `<p>${e(copy.indexLead)}</p>` +
      callout(copy.compare.index, { href: compareLink(lang, null), label: copy.compare.label }),
    sections,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.indexTitle,
        description: copy.indexDescription,
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: `${first}/${last}`,
        spatialCoverage: { "@type": "Place", name: i18n.country("HR") },
        variableMeasured: copy.variables.map((variable) => ({ "@type": "PropertyValue", name: variable })),
        isBasedOn: [ENTSOE_URL],
        license: SOURCE_TERMS.entsoe,
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
    ],
    lastModified: site.energyUpdatedAt ?? site.current.createdAt,
    image: ogImage("report", lang),
    breadcrumbs: [homeCrumb(lang)],
  };
}

/** The list and every month's report, in both languages; nothing without Croatia's monthly data. */
/**
 * The list of reports and a page per month. `related` gives the list page its links to pages built on the reports
 * (the comparisons page); they are handed in because those pages read this module.
 */
export function reportPages(
  site: SiteData,
  related: (lang: Lang) => readonly string[] = () => [],
): StaticPage[] {
  const ctx = context(site);
  if (!ctx) return [];
  return LANGS.flatMap((lang) => [
    indexPage(site, lang, ctx, related(lang)),
    ...ctx.months.map((month) => reportPage(site, lang, ctx, month)),
  ]);
}

/** The latest complete month's renewable share in a sentence, as its report describes itself; null without one. */
export function latestFinding(
  site: SiteData,
  lang: Lang,
): { month: string; title: string; text: string } | null {
  const ctx = context(site);
  const month = ctx?.months.at(-1);
  if (!ctx || month === undefined || croatia(ctx, month)?.share == null) return null;
  return {
    month,
    title: REPORT_COPY[lang].title(monthName(lang, month)),
    text: leadSentence(lang, ctx, month, false),
  };
}

/** Links to the latest month's card and the latest year's, December's; in January they are one card. */
export function cardLinks(site: SiteData, lang: Lang): string[] {
  const ctx = context(site);
  if (!ctx) return [];
  const hr = ctx.byCountry.get("HR") ?? new Map<string, PeriodRow>();
  const withCard = ctx.months.filter((month) => hasFigures(yearToDate(hr, site.priceMonths, month)));
  const latest = [withCard.at(-1), withCard.filter(isDecember).at(-1)];
  return [...new Set(latest)].flatMap((month) =>
    month === undefined
      ? []
      : [
          `<a href="${PATHS[lang].reportCard(month)}">${e(
            isDecember(month)
              ? REPORT_COPY[lang].card.yearHeading(month.slice(0, 4))
              : REPORT_COPY[lang].title(monthName(lang, month)),
          )} (PNG)</a>`,
        ],
  );
}

/** Links for other pages: the list of reports and, with `latest`, the newest report; empty without reports. */
export function reportLinks(site: SiteData, lang: Lang, { latest = false } = {}): string[] {
  const months = reportMonths(site);
  const newest = months.at(-1);
  if (newest === undefined) return [];
  const copy = REPORT_COPY[lang];
  return [
    ...(latest
      ? [`<a href="${PATHS[lang].report(newest)}">${e(copy.latestLink(monthName(lang, newest)))}</a>`]
      : []),
    `<a href="${PATHS[lang].reports}">${e(copy.linkText)}</a>`,
  ];
}

/**
 * The newest reports as feed entries, dated by the day their content last changed (`lastmods`, from the SEO
 * manifest), so a reader sees a report when it appears and again only when ENTSO-E's corrections change it.
 */
export function reportFeedEntries(
  site: SiteData,
  lang: Lang,
  lastmods: ReadonlyMap<string, string>,
): FeedEntry[] {
  const ctx = context(site);
  if (!ctx || !site.siteUrl) return [];
  const siteUrl = site.siteUrl;
  return ctx.months
    .slice(-FEED_REPORTS)
    .reverse()
    .map((month) => {
      const page = reportPage(site, lang, ctx, month);
      const day = lastmods.get(page.path);
      return {
        id: siteUrl + page.path,
        title: page.title,
        link: siteUrl + page.path,
        html: page.lead,
        updated: day ? `${day}T00:00:00Z` : page.lastModified,
      };
    });
}
