/**
 * The storage analysis (S-2): for one country, how full its storage is today against the same day last
 * year, how fast it is being drawn down against a year ago, and this gas year laid over the last. Read
 * only when the analysis is opened (`gas/storage-days.json`); Chart.js arrives with it.
 */
import { lazy, Suspense, useMemo, useRef, useState } from "react";

import type { AsyncState } from "../app/useAsync";
import {
  compare,
  monthEnds,
  SEASON_DAYS,
  seasons,
  storageCountries,
  type StorageDaysLoad,
} from "../data/storageDays";
import { useI18n, type I18n } from "../i18n";
import type { Theme } from "../map/palette";
import { ChartShare } from "../share/ChartShare";
import styles from "./GasStorageBar.module.css";

const Lines = lazy(() => import("../energy/charts").then((m) => ({ default: m.LinesChart })));

/** The country shown first. */
const HOME = "HR";
/** the current season stands out; last year's is a quiet grey behind it */
const CURRENT_COLOR = "#2F7FB8";
const PREVIOUS_COLOR = "#9AA6B2";

interface Props {
  data: AsyncState<StorageDaysLoad> | null;
  theme: Theme;
  onRetry: () => void;
}

/** "povlači se 38 GWh/dan", "utiskuje se 12 GWh/dan" or "bez neto promjene" for a week's average. */
function draw(value: number | null, i18n: I18n): string {
  const { t } = i18n;
  if (value === null) return t("storageAnalysisNoFigure");
  if (Math.abs(value) < 0.05) return t("storageSteady");
  return value > 0
    ? t("storageWithdrawing", { value: i18n.number(value, 1) })
    : t("storageInjecting", { value: i18n.number(-value, 1) });
}

/** "2026./27." for the gas year starting 1 October 2026. */
function seasonName(start: string, i18n: I18n): string {
  const year = Number(start.slice(0, 4));
  return i18n.t("storageAnalysisSeason", {
    from: String(year),
    to: String((year + 1) % 100).padStart(2, "0"),
  });
}

/** "2. 12." / "2 Dec" for a "MM-DD" of the season. */
function dayLabel(monthDay: string, i18n: I18n): string {
  const [month = 1, day = 1] = monthDay.split("-").map(Number);
  return new Intl.DateTimeFormat(i18n.locale, {
    day: "numeric",
    month: i18n.lang === "hr" ? "numeric" : "short",
  }).format(new Date(Date.UTC(2001, month - 1, day)));
}

