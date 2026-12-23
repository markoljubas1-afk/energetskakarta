/**
 * What a comparison found, in words and in tiles (plan „Dijeljenje za novinare”, step 2): a sentence that
 * stands on its own (who, when, how much, against what) for a journalist to copy, and three tiles in the style
 * of the monthly card (seo/shareCard.ts): generation, the renewable share, and the mix's CO₂.
 *
 * Pure, from the rows the page already has (compare.ts). The rules:
 * - only periods reported in full are compared; without one to compare with, the figure stands alone;
 * - a share changes in percentage points, never as a percentage of a percentage;
 * - generation has no good or bad direction; more renewable and fewer grams are the good one;
 * - no sentence needs a verb to agree with a country's gender, so every country and the region read right.
 */
import { intensity } from "../data/co2";
import { TECHNOLOGIES } from "../domain";
import type { I18n } from "../i18n";
import type { PeriodRow } from "../seo/energyPages";
import { periodName } from "../share/sourcesText";
import { change, usable, type CountryRow, type YearPair } from "./compare";

export type Tone = "good" | "bad" | "neutral";

export interface Tile {
  label: string;
  /** the change ("+17,2 %", "+7,0 p. b."), or the figure itself when there is nothing to compare with */
  headline: string;
  /** "1,16 → 1,36 TWh", or the figure's period when it stands alone */
  detail: string;
  tone: Tone;
}

export interface Finding {
  sentence: string;
  tiles: Tile[];
}

const MINUS = "−";

/** "+17,2 %": a change with its sign, to one decimal; zero has none */
function signedPercent(value: number, i18n: I18n): string {
  const text = i18n.percent(Math.abs(value), true);
  const zero = Math.round(Math.abs(value) * 1000) === 0;
  return zero ? text : `${value > 0 ? "+" : MINUS}${text}`;
}

