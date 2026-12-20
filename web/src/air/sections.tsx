/**
 * The pieces a city's winter air is shown with (Faza Z, Z3 and Z3b), shared by the air bar's "Winters" tab and
 * the air page, so both draw the same thing from the same file (`air/<city>/patterns.json`).
 *
 * Every number comes from the pipeline (pipeline/src/energymap/air/patterns.py); these only lay them out:
 * - the weather grids: median daily PM2.5 by temperature and the day's highest boundary layer, and by wind;
 * - the months of the year; each winter; weekdays against weekends;
 * - the worst winter week with the weeks either side, one small chart per unit (never two scales on one chart).
 * A group with too few days has no figures in its type, so it can only be shown as "too few days".
 *
 * A piece carries no heading: the bar and the page put their own, at the level their outline needs.
 */
import { lazy, Suspense, useMemo } from "react";

import { useAsync } from "../app/useAsync";
import { shortPoint } from "../data/air";
import {
  episodeDay,
  hasStats,
  loadAirPatterns,
  type AirEpisode,
  type AirPatterns,
  type AirRecent,
  type AirPatternsLoad,
  type Group,
} from "../data/airPatterns";
import { localAirPatterns } from "../data/airCityNames";
import { useI18n, type I18n } from "../i18n";
import { KOSOVO_NOTE } from "../seo/kosovo";
import type { Limit } from "../energy/charts";
import { PALETTES, type Theme } from "../map/palette";
import { isPartialWinter, partialWinters, WHOLE_WINTER_SHARE, worstDay } from "./facts";
import { medianStep, stepNames, type MedianStep } from "./steps";
import { bandNames, seasons } from "./tables";
import styles from "./sections.module.css";

const Lines = lazy(() => import("../energy/charts").then((m) => ({ default: m.LinesChart })));
const Bars = lazy(() => import("../energy/charts").then((m) => ({ default: m.StackedChart })));

export { MEDIAN_EDGES, medianStep, type MedianStep } from "./steps";

/** A city's patterns, with its name in the reader's language; fetched again only when the data address, the
 * city or the language changes (or on retry). */
export function useAirPatterns(dataBaseUrl: URL, city: string | null) {
  const { lang } = useI18n();
  return useAsync<AirPatternsLoad>(
    city === null ? null : `air-patterns:${dataBaseUrl.href}:${city}:${lang}`,
    async (signal) =>
      city === null
        ? { kind: "none" }
        : localAirPatterns(await loadAirPatterns(dataBaseUrl, city, signal), lang),
  );
}

/**
 * The colour of a city's series: one city in the blue of the medians, two in the two categorical hues
 * (palette.air.cities), so the second city is never a paler first.
 */
export function cityColour(theme: Theme, index: number, count: number): string {
  const palette = PALETTES[theme];
  return count > 1 ? (palette.air.cities[index] ?? palette.air.cities[0]) : palette.air.medianSteps[2];
}

/** the EU daily limit as a chart's dashed line; stable per theme, language and value */
export function useLimitLine(theme: Theme, limit: number): Limit {
  const i18n = useI18n();
  return useMemo(
    () => ({
      label: i18n.t("airLimitLine", { limit: i18n.number(limit) }),
      value: limit,
      color: PALETTES[theme].air.limit,
    }),
    [i18n, theme, limit],
  );
}

/** the chart colours of a theme: text, and a grid that recedes behind the data */
function chartInk(theme: Theme): { ink: string; grid: string } {
  return {
    ink: PALETTES[theme].labelText,
    grid: theme === "dark" ? "rgba(163,174,184,0.18)" : "rgba(94,106,117,0.16)",
  };
}