export function GasStorageAnalysis({ data, theme, onRetry }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const [picked, setPicked] = useState<string | null>(null);
  const chartBox = useRef<HTMLDivElement>(null);
  const storage = data?.status === "ready" && data.value.kind === "ready" ? data.value.storage : null;
  const countries = useMemo(() => (storage ? storageCountries(storage, HOME) : []), [storage]);
  const country = picked !== null && countries.includes(picked) ? picked : (countries[0] ?? HOME);
  const found = useMemo(() => {
    if (!storage) return null;
    const comparison = compare(storage, country);
    const both = seasons(storage, country);
    return comparison && both ? { comparison, both, months: monthEnds(both, comparison.day) } : null;
  }, [storage, country]);
  const labels = useMemo(() => SEASON_DAYS.map((day) => dayLabel(day, i18n)), [i18n]);

  if (data === null || data.status === "loading") {
    return (
      <p className={styles.note} role="status">
        {t("loadingData")}
      </p>
    );
  }
  if (data.status === "error") {
    return (
      <p className={styles.note} role="alert">
        {t("storageAnalysisFailed")}{" "}
        <button type="button" className={styles.link} onClick={onRetry}>
          {t("retry")}
        </button>
      </p>
    );
  }
  if (!storage || !found) {
    return <p className={styles.note}>{t("storageAnalysisNone")}</p>;
  }
  const { comparison, both, months } = found;
  const current = seasonName(both.current, i18n);
  const previous = seasonName(both.previous, i18n);
  const percent = (value: number | null): string =>
    value === null ? t("storageAnalysisNoFigure") : `${i18n.number(value, 1)} %`;
  const ink = theme === "dark" ? "#E4E8EC" : "#1E262E";
  const grid = theme === "dark" ? "rgba(163,174,184,0.18)" : "rgba(94,106,117,0.16)";
  const lines = [
    { label: current, color: CURRENT_COLOR, values: both.currentFull },
    { label: previous, color: PREVIOUS_COLOR, values: both.previousFull },
  ];

  return (
    <div className={styles.analysis}>
      <div className={styles.analysisHead}>
        <div className={styles.chips} role="group" aria-label={t("storageAnalysisCountry")}>
          {countries.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === country}
              onClick={() => {
                setPicked(code);
              }}
            >
              {i18n.country(code)}
            </button>
          ))}
        </div>
        <ChartShare
          title={`${t("storageAnalysisTitle")}: ${i18n.country(country)}`}
          subtitle={`${current} · ${previous}`}
          sources={[storage.attribution]}
          dataDate={storage.generatedAt}
          sourceLine={t("chartSourceLine", {
            source: storage.attribution,
            date: i18n.date(comparison.day),
            site: window.location.host,
          })}
          table={() => ({
            header: [t("storageAnalysisDay"), `${current} (%)`, `${previous} (%)`],
            rows: SEASON_DAYS.map((day, index) => [
              day,
              both.currentFull[index] ?? null,
              both.previousFull[index] ?? null,
            ]),
          })}
          canvas={() => chartBox.current?.querySelector("canvas") ?? null}
          placement="above"
        />
      </div>
      <dl className={styles.figures}>
        <div>
          <dt>{t("storageAnalysisToday", { date: i18n.date(comparison.day) })}</dt>
          <dd>
            {percent(comparison.full)}
            {comparison.estimated && ` · ${t("storageEstimated")}`}
          </dd>
        </div>
        <div>
          <dt>{t("storageAnalysisLastYear", { date: i18n.date(comparison.lastYearDay) })}</dt>
          <dd>{percent(comparison.lastYearFull)}</dd>
        </div>
        <div>
          <dt>{t("storageAnalysisDifference")}</dt>
          <dd>
            {comparison.difference === null
              ? t("storageAnalysisNoFigure")
              : t("storageAnalysisPoints", {
                  value: `${comparison.difference > 0 ? "+" : ""}${i18n.number(comparison.difference, 1)}`,
                })}
          </dd>
        </div>
        <div>
          <dt>{t("storageAnalysisDraw")}</dt>
          <dd>
            {t("storageAnalysisDrawValue", {
              now: draw(comparison.netDraw, i18n),
              before: draw(comparison.lastYearNetDraw, i18n),
            })}
          </dd>
        </div>
      </dl>
      <div className={styles.chart} ref={chartBox}>
        <Suspense fallback={<p className={styles.note}>{t("loadingData")}</p>}>
          <Lines
            labels={labels}
            lines={lines}
            description={t("storageAnalysisChart", { country: i18n.country(country), current, previous })}
            format={(value) => `${i18n.number(value)} %`}
            ink={ink}
            grid={grid}
            points={false}
            max={100}
          />
        </Suspense>
      </div>
      <details className={styles.others}>
        <summary>{t("storageAnalysisMonths")}</summary>
        <table className={styles.months}>
          <thead>
            <tr>
              <th scope="col">{t("storageAnalysisMonth")}</th>
              <th scope="col">{current}</th>
              <th scope="col">{previous}</th>
            </tr>
          </thead>
          <tbody>
            {months.map((row) => (
              <tr key={row.month}>
                <th scope="row">{i18n.months[Number(row.month) - 1]}</th>
                <td>{row.current === null ? "—" : `${i18n.number(row.current, 1)} %`}</td>
                <td>{row.previous === null ? "—" : `${i18n.number(row.previous, 1)} %`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className={styles.note}>
        {t("storageAnalysisNote")}{" "}
        <a href={storage.sourceUrl} target="_blank" rel="noopener noreferrer">
          {storage.attribution}
        </a>
        .
      </p>
    </div>
  );
}
