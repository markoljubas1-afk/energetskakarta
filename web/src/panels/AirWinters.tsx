/**
 * The air bar's "Winters" tab (Faza Z, Z3): when a city's winter air is bad, from `air/<city>/patterns.json`.
 * Loaded only when the tab is opened, and only in a build with the air feature (AirBar is behind
 * `__FEATURE_AIR__`).
 *
 * Every number comes from the pipeline (pipeline/src/energymap/air/patterns.py); this only lays them out:
 * - the weather grid: median daily PM2.5 by temperature and the day's highest boundary layer, and by wind;
 * - the months of the year; each winter; weekdays against weekends;
 * - the worst winter week with the weeks either side, one small chart per unit (never two scales on one chart).
 * A group with too few days has no figures in its type, so it can only be shown as "too few days".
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
  type Group,
} from "../data/airPatterns";
import { useI18n, type I18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import styles from "./AirBar.module.css";

const Lines = lazy(() => import("../energy/charts").then((m) => ({ default: m.LinesChart })));
const Bars = lazy(() => import("../energy/charts").then((m) => ({ default: m.StackedChart })));

/**
 * The medians' steps in µg/m³: fixed, so a colour means the same in every city and every winter. 25 is the
 * daily limit the file carries (`basis.dailyLimit`); the steps either side are round numbers.
 */
export const MEDIAN_EDGES = [15, 25, 35, 50] as const;

/** 0–4: which of the five steps a median falls in (an edge belongs to the step above it). */
export function medianStep(median: number): 0 | 1 | 2 | 3 | 4 {
  const index = MEDIAN_EDGES.findIndex((edge) => median < edge);
  return (index === -1 ? 4 : index) as 0 | 1 | 2 | 3 | 4;
}

interface Props {
  city: { id: string; name: string };
  dataBaseUrl: URL;
  theme: Theme;
}

export default function AirWinters({ city, dataBaseUrl, theme }: Props) {
  const { t } = useI18n();
  const [state, retry] = useAsync(`air-patterns:${dataBaseUrl.href}:${city.id}`, (signal) =>
    loadAirPatterns(dataBaseUrl, city.id, signal),
  );
  if (!state || state.status === "loading") {
    return (
      <p className={styles.muted} role="status">
        {t("loadingData")}
      </p>
    );
  }
  if (state.status === "error" || state.value.kind === "none") {
    return (
      <p className={styles.muted} role="alert">
        {state.status === "error" ? t("airWintersFailed") : t("airWintersNone")}{" "}
        {state.status === "error" && (
          <button type="button" className={styles.link} onClick={retry}>
            {t("retry")}
          </button>
        )}
      </p>
    );
  }
  return <Winters patterns={state.value.patterns} theme={theme} />;
}