/** "+7,0 p. b.": a share's change in percentage points */
function signedPoints(before: number, now: number, i18n: I18n): string {
  const points = (now - before) * 100;
  // always one decimal ("7,0"), so a change of whole points does not read as a rounder figure than it is
  const figure = new Intl.NumberFormat(i18n.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const text = `${figure.format(Math.abs(points))} ${i18n.t("comparePoints")}`;
  const zero = Math.round(Math.abs(points) * 10) === 0;
  return zero ? text : `${points > 0 ? "+" : MINUS}${text}`;
}

/** "1,16 → 1,36 TWh": the unit once when both figures carry the same one */
function arrow(before: string, now: string): string {
  // the space before a unit may be a non-breaking one ("65\u00a0%"), which `\s` matches too
  const unit = /\s(\S+)$/.exec(now)?.[1];
  const tail = unit === undefined ? null : /\s(\S+)$/.exec(before);
  const bare = tail && tail[1] === unit ? before.slice(0, tail.index) : before;
  return `${bare} → ${now}`;
}

const direction = (value: number, up: Tone, down: Tone): Tone =>
  value > 0 ? up : value < 0 ? down : "neutral";

interface Side {
  total: number;
  share: number | null;
  /** g CO₂-eq/kWh of the mix, or null when nothing countable is in it */
  grams: number | null;
}

function tiles(now: Side, before: Side | null, i18n: I18n): Tile[] {
  const { t } = i18n;
  const energy = (value: number): string => i18n.energy(value);
  const grams = (value: number): string => `${i18n.number(value)} ${t("sourcesCo2Unit")}`;
  const list: Tile[] = [];
  const grew = before ? change(before.total, now.total) : null;
  list.push(
    before && grew !== null
      ? {
          label: t("compareTileGeneration"),
          headline: signedPercent(grew, i18n),
          detail: arrow(energy(before.total), energy(now.total)),
          tone: "neutral",
        }
      : { label: t("compareTileGeneration"), headline: energy(now.total), detail: "", tone: "neutral" },
  );
  if (now.share !== null) {
    list.push(
      before && before.share !== null
        ? {
            label: t("compareTileShare"),
            headline: signedPoints(before.share, now.share, i18n),
            detail: arrow(i18n.percent(before.share), i18n.percent(now.share)),
            tone: direction(Math.round((now.share - before.share) * 1000), "good", "bad"),
          }
        : { label: t("compareTileShare"), headline: i18n.percent(now.share), detail: "", tone: "neutral" },
    );
  }
  if (now.grams !== null) {
    const earlier = before?.grams ?? null;
    const fell = earlier === null ? null : change(earlier, now.grams);
    list.push(
      earlier !== null && fell !== null
        ? {
            label: t("compareTileCo2"),
            headline: signedPercent(fell, i18n),
            detail: arrow(grams(earlier), grams(now.grams)),
            tone: direction(Math.round(fell * 1000), "bad", "good"),
          }
        : { label: t("compareTileCo2"), headline: grams(now.grams), detail: "", tone: "neutral" },
    );
  }
  return list;
}

const sideOf = (row: PeriodRow): Side => ({
  total: row.total ?? 0,
  share: row.share,
  grams: intensity(TECHNOLOGIES.map((tech) => [tech, row.byTech[tech] ?? 0] as const)),
});

/** how the generation moved, as the sentence's middle: "17,2 % više nego u istom mjesecu 2025." */
function moved(
  grew: number | null,
  i18n: I18n,
  key: "compareSaidMonth" | "compareSaidYears",
  year: string,
): string {
  if (grew === null) return "";
  return i18n.t(key, {
    change: i18n.percent(Math.abs(grew), true),
    way: i18n.t(grew < 0 ? "compareLess" : "compareMore"),
    year,
  });
}

/**
 * The two rows `monthFinding` speaks of: the newest month reported in full and the same month a year earlier
 * (null when that one was not reported in full). The chart marks the same two columns. Null without a
 * complete month.
 */
export function monthPair(
  rows: readonly PeriodRow[],
): { newest: PeriodRow; before: PeriodRow | null } | null {
  const newest = rows.filter(usable).at(-1);
  if (!newest) return null;
  const year = Number(newest.period.slice(0, 4));
  const earlier = rows.find((row) => row.period === `${String(year - 1)}${newest.period.slice(4)}`);
  return { newest, before: usable(earlier) ? earlier : null };
}

/**
 * One month across the years (compare.ts `monthAcrossYears`): the newest month reported in full, against the
 * same month a year earlier when that one was reported in full too. Null without a complete month.
 */
export function monthFinding(rows: readonly PeriodRow[], area: string, i18n: I18n): Finding | null {
  const { t } = i18n;
  const found = monthPair(rows);
  if (!found) return null;
  const { newest, before } = found;
  const year = Number(newest.period.slice(0, 4));
  const now = sideOf(newest);
  const then = before ? sideOf(before) : null;
  const grew = then ? change(then.total, now.total) : null;
  const before_ = String(year - 1);
  const sentence = [
    t("compareSaidHead", {
      area,
      period: periodName({ unit: "month", period: newest.period }, i18n),
      total: i18n.energy(now.total),
      moved: moved(grew, i18n, "compareSaidMonth", before_),
    }),
    now.share === null
      ? null
      : then && then.share !== null
        ? t("compareSaidShareBoth", {
            share: i18n.percent(now.share),
            year: before_,
            before: i18n.percent(then.share),
          })
        : t("compareSaidShare", { share: i18n.percent(now.share) }),
  ]
    .filter((part) => part !== null)
    .join(" ");
  return { sentence, tiles: tiles(now, then, i18n) };
}

/**
 * One year against another over the months both reported in full (compare.ts `yearAgainstYear`): the later
 * year is the one the sentence is about. `span` says which months ("siječanj–studeni"), or is empty when the
 * comparison covers every month of both years.
 */
export function yearsFinding(pair: YearPair, area: string, span: string, i18n: I18n): Finding {
  const { t } = i18n;
  const later = pair.a > pair.b ? "a" : "b";
  const first = later === "a" ? "b" : "a";
  const side = (which: "a" | "b"): Side => ({
    total: pair.total[which],
    share: pair.total[which] > 0 ? pair.renewable[which] / pair.total[which] : null,
    grams: intensity(pair.rows.map((row) => [row.tech, row[which]] as const)),
  });
  const now = side(later);
  const then = side(first);
  const grew = change(then.total, now.total);
  const sentence = [
    t("compareSaidHead", {
      area,
      // every month of both years: there is no span to name
      period:
        span === ""
          ? t("compareSaidPairAll", { later: pair[later], earlier: pair[first] })
          : t("compareSaidPair", { later: pair[later], earlier: pair[first], span }),
      total: i18n.energy(now.total),
      moved: moved(grew, i18n, "compareSaidYears", pair[first]),
    }),
    now.share === null
      ? null
      : then.share !== null
        ? t("compareSaidShareBoth", {
            share: i18n.percent(now.share),
            year: pair[first],
            before: i18n.percent(then.share),
          })
        : t("compareSaidShare", { share: i18n.percent(now.share) }),
  ]
    .filter((part) => part !== null)
    .join(" ");
  return { sentence, tiles: tiles(now, then, i18n) };
}

/**
 * The countries side by side (compare.ts `countriesSide`): the highest and the lowest renewable share of the
 * period, and Croatia's when it is neither. Null for fewer than two countries.
 */
export function countriesFinding(rows: readonly CountryRow[], period: string, i18n: I18n): string | null {
  const { t } = i18n;
  const shared = rows.filter((each) => each.row.share !== null);
  if (shared.length < 2) return null;
  const sorted = [...shared].sort((x, y) => (y.row.share ?? 0) - (x.row.share ?? 0));
  const top = sorted[0];
  const bottom = sorted.at(-1);
  if (!top || !bottom) return null;
  const said = (each: CountryRow): string =>
    `${i18n.country(each.code)} (${i18n.percent(each.row.share ?? 0)})`;
  const home = sorted.find((each) => each.code === "HR" && each !== top && each !== bottom);
  return [
    t("compareSaidCountries", { period, top: said(top), bottom: said(bottom) }),
    home ? `${i18n.country("HR")}: ${i18n.percent(home.row.share ?? 0)}.` : null,
  ]
    .filter((part) => part !== null)
    .join(" ");
}
