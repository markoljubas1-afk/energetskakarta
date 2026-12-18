/**
 * The air page (Faza Z, Z3b): a city's winter air on a page of its own, wider than the air bar. Only in a build
 * with the air feature (App.tsx loads it behind `__FEATURE_AIR__`), so until the owner publishes it (Z5) it is
 * seen only on preview addresses.
 *
 * The cities are the ones `air/now.json` lists; each city's figures come from its `air/<city>/patterns.json`,
 * drawn with the same pieces as the bar's "Winters" tab (air/sections.tsx). The city is in the address
 * ("grad="), so a link opens the same city; an unknown one falls back to the first.
 */
import type { ReactNode } from "react";

import { useAsync } from "../app/useAsync";
import { loadAirNow, type AirNowLoad } from "../data/air";
import type { AirPatterns } from "../data/airPatterns";
import { useI18n } from "../i18n";
import type { Theme } from "../map/palette";
import type { AppState } from "../state/url";
import {
  AirIntro,
  AirNotes,
  EpisodeCharts,
  episodeTitle,
  MonthsChart,
  RegimeGrid,
  StepLegend,
  useAirPatterns,
  WeekTable,
  WindGrid,
  WintersTable,
} from "./sections";
import styles from "./AirView.module.css";

interface Props {
  dataBaseUrl: URL;
  /** the city the address asks for; null or unknown: the first */
  city: string | null;
  setState: (update: (state: AppState) => AppState) => void;
  theme: Theme;
}

export default function AirView({ dataBaseUrl, city, setState, theme }: Props) {
  const { t } = useI18n();
  const [cities, retry] = useAsync<AirNowLoad>(`air-now:${dataBaseUrl.href}`, (signal) =>
    loadAirNow(dataBaseUrl, signal),
  );

  let body: ReactNode;
  if (!cities || cities.status === "loading") {
    body = (
      <p className={styles.muted} role="status">
        {t("loadingData")}
      </p>
    );
  } else if (cities.status === "error" || cities.value.kind === "none") {
    body = (
      <p className={styles.muted} role="alert">
        {cities.status === "error" ? t("airPageFailed") : t("airPageNone")}{" "}
        {cities.status === "error" && (
          <button type="button" className={styles.link} onClick={retry}>
            {t("retry")}
          </button>
        )}
      </p>
    );
  } else {
    const list = cities.value.air.cities;
    const chosen = list.find((entry) => entry.id === city) ?? list[0];
    body = chosen ? (
      <>
        <div className={styles.cities} role="group" aria-label={t("airPageCity")}>
          {list.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={entry.id === chosen.id}
              onClick={() => {
                setState((s) => ({ ...s, airCity: entry.id }));
              }}
            >
              {entry.name}
            </button>
          ))}
        </div>
        <CityAir key={chosen.id} city={chosen.id} dataBaseUrl={dataBaseUrl} theme={theme} />
      </>
    ) : (
      <p className={styles.muted} role="alert">
        {t("airPageNone")}
      </p>
    );
  }

  return (
    <div className={styles.view}>
      <header className={styles.header}>
        <h2>{t("airPageTitle")}</h2>
        <p className={styles.intro}>{t("airPageIntro")}</p>
        <p className={styles.preview}>{t("airPagePreview")}</p>
      </header>
      {body}
    </div>
  );
}

function CityAir({ city, dataBaseUrl, theme }: { city: string; dataBaseUrl: URL; theme: Theme }) {
  const { t } = useI18n();
  const [state, retry] = useAirPatterns(dataBaseUrl, city);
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
  return <Analysis patterns={state.value.patterns} theme={theme} />;
}

/** a titled card of the page; its heading names it for a screen reader's list of regions */
function Card({
  id,
  title,
  wide,
  children,
}: {
  id: string;
  title: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={wide ? `${styles.card} ${styles.wide}` : styles.card} aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  );
}

function Analysis({ patterns, theme }: { patterns: AirPatterns; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <>
      <AirIntro patterns={patterns} />
      <div className={styles.cards}>
        <Card id="air-regimes" title={t("airRegimesTitle")}>
          <RegimeGrid patterns={patterns} theme={theme} />
          <StepLegend patterns={patterns} theme={theme} />
        </Card>
        <Card id="air-wind" title={t("airWindTitle")}>
          <WindGrid patterns={patterns} theme={theme} />
          <StepLegend patterns={patterns} theme={theme} />
        </Card>
        <Card id="air-months" title={t("airMonthsTitle")}>
          <MonthsChart patterns={patterns} theme={theme} tall />
        </Card>
        <Card id="air-winters" title={t("airWintersTitle")}>
          <WintersTable patterns={patterns} />
        </Card>
        <Card id="air-week" title={t("airWeekTitle")}>
          <WeekTable patterns={patterns} />
        </Card>
        {patterns.episode ? (
          <Card id="air-episode" title={episodeTitle(i18n, patterns.episode)} wide>
            <EpisodeCharts episode={patterns.episode} city={patterns.city.name} theme={theme} tall />
          </Card>
        ) : (
          <p className={styles.muted}>{t("airNoEpisode")}</p>
        )}
        <section className={`${styles.card} ${styles.wide}`} aria-label={t("airSources")}>
          <AirNotes patterns={patterns} />
        </section>
      </div>
    </>
  );
}