/** "< 0 °C", "0–5 °C", "≥ 5 °C" from a pair of edges */
function bandNames(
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

function Winters({ patterns, theme }: { patterns: AirPatterns; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { basis } = patterns;
  const palette = PALETTES[theme];
  const ink = palette.labelText;
  const grid = theme === "dark" ? "rgba(163,174,184,0.18)" : "rgba(94,106,117,0.16)";
  const point = shortPoint(basis.samplingPoint);
  const temperatures = bandNames(i18n, basis.thresholds.temperatureMean, "°C");
  const layers = bandNames(i18n, basis.thresholds.boundaryLayerMax, "m");
  const winds = bandNames(i18n, basis.thresholds.windMean, "m/s");
  const micrograms = (value: number) => `${i18n.number(value, 1)} µg/m³`;
  const limit = i18n.number(basis.dailyLimit);
  // the chart redraws when these change, so they are built once per file and language
  const months = useMemo(
    () => ({
      labels: Array.from({ length: 12 }, (_, index) =>
        new Intl.DateTimeFormat(i18n.locale, { month: "short", timeZone: "UTC" }).format(
          Date.UTC(2001, index, 1),
        ),
      ),
      bars: [
        {
          label: t("airMonthsBar"),
          color: palette.air.medianSteps[2],
          values: patterns.months.map((group) => (hasStats(group) ? group.median : null)),
        },
      ],
      coverage: patterns.months.map(() => 1),
      // a month with too few days has no bar; its tooltip still says how many there were
      note: (index: number) => {
        const group = patterns.months[index];
        return group ? i18n.plural("airDays", group.days) : null;
      },
    }),
    [patterns, palette, t, i18n],
  );

  const cell = (group: Group, row: string, column: string) => {
    const days = i18n.plural("airDays", group.days);
    if (!hasStats(group)) {
      return (
        <td
          key={column}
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
      median: i18n.number(group.median, 1),
      p90: i18n.number(group.p90, 1),
      days,
    });
    return (
      <td
        key={column}
        className={styles.cell}
        style={{ background: palette.air.medianSteps[step], color: palette.air.medianInk[step] }}
        data-step={step}
        aria-label={label}
        title={label}
      >
        <span className={styles.cellValue}>{i18n.number(group.median, 1)}</span>
        <span className={styles.cellDays}>{days}</span>
      </td>
    );
  };

  const stepNames = [
    t("airBelow", { value: i18n.number(MEDIAN_EDGES[0]), unit: "" }).trim(),
    ...MEDIAN_EDGES.slice(1).map((edge, index) =>
      t("airBetween", {
        from: i18n.number(MEDIAN_EDGES[index] ?? 0),
        to: i18n.number(edge),
        unit: "",
      }).trim(),
    ),
    t("airAbove", { value: i18n.number(MEDIAN_EDGES[MEDIAN_EDGES.length - 1] ?? 0), unit: "" }).trim(),
  ];

  return (
    <div className={styles.winters}>
      <p className={styles.muted}>
        {t("airWintersIntro", {
          point,
          from: i18n.date(`${basis.firstDay}T12:00:00Z`),
          through: i18n.date(`${basis.validatedThrough}T12:00:00Z`),
        })}
      </p>

      <h4>{t("airRegimesTitle")}</h4>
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
                {row.map((group, column) => cell(group, rowName, layers[column] ?? ""))}
              </tr>
            );
          })}
        </tbody>
      </table>

      <h4>{t("airWindTitle")}</h4>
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
          <tr>{patterns.wind.map((group, index) => cell(group, t("airLineWind"), winds[index] ?? ""))}</tr>
        </tbody>
      </table>

      <ul className={styles.steps} aria-label={t("airStepsLegend")}>
        <li className={styles.stepsTitle}>{t("airStepsLegend")}</li>
        {stepNames.map((name, index) => (
          <li key={name}>
            <i
              className={styles.stepSwatch}
              style={{ background: palette.air.medianSteps[index as 0 | 1 | 2 | 3 | 4] }}
              aria-hidden="true"
            />
            {name}
          </li>
        ))}
      </ul>
      <p className={styles.note}>{t("airLimitNote", { limit })}</p>

      <h4>{t("airMonthsTitle")}</h4>
      <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>
        <div className={styles.chart}>
          <Bars
            {...months}
            description={t("airMonthsChart", { city: patterns.city.name })}
            format={micrograms}
            ink={ink}
            grid={grid}
          />
        </div>
      </Suspense>

      <h4>{t("airWintersTitle")}</h4>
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
                <th scope="row">{winter.season}</th>
                <td>{i18n.number(winter.days)}</td>
                <td>{hasStats(winter) ? i18n.number(winter.median, 1) : "–"}</td>
                <td>{hasStats(winter) ? i18n.number(winter.p90, 1) : "–"}</td>
                <td>{i18n.number(winter.daysOver)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>{t("airWinterPartial", { min: i18n.number(basis.minDays) })}</p>

      <h4>{t("airWeekTitle")}</h4>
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
                  {hasStats(group) ? i18n.number(group.median, 1) : t("airTooFew")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.note}>{t("airWeekNote")}</p>

      {patterns.episode ? (
        <Episode episode={patterns.episode} city={patterns.city.name} theme={theme} />
      ) : (
        <p className={styles.muted}>{t("airNoEpisode")}</p>
      )}

      <p className={styles.note}>{t("airNotCause")}</p>
      <p className={styles.note}>{t("airOnePoint")}</p>
      <p className={styles.note}>{t("airWintersWeather")}</p>
      <p className={styles.note}>
        {t("airSources")}{" "}
        {patterns.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 && " · "}
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.name}
            </a>
            {source.license && ` (${source.license})`}
          </span>
        ))}
      </p>
    </div>
  );
}

function Episode({ episode, city, theme }: { episode: AirEpisode; city: string; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  const ink = palette.labelText;
  const grid = theme === "dark" ? "rgba(163,174,184,0.18)" : "rgba(94,106,117,0.16)";
  const day = new Intl.DateTimeFormat(i18n.locale, { day: "numeric", month: "numeric", timeZone: "UTC" });
  const labels = episode.pm25.map((_, index) => day.format(episodeDay(episode, index)));
  const charts = [
    {
      description: t("airEpisodePm25", { city }),
      format: (value: number) => `${i18n.number(value, 1)} µg/m³`,
      lines: [{ label: t("airLinePm25"), color: palette.air.medianSteps[3], values: episode.pm25 }],
    },
    {
      description: t("airEpisodeTemperature", { city }),
      format: (value: number) => `${i18n.number(value, 1)} °C`,
      lines: [{ label: t("airLineTemperature"), color: palette.gas, values: episode.temperatureMean }],
    },
    {
      description: t("airEpisodeLayer", { city }),
      format: (value: number) => `${i18n.number(value)} m`,
      lines: [
        { label: t("airLineLayerMax"), color: palette.traveller, values: episode.boundaryLayerMax },
        { label: t("airLineLayerMin"), color: palette.charger, values: episode.boundaryLayerMin },
      ],
    },
    {
      description: t("airEpisodeWind", { city }),
      format: (value: number) => `${i18n.number(value, 1)} m/s`,
      lines: [{ label: t("airLineWind"), color: palette.flow, values: episode.windMean }],
    },
  ];
  return (
    <>
      <h4>{t("airEpisodeTitle", { from: i18n.date(`${episode.peakFirstDay}T12:00:00Z`) })}</h4>
      <p className={styles.muted}>{t("airEpisodeLead", { mean: i18n.number(episode.peakMean, 1) })}</p>
      <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>
        {charts.map((chart) => (
          <div key={chart.description} className={styles.chartSmall}>
            <Lines labels={labels} ink={ink} grid={grid} points={false} {...chart} />
          </div>
        ))}
      </Suspense>
    </>
  );
}