/** One group of days as a cell: its median on its blue step and the days under it, or "too few days". */
function GroupCell({
  group,
  row,
  column,
  theme,
}: {
  group: Group;
  row: string;
  column: string;
  theme: Theme;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  const days = i18n.plural("airDays", group.days);
  if (!hasStats(group)) {
    return (
      <td
        className={styles.cellFew}
        aria-label={t("airCellTooFew", { row, column, days })}
        title={t("airCellTooFew", { row, column, days })}
      >
        <span className={styles.cellValue}>{t("airTooFew")}</span>
        <span className={styles.cellDays}>{days}</span>
      </td>
    );
  }
  const step = medianStep(group.median);
  const label = t("airCellLabel", {
    row,
    column,
    median: i18n.fixed(group.median, 1),
    p90: i18n.fixed(group.p90, 1),
    days,
  });
  return (
    <td
      className={styles.cell}
      style={{ background: palette.air.medianSteps[step], color: palette.air.medianInk[step] }}
      data-step={step}
      aria-label={label}
      title={label}
    >
      <span className={styles.cellValue}>{i18n.fixed(group.median, 1)}</span>
      <span className={styles.cellDays}>{days}</span>
    </td>
  );
}

/** the line under the title: which point, and which days the figures are made of */
export function AirIntro({ patterns }: { patterns: AirPatterns }) {
  const i18n = useI18n();
  const { basis } = patterns;
  return (
    <p className={styles.muted}>
      {i18n.t(basis.kind === "hourMean" ? "airWintersIntroHourMean" : "airWintersIntro", {
        point: shortPoint(basis.samplingPoint),
        from: i18n.date(`${basis.firstDay}T12:00:00Z`),
        through: i18n.date(`${basis.validatedThrough}T12:00:00Z`),
      })}
    </p>
  );
}

/** temperature (rows) by the day's highest boundary layer (columns) */
export function RegimeGrid({ patterns, theme }: { patterns: AirPatterns; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  const temperatures = bandNames(i18n, patterns.basis.thresholds.temperatureMean, "°C");
  const layers = bandNames(i18n, patterns.basis.thresholds.boundaryLayerMax, "m");
  return (
    <table className={styles.grid}>
      <caption>{t("airRegimesCaption")}</caption>
      <thead>
        <tr>
          <th scope="col" className={styles.corner}>
            {t("airRegimesCorner")}
          </th>
          {layers.map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {patterns.regimes.map((row, index) => {
          const rowName = temperatures[index] ?? "";
          return (
            <tr key={rowName}>
              <th scope="row">{rowName}</th>
              {row.map((group, column) => (
                <GroupCell
                  key={layers[column] ?? column}
                  group={group}
                  row={rowName}
                  column={layers[column] ?? ""}
                  theme={theme}
                />
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** the day's mean wind in three groups */
export function WindGrid({ patterns, theme }: { patterns: AirPatterns; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  const winds = bandNames(i18n, patterns.basis.thresholds.windMean, "m/s");
  return (
    <table className={styles.grid}>
      <caption>{t("airWindCaption")}</caption>
      <thead>
        <tr>
          {winds.map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          {patterns.wind.map((group, index) => (
            <GroupCell
              key={winds[index] ?? index}
              group={group}
              row={t("airLineWind")}
              column={winds[index] ?? ""}
              theme={theme}
            />
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** what the grids' blue steps mean, and the limit the middle edge is */
export function StepLegend({ patterns, theme }: { patterns: AirPatterns; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  const names = stepNames(i18n);
  return (
    <>
      <ul className={styles.steps} aria-label={t("airStepsLegend")}>
        <li className={styles.stepsTitle}>{t("airStepsLegend")}</li>
        {names.map((name, index) => (
          <li key={name}>
            <i
              className={styles.stepSwatch}
              style={{ background: palette.air.medianSteps[index as MedianStep] }}
              aria-hidden="true"
            />
            {name}
          </li>
        ))}
      </ul>
      <p className={styles.note}>{t("airLimitNote", { limit: i18n.number(patterns.basis.dailyLimit) })}</p>
    </>
  );
}

/** the median day of each month of the year, all years together */
export function MonthsChart({
  cities,
  theme,
  tall,
  withLimit,
}: {
  /** one city, or two side by side */
  cities: readonly AirPatterns[];
  theme: Theme;
  tall?: boolean;
  /** the EU daily limit as a dashed line (the page; the narrow bar leaves it to its note) */
  withLimit?: boolean;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const { ink, grid } = chartInk(theme);
  const limit = useLimitLine(theme, cities[0]?.basis.dailyLimit ?? 25);
  // the chart redraws when these change, so they are built once per file and language
  const months = useMemo(
    () => ({
      labels: Array.from({ length: 12 }, (_, index) =>
        new Intl.DateTimeFormat(i18n.locale, { month: "short", timeZone: "UTC" }).format(
          Date.UTC(2001, index, 1),
        ),
      ),
      bars: cities.map((patterns, index) => ({
        label: cities.length > 1 ? patterns.city.name : t("airMonthsBar"),
        color: cityColour(theme, index, cities.length),
        values: patterns.months.map((group) => (hasStats(group) ? group.median : null)),
      })),
      coverage: Array.from({ length: 12 }, () => 1),
      // a month with too few days has no bar; its tooltip still says how many there were
      note: (index: number) =>
        cities
          .map((patterns) => {
            const group = patterns.months[index];
            if (!group) return null;
            const days = i18n.plural("airDays", group.days);
            return cities.length > 1 ? `${patterns.city.name}: ${days}` : days;
          })
          .filter((line) => line !== null)
          .join(" · ") || null,
    }),
    [cities, theme, t, i18n],
  );
  return (
    <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>
      <div className={tall ? styles.chartTall : styles.chart}>
        <Bars
          {...months}
          description={t("airMonthsChart", { city: cities.map((patterns) => patterns.city.name).join(", ") })}
          format={(value: number) => `${i18n.number(value, 1)} µg/m³`}
          ink={ink}
          grid={grid}
          grouped={cities.length > 1}
          {...(withLimit ? { limit } : {})}
        />
      </div>
    </Suspense>
  );
}

export type WinterMeasure = "median" | "over";

/** a winter's name, with "*" when it is partial in any of the cities shown */
export function seasonMark(cities: readonly AirPatterns[], season: string): string {
  const partial = cities.some((patterns) =>
    patterns.winters.some((winter) => winter.season === season && isPartialWinter(winter, patterns.basis)),
  );
  return partial ? `${season}*` : season;
}

/** what the "*" means, naming each partial winter and its days; null when every winter shown is whole */
export function incompleteNote(cities: readonly AirPatterns[], i18n: I18n): string | null {
  const list = partialWinters(cities);
  if (list.length === 0) return null;
  return i18n.t("airWinterIncomplete", {
    share: i18n.number(WHOLE_WINTER_SHARE * 100),
    list: list
      .map((entry) => {
        const item = i18n.t("airWinterIncompleteItem", {
          season: entry.season,
          days: i18n.number(entry.days),
          total: i18n.number(entry.length),
        });
        return cities.length > 1 ? `${entry.city} ${item}` : item;
      })
      .join("; "),
  });
}

/**
 * Each winter as a line, one per city: its median day, or how many of its days were over the daily limit. A
 * winter with too few days has no median, so the median line breaks there rather than guess.
 */
export function WintersChart({
  cities,
  measure,
  theme,
}: {
  cities: readonly AirPatterns[];
  measure: WinterMeasure;
  theme: Theme;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const { ink, grid } = chartInk(theme);
  const dailyLimit = cities[0]?.basis.dailyLimit ?? 25;
  const limit = useLimitLine(theme, dailyLimit);
  const chart = useMemo(() => {
    const labels = seasons(cities);
    return {
      // a partial winter is drawn, but marked: its figures are not those of a whole winter
      labels: labels.map((season) => seasonMark(cities, season)),
      lines: cities.map((patterns, index) => ({
        label: patterns.city.name,
        color: cityColour(theme, index, cities.length),
        values: labels.map((season) => {
          const winter = patterns.winters.find((entry) => entry.season === season);
          if (!winter) return null;
          if (measure === "over") return winter.daysOver;
          return hasStats(winter) ? winter.median : null;
        }),
      })),
    };
  }, [cities, measure, theme]);
  const names = cities.map((patterns) => patterns.city.name).join(t("airAnd"));
  const incomplete = incompleteNote(cities, i18n);
  return (
    <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>
      <div className={styles.chartTall}>
        <Lines
          {...chart}
          description={
            measure === "median"
              ? t("airWintersChartMedian", { cities: names })
              : t("airWintersChartOver", { cities: names, limit: i18n.number(dailyLimit) })
          }
          format={
            measure === "median"
              ? (value: number) => `${i18n.number(value, 1)} µg/m³`
              : (value: number) => i18n.plural("airDays", Math.round(value))
          }
          ink={ink}
          grid={grid}
          {...(measure === "median" ? { limit } : {})}
        />
      </div>
      {incomplete && <p className={styles.note}>{incomplete}</p>}
    </Suspense>
  );
}

/** each winter: its days, median, 90th percentile and days over the daily limit */
export function WintersTable({ patterns }: { patterns: AirPatterns }) {
  const i18n = useI18n();
  const { t } = i18n;
  const incomplete = incompleteNote([patterns], i18n);
  const limit = i18n.number(patterns.basis.dailyLimit);
  return (
    <>
      <div className={styles.scroll}>
        <table className={styles.readings}>
          <thead>
            <tr>
              <th scope="col">{t("airWinterSeason")}</th>
              <th scope="col">{t("airWinterDays")}</th>
              <th scope="col">{t("airWinterMedian")}</th>
              <th scope="col">{t("airWinterP90")}</th>
              <th scope="col">{t("airWinterOver", { limit })}</th>
            </tr>
          </thead>
          <tbody>
            {patterns.winters.map((winter) => (
              <tr key={winter.season}>
                <th scope="row">{seasonMark([patterns], winter.season)}</th>
                <td>{i18n.number(winter.days)}</td>
                <td>{hasStats(winter) ? i18n.fixed(winter.median, 1) : "–"}</td>
                <td>{hasStats(winter) ? i18n.fixed(winter.p90, 1) : "–"}</td>
                <td>{i18n.number(winter.daysOver)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>{t("airWinterPartial", { min: i18n.number(patterns.basis.minDays) })}</p>
      {incomplete && <p className={styles.note}>{incomplete}</p>}
    </>
  );
}

/** weekdays against weekends: winter PM2.5, and NO2 where the city measures it */
export function WeekTable({ patterns }: { patterns: AirPatterns }) {
  const i18n = useI18n();
  const { t } = i18n;
  const point = shortPoint(patterns.basis.samplingPoint);
  return (
    <>
      <table className={styles.readings}>
        <thead>
          <tr>
            <th scope="col">{t("airWeekSeries")}</th>
            <th scope="col">{t("airWeekday")}</th>
            <th scope="col">{t("airWeekend")}</th>
          </tr>
        </thead>
        <tbody>
          {[
            { name: t("airWeekPm25", { point }), split: patterns.weekdays.pm25Winter },
            ...patterns.weekdays.no2.map((series) => ({
              name: t("airWeekNo2", { point: shortPoint(series.samplingPoint) }),
              split: series,
            })),
          ].map(({ name, split }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {[split.weekday, split.weekend].map((group, index) => (
                <td key={index} title={i18n.plural("airDays", group.days)}>
                  {hasStats(group) ? i18n.fixed(group.median, 1) : t("airTooFew")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.note}>{t("airWeekNote")}</p>
    </>
  );
}

/** the worst week's title, from its first day */
export function episodeTitle(i18n: I18n, episode: AirEpisode): string {
  return i18n.t("airEpisodeTitle", { from: i18n.date(`${episode.peakFirstDay}T12:00:00Z`) });
}

/**
 * Day labels with the year ("27. pro 2024."), so a chart of days never leaves a reader guessing which winter.
 * The month as a short word: the numeric style pads some days and not others ("31. 12." but "01. 01.").
 */
export function dayLabels(i18n: I18n, firstDay: string, count: number): string[] {
  const day = new Intl.DateTimeFormat(i18n.locale, { dateStyle: "medium", timeZone: "UTC" });
  return Array.from({ length: count }, (_, index) => day.format(episodeDay({ firstDay }, index)));
}

interface DayColumns {
  firstDay: string;
  particles: readonly (number | null)[];
  temperatureMean: readonly (number | null)[];
  boundaryLayerMax: readonly (number | null)[];
  boundaryLayerMin: readonly (number | null)[];
  windMean: readonly (number | null)[];
}

/** Four small charts over the same days, one per unit (never two scales on one chart). */
function DayCharts({
  columns,
  particleLine,
  descriptions,
  mark,
  theme,
  tall,
}: {
  columns: DayColumns;
  particleLine: string;
  descriptions: { particles: string; temperature: string; layer: string; wind: string };
  mark?: number;
  theme: Theme;
  tall?: boolean | undefined;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  const { ink, grid } = chartInk(theme);
  const labels = dayLabels(i18n, columns.firstDay, columns.particles.length);
  const charts = [
    {
      description: descriptions.particles,
      format: (value: number) => `${i18n.number(value, 1)} µg/m³`,
      lines: [{ label: particleLine, color: palette.air.medianSteps[3], values: [...columns.particles] }],
      ...(mark === undefined ? {} : { mark }),
    },
    {
      description: descriptions.temperature,
      format: (value: number) => `${i18n.number(value, 1)} °C`,
      lines: [{ label: t("airLineTemperature"), color: palette.gas, values: [...columns.temperatureMean] }],
    },
    {
      description: descriptions.layer,
      format: (value: number) => `${i18n.number(value)} m`,
      lines: [
        { label: t("airLineLayerMax"), color: palette.traveller, values: [...columns.boundaryLayerMax] },
        { label: t("airLineLayerMin"), color: palette.charger, values: [...columns.boundaryLayerMin] },
      ],
    },
    {
      description: descriptions.wind,
      format: (value: number) => `${i18n.number(value, 1)} m/s`,
      lines: [{ label: t("airLineWind"), color: palette.flow, values: [...columns.windMean] }],
    },
  ];
  return (
    <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>
      {charts.map((chart) => (
        <div key={chart.description} className={tall ? styles.chartMedium : styles.chartSmall}>
          <Lines labels={labels} ink={ink} grid={grid} points={false} {...chart} />
        </div>
      ))}
    </Suspense>
  );
}

/** the worst winter week with the weeks either side: PM2.5, temperature, boundary layer and wind */
export function EpisodeCharts({
  episode,
  city,
  theme,
  tall,
}: {
  episode: AirEpisode;
  city: string;
  theme: Theme;
  tall?: boolean;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  // the worst day carries a dot, so the sentence above it can be found on the line
  const worst = worstDay(episode);
  return (
    <>
      <p className={styles.muted}>{t("airEpisodeLead", { mean: i18n.number(episode.peakMean, 1) })}</p>
      <DayCharts
        columns={{ ...episode, particles: episode.pm25 }}
        particleLine={t("airLinePm25")}
        descriptions={{
          particles: t("airEpisodePm25", { city }),
          temperature: t("airEpisodeTemperature", { city }),
          layer: t("airEpisodeLayer", { city }),
          wind: t("airEpisodeWind", { city }),
        }}
        {...(worst ? { mark: worst.index } : {})}
        theme={theme}
        tall={tall}
      />
    </>
  );
}

/** The particle line's name: PM2.5, or PM10 standing in for it. */
export const recentLine = (i18n: I18n, recent: AirRecent): string =>
  i18n.t(recent.pollutant === "pm25" ? "airLinePm25" : "airLinePm10");

/**
 * The last twelve months, every day: the particles (PM2.5, or PM10 when the city has no current PM2.5, said
 * so), the temperature, the boundary layer and the wind; how far each reaches, and from when the particles are
 * unverified.
 */
export function RecentCharts({
  recent,
  city,
  theme,
  tall,
}: {
  recent: AirRecent;
  city: string;
  theme: Theme;
  tall?: boolean;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const date = (day: string | null) => (day === null ? "–" : i18n.date(`${day}T12:00:00Z`));
  const pollutant = recent.pollutant === "pm25" ? "PM2.5" : "PM10";
  return (
    <>
      <p className={styles.muted}>
        {t("airRecentLead", {
          pollutant,
          measured: date(recent.measuredThrough),
          weather: date(recent.weatherThrough),
        })}
      </p>
      {recent.pollutant === "pm10" && <p className={styles.muted}>{t("airRecentPm10", { city })}</p>}
      {recent.unverifiedFrom !== null && (
        <p className={styles.muted}>{t("airRecentUnverified", { from: date(recent.unverifiedFrom) })}</p>
      )}
      <DayCharts
        columns={{ ...recent, particles: recent.values }}
        particleLine={recentLine(i18n, recent)}
        descriptions={{
          particles: t("airRecentParticles", { pollutant, city }),
          temperature: t("airRecentTemperature", { city }),
          layer: t("airRecentLayer", { city }),
          wind: t("airRecentWind", { city }),
        }}
        theme={theme}
        tall={tall}
      />
    </>
  );
}

/** what the figures cannot say, and where they come from (each source once, for one city or two) */
export function AirNotes({ cities }: { cities: readonly AirPatterns[] }) {
  const { t, lang } = useI18n();
  // the EU's footnote wherever Kosovo is named (Faza AX; Z4b): here, under a city in Kosovo
  const kosovo = cities.some((patterns) => patterns.city.country === "XK");
  const sources = [
    ...new Map(cities.flatMap((patterns) => patterns.sources).map((source) => [source.url, source])).values(),
  ];
  return (
    <>
      <p className={styles.note}>{t("airNotCause")}</p>
      <p className={styles.note}>{t("airOnePoint")}</p>
      <p className={styles.note}>{t("airWintersWeather")}</p>
      <p className={styles.note}>
        {t("airSources")}{" "}
        {sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 && " · "}
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.name}
            </a>
            {source.license && ` (${source.license})`}
          </span>
        ))}
      </p>
      {kosovo && <p className={styles.note}>{KOSOVO_NOTE[lang]}</p>}
    </>
  );
}
