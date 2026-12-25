/**
 * The duel of the "Usporedbe" page (tasks/todo.md, „Novi izgled u osam cjelina”, 3): one month of two areas, or of
 * one area and the same month a year earlier, source by source on one scale. Pure, over the rows the page's other
 * comparisons use (compare.ts), and shared by the app, its picture and the static page.
 *
 * Only a month reported in full on both sides is offered. A source an area does not report is null, never zero.
 */
import { ALL, type Periods } from "../data/energy";
import { KRSKO_HOST, KRSKO_PARTNER, krskoHalfOfPeriod, krskoPictureNote } from "../data/krsko";
import { TECHNOLOGIES, type Technology } from "../domain";
import type { I18n } from "../i18n";
import type { PeriodRow } from "../seo/energyPages";
import type { Table } from "../share/csv";
import { periodName } from "../share/sourcesText";
import { PREVIOUS_YEAR, type DuelState, type EnergyArea, type Opponent } from "../state/url";
import { areaRows, usable } from "./compare";

export interface DuelValue {
  mwh: number;
  share: number;
}

export interface DuelRow {
  /** null: the small sources together, "Ostali izvori" */
  tech: Technology | null;
  a: DuelValue | null;
  b: DuelValue | null;
}

export interface Duel {
  area: EnergyArea;
  vs: Opponent;
  /** the months both sides reported in full, oldest first */
  periods: string[];
  /** the largest bar of any of those months: one scale, so the bars of two months can be told apart too */
  max: DuelValue;
  /** the same sources in the same order in every month, so no row jumps as the reader moves through them */
  at: (period: string) => { a: PeriodRow; b: PeriodRow; rows: DuelRow[] } | null;
}

/** A source that never reaches this share on either side joins the small ones. */
const SMALL = 0.01;

const yearBefore = (period: string): string => `${String(Number(period.slice(0, 4)) - 1)}${period.slice(4)}`;

/** Every area with data but `area` itself. */
export const opponents = (periods: Periods, area: EnergyArea, areas: readonly EnergyArea[]): EnergyArea[] =>
  areas.filter((each) => each !== area && (each === ALL || each in periods.countries));

/**
 * Whom an area meets when the reader has not said: Croatia meets Slovenia and everyone else meets Croatia, or else
 * the first that shares a complete month with it; without any, its own last year.
 */
export function defaultOpponent(periods: Periods, area: EnergyArea, others: readonly EnergyArea[]): Opponent {
  const first = area === "HR" ? "SI" : "HR";
  const countries = others.filter((each) => each !== ALL);
  const ranked = [
    ...countries.filter((each) => each === first),
    ...countries.filter((each) => each !== first),
  ];
  return ranked.find((each) => duelOf(periods, area, each) !== null) ?? PREVIOUS_YEAR;
}

function valueOf(row: PeriodRow, techs: readonly Technology[]): DuelValue | null {
  const known = techs.flatMap((tech) => {
    const value = row.byTech[tech];
    return value === undefined ? [] : [value];
  });
  if (known.length === 0 || row.total === null || row.total <= 0) return null;
  const mwh = known.reduce((sum, value) => sum + value, 0);
  return { mwh, share: mwh / row.total };
}

/** Null when the two sides share no month reported in full. */
export function duelOf(periods: Periods, area: EnergyArea, vs: Opponent): Duel | null {
  const byPeriod = (rows: PeriodRow[] | null): Map<string, PeriodRow> =>
    new Map((rows ?? []).filter(usable).map((row) => [row.period, row]));
  const own = byPeriod(areaRows(periods, area, "month"));
  const other = vs === PREVIOUS_YEAR ? own : byPeriod(areaRows(periods, vs, "month"));
  const pairOf = (period: string): { a: PeriodRow; b: PeriodRow } | null => {
    const a = own.get(period);
    const b = other.get(vs === PREVIOUS_YEAR ? yearBefore(period) : period);
    return a && b ? { a, b } : null;
  };
  const shared = [...own.keys()].filter((period) => pairOf(period) !== null).sort();
  if (shared.length === 0) return null;

  const all = shared.flatMap((period) => {
    const pair = pairOf(period);
    return pair ? [pair.a, pair.b] : [];
  });
  const largest = (tech: Technology): number =>
    Math.max(0, ...all.map((row) => valueOf(row, [tech])?.share ?? 0));
  const present = TECHNOLOGIES.filter((tech) => largest(tech) > 0);
  const small = present.filter((tech) => tech === "other" || largest(tech) < SMALL);
  // one small source is not a group: it keeps its name
  const groups: { tech: Technology | null; techs: Technology[] }[] = [
    ...present
      .filter((tech) => small.length <= 1 || !small.includes(tech))
      .map((tech) => ({ tech, techs: [tech] })),
    ...(small.length > 1 ? [{ tech: null, techs: small }] : []),
  ];
  const rowsOf = ({ a, b }: { a: PeriodRow; b: PeriodRow }): DuelRow[] =>
    groups.map(({ tech, techs }) => ({ tech, a: valueOf(a, techs), b: valueOf(b, techs) }));
  const values = all.flatMap((row) => groups.map(({ techs }) => valueOf(row, techs)));
  return {
    area,
    vs,
    periods: shared,
    max: {
      mwh: Math.max(...values.map((value) => value?.mwh ?? 0)),
      share: Math.max(...values.map((value) => value?.share ?? 0)),
    },
    at: (period) => {
      const pair = pairOf(period);
      return pair && { ...pair, rows: rowsOf(pair) };
    },
  };
}

