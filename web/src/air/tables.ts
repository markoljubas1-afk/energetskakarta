/**
 * The numbers behind each card of the air page (Z3b), as tables for CSV: exactly what the card shows, one or two
 * cities, numbers unformatted (share/csv.ts writes them). A group with too few days has an empty median and
 * 90th percentile, never a made-up one.
 */
import {
  episodeDay,
  hasStats,
  type AirEpisode,
  type AirPatterns,
  type AirRecent,
  type Group,
} from "../data/airPatterns";
import type { I18n } from "../i18n";
import type { Cell, Table } from "../share/csv";
import { winterLength } from "./facts";

/** "< 0 °C", "0–5 °C", "≥ 5 °C" from a pair of edges */
export function bandNames(
  i18n: I18n,
  [low, high]: readonly [number, number],
  unit: string,
): [string, string, string] {
  const n = (value: number) => i18n.number(value);
  return [
    i18n.t("airBelow", { value: n(low), unit }),
    i18n.t("airBetween", { from: n(low), to: n(high), unit }),
    i18n.t("airAbove", { value: n(high), unit }),
  ];
}

/** days, median, 90th percentile of a group; the last two empty when it has too few days */
const stats = (group: Group): Cell[] =>
  hasStats(group) ? [group.days, group.median, group.p90] : [group.days, null, null];

function statsHeader(i18n: I18n): string[] {
  const { t } = i18n;
  return [t("airWinterDays"), t("airCsvMedian"), t("airCsvP90")];
}

/** temperature by boundary layer: a row per city and cell */
export function regimesTable(cities: readonly AirPatterns[], i18n: I18n): Table {
  const { t } = i18n;
  return {
    header: [t("airCsvCity"), t("airCsvTemperature"), t("airCsvLayer"), ...statsHeader(i18n)],
    rows: cities.flatMap((patterns) => {
      const temperatures = bandNames(i18n, patterns.basis.thresholds.temperatureMean, "°C");
      const layers = bandNames(i18n, patterns.basis.thresholds.boundaryLayerMax, "m");
      return patterns.regimes.flatMap((row, r) =>
        row.map((group, c) => [patterns.city.name, temperatures[r] ?? "", layers[c] ?? "", ...stats(group)]),
      );
    }),
  };
}

/** the day's mean wind: a row per city and group */
export function windTable(cities: readonly AirPatterns[], i18n: I18n): Table {
  const { t } = i18n;
  return {
    header: [t("airCsvCity"), t("airCsvWind"), ...statsHeader(i18n)],
    rows: cities.flatMap((patterns) => {
      const winds = bandNames(i18n, patterns.basis.thresholds.windMean, "m/s");
      return patterns.wind.map((group, index) => [patterns.city.name, winds[index] ?? "", ...stats(group)]);
    }),
  };
}

/** a month per row (January first), each city's days and median side by side */
export function monthsTable(cities: readonly AirPatterns[], i18n: I18n): Table {
  const { t } = i18n;
  const name = new Intl.DateTimeFormat(i18n.locale, { month: "long", timeZone: "UTC" });
  return {
    header: [
      t("airCsvMonth"),
      ...cities.flatMap((patterns) => [
        `${patterns.city.name}: ${t("airWinterDays")}`,
        `${patterns.city.name}: ${t("airCsvMedian")}`,
      ]),
    ],
    rows: Array.from({ length: 12 }, (_, month) => [
      name.format(Date.UTC(2001, month, 1)),
      ...cities.flatMap((patterns): Cell[] => {
        const group = patterns.months[month];
        if (!group) return [null, null];
        return [group.days, hasStats(group) ? group.median : null];
      }),
    ]),
  };
}

/** every winter either city has, oldest first: days, median, 90th percentile and days over the limit */
export function seasons(cities: readonly AirPatterns[]): string[] {
  return [...new Set(cities.flatMap((patterns) => patterns.winters.map((winter) => winter.season)))].sort();
}

export function wintersTable(cities: readonly AirPatterns[], i18n: I18n): Table {
  const { t } = i18n;
  const over = (patterns: AirPatterns) =>
    t("airWinterOver", { limit: i18n.number(patterns.basis.dailyLimit) });
  return {
    header: [
      t("airWinterSeason"),
      t("airCsvWinterLength"),
      ...cities.flatMap((patterns) =>
        [...statsHeader(i18n), over(patterns)].map((column) => `${patterns.city.name}: ${column}`),
      ),
    ],
    rows: seasons(cities).map((season) => [
      season,
      // the winter's calendar days beside each city's measured ones, so a partial winter shows as one
      cities[0] ? winterLength(season, cities[0].basis.winterMonths) : null,
      ...cities.flatMap((patterns): Cell[] => {
        const winter = patterns.winters.find((entry) => entry.season === season);
        return winter ? [...stats(winter), winter.daysOver] : [null, null, null, null];
      }),
    ]),
  };
}

/** weekdays against weekends: a row per city and series */
export function weekTable(cities: readonly AirPatterns[], i18n: I18n): Table {
  const { t } = i18n;
  const median = (group: Group): Cell => (hasStats(group) ? group.median : null);
  return {
    header: [t("airCsvCity"), t("airWeekSeries"), t("airWeekday"), t("airWeekend")],
    rows: cities.flatMap((patterns) => [
      [
        patterns.city.name,
        `PM2.5 ${patterns.basis.samplingPoint}`,
        median(patterns.weekdays.pm25Winter.weekday),
        median(patterns.weekdays.pm25Winter.weekend),
      ],
      ...patterns.weekdays.no2.map((series): Cell[] => [
        patterns.city.name,
        `NO2 ${series.samplingPoint}`,
        median(series.weekday),
        median(series.weekend),
      ]),
    ]),
  };
}

/** the worst week with the weeks either side, a day per row */
/** The last twelve months as a table: one row a day, the particle column named for what it is. */
export function recentTable(recent: AirRecent, i18n: I18n): Table {
  const { t } = i18n;
  return {
    header: [
      t("airCsvDay"),
      t(recent.pollutant === "pm25" ? "airLinePm25" : "airLinePm10"),
      t("airLineTemperature"),
      t("airLineLayerMax"),
      t("airLineLayerMin"),
      t("airLineWind"),
    ],
    rows: recent.values.map((value, index) => [
      episodeDay(recent, index).toISOString().slice(0, 10),
      value,
      recent.temperatureMean[index] ?? null,
      recent.boundaryLayerMax[index] ?? null,
      recent.boundaryLayerMin[index] ?? null,
      recent.windMean[index] ?? null,
    ]),
  };
}

export function episodeTable(episode: AirEpisode, i18n: I18n): Table {
  const { t } = i18n;
  return {
    header: [
      t("airCsvDay"),
      t("airLinePm25"),
      t("airLineTemperature"),
      t("airLineLayerMax"),
      t("airLineLayerMin"),
      t("airLineWind"),
    ],
    rows: episode.pm25.map((pm25, index) => [
      episodeDay(episode, index).toISOString().slice(0, 10),
      pm25,
      episode.temperatureMean[index] ?? null,
      episode.boundaryLayerMax[index] ?? null,
      episode.boundaryLayerMin[index] ?? null,
      episode.windMean[index] ?? null,
    ]),
  };
}
