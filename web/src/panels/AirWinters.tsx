/**
 * The air bar's "Winters" tab (Faza Z, Z3): when a city's winter air is bad, from `air/<city>/patterns.json`.
 * Loaded only when the tab is opened. The pieces are shared with the air page (air/sections.tsx); this lays them
 * out in the narrow bar, under h4 headings.
 */
import { useMemo } from "react";

import {
  AirIntro,
  AirNotes,
  EpisodeCharts,
  episodeTitle,
  MonthsChart,
  RecentCharts,
  RegimeGrid,
  StepLegend,
  useAirPatterns,
  WeekTable,
  WindGrid,
  WintersTable,
} from "../air/sections";
import { episodeDay, type AirPatterns } from "../data/airPatterns";
import { useI18n } from "../i18n";
import type { Theme } from "../map/palette";
import styles from "./AirBar.module.css";

export { MEDIAN_EDGES, medianStep } from "../air/sections";

interface Props {
  city: { id: string; name: string };
  dataBaseUrl: URL;
  theme: Theme;
}

export default function AirWinters({ city, dataBaseUrl, theme }: Props) {
  const { t } = useI18n();
  const [state, retry] = useAirPatterns(dataBaseUrl, city.id);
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

function Winters({ patterns, theme }: { patterns: AirPatterns; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  // one city, as a stable list: the chart redraws when its list changes
  const one = useMemo(() => [patterns], [patterns]);
  return (
    <div className={styles.winters}>
      <AirIntro patterns={patterns} />

      {patterns.recent && (
        <>
          <h4>{t("airRecentTitle")}</h4>
          <RecentCharts recent={patterns.recent} city={patterns.city.name} theme={theme} />
        </>
      )}

      <h4>{t("airRegimesTitle")}</h4>
      <RegimeGrid patterns={patterns} theme={theme} />

      <h4>{t("airWindTitle")}</h4>
      <WindGrid patterns={patterns} theme={theme} />
      <StepLegend patterns={patterns} theme={theme} />

      <h4>{t("airMonthsTitle")}</h4>
      <p className={styles.muted}>
        {t("airMonthsPeriod", {
          years: t("airSubtitleYears", {
            from: patterns.basis.firstDay.slice(0, 4),
            to: patterns.basis.validatedThrough.slice(0, 4),
          }),
        })}
      </p>
      <MonthsChart cities={one} theme={theme} />

      <h4>{t("airWintersTitle")}</h4>
      <WintersTable patterns={patterns} />

      <h4>{t("airWeekTitle")}</h4>
      <WeekTable patterns={patterns} />

      {patterns.episode ? (
        <>
          <h4>{episodeTitle(i18n, patterns.episode)}</h4>
          <p className={styles.muted}>
            {t("airEpisodePeriod", {
              from: i18n.date(episodeDay(patterns.episode, 0).toISOString()),
              to: i18n.date(episodeDay(patterns.episode, patterns.episode.pm25.length - 1).toISOString()),
            })}
          </p>
          <EpisodeCharts episode={patterns.episode} city={patterns.city.name} theme={theme} />
        </>
      ) : (
        <p className={styles.muted}>{t("airNoEpisode")}</p>
      )}

      <AirNotes cities={one} />
    </div>
  );
}