/** What is shown for the reader's choice: each part kept when the data has it, otherwise the default or the latest. */
export function resolveDuel(
  periods: Periods,
  area: EnergyArea,
  areas: readonly EnergyArea[],
  choice: DuelState,
): { duel: Duel | null; shown: DuelState } {
  const others = opponents(periods, area, areas);
  const vs =
    choice.vs !== null && (choice.vs === PREVIOUS_YEAR || others.includes(choice.vs))
      ? choice.vs
      : defaultOpponent(periods, area, others);
  const duel = duelOf(periods, area, vs);
  const period =
    choice.period !== null && duel?.periods.includes(choice.period)
      ? choice.period
      : (duel?.periods.at(-1) ?? null);
  return { duel, shown: { vs, period, measure: choice.measure } };
}

const areaName = (area: EnergyArea, i18n: I18n): string =>
  area === ALL ? i18n.t("energyRegion") : i18n.country(area);

const monthOf = (period: string, i18n: I18n): string => {
  const name = periodName({ unit: "month", period }, i18n);
  return name.charAt(0).toLocaleUpperCase(i18n.locale) + name.slice(1);
};

/** What stands over each side: the two areas, or the two months of one. */
export function duelSides(duel: Duel, period: string, i18n: I18n): [string, string] {
  return duel.vs === PREVIOUS_YEAR
    ? [monthOf(period, i18n), monthOf(yearBefore(period), i18n)]
    : [areaName(duel.area, i18n), areaName(duel.vs, i18n)];
}

/** The renewable shares of both sides, without a verb to agree with a country's gender. */
export function duelHeadline(duel: Duel, period: string, i18n: I18n): string | null {
  const pair = duel.at(period);
  if (!pair) return null;
  const share = (row: PeriodRow): string => i18n.percent(row.share ?? 0, true);
  const [a, b] = duelSides(duel, period, i18n);
  return duel.vs === PREVIOUS_YEAR
    ? i18n.t("duelHeadlineYear", {
        area: areaName(duel.area, i18n),
        period: periodName({ unit: "month", period }, i18n),
        now: share(pair.a),
        before: share(pair.b),
      })
    : i18n.t("duelHeadline", {
        period: monthOf(period, i18n),
        a,
        b,
        now: share(pair.a),
        other: share(pair.b),
      });
}

export const duelSourceName = (row: DuelRow, i18n: I18n): string =>
  row.tech === null ? i18n.t("compareOtherSources") : i18n.technology(row.tech);

/** "28,4 %" or "387 GWh"; a dash for a source the area does not report */
export function duelFigure(value: DuelValue | null, measure: DuelState["measure"], i18n: I18n): string {
  if (value === null) return "–";
  return measure === "share" ? i18n.percent(value.share, true) : i18n.energy(value.mwh);
}

/** A bar's length out of 1000, on the duel's one scale. */
export function duelLength(duel: Duel, value: DuelValue | null, measure: DuelState["measure"]): number {
  const max = duel.max[measure];
  return value === null || max <= 0 ? 0 : Math.max(0, Math.round((value[measure] / max) * 1000));
}

/** Croatia's half of Krško, said under a duel Croatia or Slovenia is in; null for the others. */
export function duelKrsko(periods: Periods, duel: Duel, period: string, i18n: I18n): string | null {
  const sides: readonly string[] = [duel.area, duel.vs];
  const area = [KRSKO_PARTNER, KRSKO_HOST].find((each) => sides.includes(each));
  if (area === undefined) return null;
  const sentence = krskoPictureNote(i18n, area, null, null);
  const months = duel.vs === PREVIOUS_YEAR ? [yearBefore(period), period] : [period];
  const known = months.flatMap((month) => {
    const half = krskoHalfOfPeriod(periods, "month", month);
    return half === null
      ? []
      : [`${periodName({ unit: "month", period: month }, i18n)}: ${i18n.energy(half)}`];
  });
  return known.length === 0
    ? sentence
    : `${sentence ?? ""} ${i18n.t("compareKrskoFigures", { list: known.join(" · ") })}`;
}

/** The month's figures for the CSV: MWh and shares of both sides, an unreported source empty. */
export function duelTable(duel: Duel, period: string, i18n: I18n): Table {
  const pair = duel.at(period);
  const sides = duelSides(duel, period, i18n);
  const share = i18n.t("energyShareOfGeneration");
  return {
    header: [
      i18n.t("energyPeriod"),
      i18n.t("duelSource"),
      ...sides.map((side) => `${side} (MWh)`),
      ...sides.map((side) => `${side} (${share})`),
    ],
    rows: pair
      ? [
          ...pair.rows.map((row) => [
            period,
            duelSourceName(row, i18n),
            row.a?.mwh ?? null,
            row.b?.mwh ?? null,
            row.a?.share ?? null,
            row.b?.share ?? null,
          ]),
          [period, i18n.t("energyTotal"), pair.a.total, pair.b.total, 1, 1],
          [
            period,
            i18n.t("compareRenewable"),
            pair.a.renewable,
            pair.b.renewable,
            pair.a.share,
            pair.b.share,
          ],
        ]
      : [],
  };
}
