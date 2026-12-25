/**
 * The winter in colour (tasks/todo.md, „Novi izgled u osam cjelina”, 1): every day of every winter as a stripe,
 * a row per winter. The app draws it (air/WinterStripes.tsx), its picture (air/stripesPicture.ts) and the static
 * pages too (seo/airPages.ts), all from these functions, so the three cannot disagree.
 *
 * The bands are fixed, so a colour means the same in every city and every winter. An upper edge belongs to its
 * band: a day at exactly 25 µg/m³ is not over the limit, as the pipeline counts it. A day without a figure has no
 * stripe, never a colour.
 */
import { episodeDay, type AirPatterns, type WinterDays } from "../data/airPatterns";
import type { I18n } from "../i18n";
import type { Table } from "../share/csv";
import { wholeWinters } from "./story";

export type DayMeasure = "pm25" | "temperatureMean" | "windMean";
export const DAY_MEASURES: readonly DayMeasure[] = ["pm25", "temperatureMean", "windMean"];

/** µg/m³ (25 is the EU daily limit from 2030), °C and m/s */
export const DAY_EDGES = {
  pm25: [10, 15, 25, 50, 75],
  temperatureMean: [-5, 0, 5, 10],
  windMean: [1, 2, 3, 4],
} as const satisfies Record<DayMeasure, readonly number[]>;

export const DAY_MEASURE_NAMES = {
  pm25: "airDaysPm25",
  temperatureMean: "airDaysTemperature",
  windMean: "airDaysWind",
} as const satisfies Record<DayMeasure, string>;

export const DAY_UNITS: Record<DayMeasure, string> = {
  pm25: "µg/m³",
  temperatureMean: "°C",
  windMean: "m/s",
};

/** December, January and a leap year's February: every row is drawn this wide, so a day stands under its day */
export const WINTER_WIDTH = 31 + 31 + 29;
/** each winter month and where its first day stands in the row */
export const WINTER_MONTH_STARTS = [
  { month: 12, at: 0 },
  { month: 1, at: 31 },
  { month: 2, at: 62 },
] as const;

export function dayBand(measure: DayMeasure, value: number): number {
  const edges: readonly number[] = DAY_EDGES[measure];
  const index = edges.findIndex((edge) => value <= edge);
  return index === -1 ? edges.length : index;
}

/** "≤ 10", "10–15", … "> 75": the bands' names, as the legend writes them */
export function bandLabels(measure: DayMeasure, i18n: I18n): string[] {
  const edges: readonly number[] = DAY_EDGES[measure];
  return [...edges, Infinity].map((edge, index) => {
    const from = edges[index - 1];
    if (from === undefined) return `≤ ${i18n.number(edge)}`;
    if (edge === Infinity) return `> ${i18n.number(from)}`;
    // "−5–0" reads badly: a range with a negative end is written with words' dots
    return from < 0
      ? `${i18n.number(from)} … ${i18n.number(edge)}`
      : `${i18n.number(from)}–${i18n.number(edge)}`;
  });
}

/**
 * One SVG path per band, in a space one unit wide per day and ten high: neighbouring days of a band are one
 * rectangle, so a winter is a few hundred bytes. A band without a day is an empty string.
 */
export function stripePaths(values: readonly (number | null)[], measure: DayMeasure): string[] {
  const paths = Array.from({ length: DAY_EDGES[measure].length + 1 }, () => "");
  let start = 0;
  while (start < values.length) {
    const value = values[start] ?? null;
    let end = start + 1;
    if (value !== null) {
      const band = dayBand(measure, value);
      for (; end < values.length; end += 1) {
        const next = values[end] ?? null;
        if (next === null || dayBand(measure, next) !== band) break;
      }
      paths[band] = `${paths[band] ?? ""}M${String(start)} 0h${String(end - start)}v10H${String(start)}z`;
    }
    start = end;
  }
  return paths;
}

export interface DayPlace {
  /** the winter's index, oldest first, and the day's in it */
  winter: number;
  day: number;
}

/** the day with the most particles of all winters (the earlier on a tie); null when none was measured */
export function worstWinterDay(winters: readonly WinterDays[]): DayPlace | null {
  let best: (DayPlace & { value: number }) | null = null;
  for (const [winter, days] of winters.entries()) {
    for (const [day, value] of days.pm25.entries()) {
      if (value !== null && (best === null || value > best.value)) best = { winter, day, value };
    }
  }
  return best === null ? null : { winter: best.winter, day: best.day };
}

export const dateOf = (winter: WinterDays, day: number, i18n: I18n): string =>
  i18n.date(episodeDay(winter, day).toISOString());

/** "147 µg/m³ PM2.5, −5 °C, vjetar 0,9 m/s": a day's figures; what was not measured is said or left out */
export function dayReading(winter: WinterDays, day: number, i18n: I18n): string {
  const { t } = i18n;
  const pm25 = winter.pm25[day] ?? null;
  const temperature = winter.temperatureMean[day] ?? null;
  const wind = winter.windMean[day] ?? null;
  return [
    pm25 === null ? t("airDaysNoPm25") : t("airDaysPm25Value", { value: i18n.number(pm25, 1) }),
    ...(temperature === null ? [] : [`${i18n.number(temperature, 1)} °C`]),
    ...(wind === null ? [] : [t("airDaysWindValue", { value: i18n.number(wind, 1) })]),
  ].join(", ");
}

/**
 * The page's opening sentence: the whole winter with the most days over the limit beside the last whole one.
 * When the last one is itself the worst (or level with it), it stands alone. Partial winters are never
 * compared; without a whole winter there is no sentence.
 */
export function winterHeadline(patterns: AirPatterns, i18n: I18n): string | null {
  const whole = wholeWinters(patterns);
  const last = whole.at(-1);
  if (!last) return null;
  const worst = whole.reduce((most, winter) => (winter.daysOver > most.daysOver ? winter : most));
  const city = patterns.city.name;
  const limit = i18n.number(patterns.basis.dailyLimit);
  if (worst.daysOver > last.daysOver) {
    return i18n.t("airDaysHeadline", {
      city,
      worst: i18n.plural("airDays", worst.daysOver),
      limit,
      season: worst.season,
      last: i18n.number(last.daysOver),
      lastSeason: last.season,
    });
  }
  return i18n.t("airDaysHeadlineLast", {
    city,
    over: i18n.number(last.daysOver),
    days: i18n.number(last.days),
    season: last.season,
    limit,
  });
}

/** every day shown, a row each, for the CSV; a missing figure is an empty cell */
export function winterDaysTable(patterns: AirPatterns, i18n: I18n): Table {
  const { t } = i18n;
  return {
    header: [
      t("airCsvCity"),
      t("airWinterSeason"),
      t("airCsvDay"),
      `PM2.5 (${DAY_UNITS.pm25})`,
      `${t("airCsvTemperature")} (${DAY_UNITS.temperatureMean})`,
      `${t("airCsvWind")} (${DAY_UNITS.windMean})`,
    ],
    rows: (patterns.winterDays ?? []).flatMap((winter) =>
      winter.pm25.map((value, day) => [
        patterns.city.name,
        winter.season,
        episodeDay(winter, day).toISOString().slice(0, 10),
        value,
        winter.temperatureMean[day] ?? null,
        winter.windMean[day] ?? null,
      ]),
    ),
  };
}
