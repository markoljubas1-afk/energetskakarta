/**
 * The air quality layer's bar (Faza Z, Z2): App.tsx loads this module when the layer is first switched on.
 *
 * What it shows: the index bands (the map's legend), each city with its colour, and for the picked city the
 * newest hourly value of every sampling point with its band and hour, then the last seven days of those values
 * and of the boundary layer height on one time axis. The list and the newest values come from the summary the
 * layer loads; a city's seven days are fetched when the city is picked („Satna datoteka zraka”, tasks/todo.md). What it says plainly: the data is EEA's up-to-date data,
 * not yet verified; a point on the map is the city centre, and a station is not the city's average; the weather
 * is a model (NOAA GFS through Open-Meteo), not a measurement.
 */
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { lazy, Suspense, useId, useState, type KeyboardEvent, type ReactNode } from "react";

import { useAsync, type AsyncState } from "../app/useAsync";
import { useMediaQuery } from "../app/useMediaQuery";
import type { OverlayLoad } from "../app/useOverlay";
import {
  cityNow,
  EAQI_BANDS,
  hourStart,
  loadAirWeek,
  pointName,
  type AirCity,
  type AirNow,
  type AirSource,
  type AirWeek,
  type EaqiBand,
} from "../data/air";
import { cityGroups, HOME_COUNTRY, worstBand } from "../air/cityGroups";
import { useI18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import styles from "./AirBar.module.css";

const Lines = lazy(() => import("../energy/charts").then((m) => ({ default: m.LinesChart })));
// the winter patterns (Z3): loaded when the tab is first opened
const Winters = lazy(() => import("./AirWinters"));

type Tab = "now" | "winters";
const TABS: readonly Tab[] = ["now", "winters"];

export type AirBarLoad = OverlayLoad<{ air: AirNow; loadedAt: Date }>;

interface Props {
  data: AsyncState<AirBarLoad> | null;
  theme: Theme;
  /** the city picked on the map or in the bar; null: none */
  selected: string | null;
  onSelect: (id: string | null) => void;
  onRetry: () => void;
  /** switches the layer off */
  onClose: () => void;
  /** where the published data lives (the winter patterns are read from there) */
  dataBaseUrl: URL;
  /** opens the air page at a city (Z3b) */
  onOpenPage: (city: string) => void;
}

const BAND_KEYS = {
  good: "airBand_good",
  fair: "airBand_fair",
  moderate: "airBand_moderate",
  poor: "airBand_poor",
  veryPoor: "airBand_veryPoor",
  extremelyPoor: "airBand_extremelyPoor",
} as const satisfies Record<EaqiBand, string>;

const POLLUTANT_NAMES = { pm25: "PM2.5", pm10: "PM10", no2: "NO₂" } as const;
/** how each source of the hourly series is named next to them: names, the same in both languages */
const SOURCE_NAMES = {
  eea: "EEA",
  iszz: "iszz.azo.hr",
  openaq: "OpenAQ",
} as const satisfies Record<AirSource, string>;

export function AirBar({
  data,
  theme,
  selected,
  onSelect,
  onRetry,
  onClose,
  dataBaseUrl,
  onOpenPage,
}: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  // the tab stays when another city is picked: comparing two cities' winters is one click
  const [tab, setTab] = useState<Tab>("now");
  // the countries shown open: Croatia from the start, and the country of a city once it is picked (on the map
  // too); the reader folds and unfolds the rest
  // on a phone every country starts folded: the open list would leave the map above it a strip. A city picked
  // on the map still opens its country (below)
  const phone = useMediaQuery("(max-width: 720px)");
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(phone ? [] : [HOME_COUNTRY]));
  const [opened, setOpened] = useState<string | null>(null);
  const head = (
    <div className={styles.head}>
      <h2>{t("airTitle")}</h2>
      <button type="button" className={styles.close} onClick={onClose} aria-label={t("airClose")}>
        <X size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
  if (!data || data.status === "loading") {
    return (
      <section className={styles.bar} aria-label={t("airTitle")}>
        {head}
        <p className={styles.muted} role="status">
          {t("loadingData")}
        </p>
      </section>
    );
  }
  if (data.status === "error" || data.value.kind === "none") {
    return (
      <section className={styles.bar} aria-label={t("airTitle")}>
        {head}
        <p className={styles.muted} role="alert">
          {data.status === "error" ? t("airFailed") : t("airNone")}{" "}
          {data.status === "error" && (
            <button type="button" className={styles.link} onClick={onRetry}>
              {t("retry")}
            </button>
          )}
        </p>
      </section>
    );
  }
  const { air, loadedAt } = data.value;
  const bandName = (band: EaqiBand | null) => (band ? t(BAND_KEYS[band]) : t("airBand_none"));
  const swatch = (band: EaqiBand | null) => (
    <i
      className={styles.swatch}
      style={{ background: band ? palette.air.bands[band] : palette.air.none, borderColor: palette.air.ring }}
      aria-hidden="true"
    />
  );
  const city = air.cities.find((candidate) => candidate.id === selected) ?? null;
  // a newly picked city opens its country, once: the reader may fold it again while the city stays picked
  if (city && city.id !== opened) {
    setOpened(city.id);
    if (!open.has(city.country)) setOpen(new Set([...open, city.country]));
  }
  const groups = cityGroups(air.cities, i18n);
  // a city with no hourly measurements has no "now": its card shows its winters, whichever tab was open; a
  // town with hourly data only has no winters, and its card shows its hours. One with neither (the second
  // source did not answer) says so and opens nothing
  const hourly = city === null || city.series.length > 0;
  const winters = city === null || city.winters;
  const shownTab: Tab = !hourly && winters ? "winters" : hourly && !winters ? "now" : tab;

  return (
    <section className={styles.bar} aria-label={t("airTitle")}>
      {head}
      <ul className={styles.legend} aria-label={t("airBands")}>
        {EAQI_BANDS.map((band) => (
          <li key={band}>
            {swatch(band)}
            <span>{bandName(band)}</span>
          </li>
        ))}
        <li>
          {swatch(null)}
          <span>{bandName(null)}</span>
        </li>
      </ul>
      <ul className={styles.countries}>
        {groups.map((group) => {
          const shown = open.has(group.country);
          const nows = group.cities.map((candidate) => ({
            candidate,
            now: cityNow(candidate, loadedAt),
          }));
          return (
            <li key={group.country} className={shown ? styles.openCountry : undefined}>
              <button
                type="button"
                className={styles.country}
                aria-expanded={shown}
                onClick={() => {
                  const next = new Set(open);
                  if (shown) next.delete(group.country);
                  else next.add(group.country);
                  setOpen(next);
                }}
              >
                {shown ? (
                  <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
                <strong>{group.name}</strong>
                <span className={styles.count}>{i18n.number(group.cities.length)}</span>
                {/* folded, the country still shows each city's colour, and says the worst of them in words */}
                {!shown && (
                  <>
                    <span className={styles.dots}>
                      {nows.map(({ candidate, now }) => (
                        <span key={candidate.id}>
                          {now.hourly ? swatch(now.band) : <i className={styles.ring} aria-hidden="true" />}
                        </span>
                      ))}
                    </span>
                    <span className={styles.hidden}>
                      {t("airGroupWorst", { band: bandName(worstBand(nows.map(({ now }) => now.band))) })}
                    </span>
                  </>
                )}
              </button>
              {shown && (
                <ul className={styles.cities}>
                  {nows.map(({ candidate, now }) => (
                    <li key={candidate.id}>
                      <button
                        type="button"
                        className={styles.city}
                        aria-pressed={candidate.id === selected}
                        onClick={() => {
                          onSelect(candidate.id === selected ? null : candidate.id);
                        }}
                      >
                        {now.hourly ? swatch(now.band) : <i className={styles.ring} aria-hidden="true" />}
                        <strong>{candidate.name}</strong>
                        {/* cities measure different things: the pollutant that gave the colour is said with it.
                            A city with nothing hourly says so, rather than read as a reading that is late */}
                        <span>
                          {!now.hourly
                            ? t("airNoHourly")
                            : now.by
                              ? `${bandName(now.band)} (${POLLUTANT_NAMES[now.by]})`
                              : bandName(now.band)}
                        </span>
                        {now.latest && (
                          <span className={styles.muted}>{i18n.dateTime(now.latest.toISOString())}</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {/* about the list itself, so it stands whichever city and tab are open */}
      <p className={styles.note}>{t("airMixed")}</p>
      {city ? (
        <div className={styles.card}>
          <h3>{city.name}</h3>
          <CityTabs tab={shownTab} onTab={setTab} hourly={hourly} winters={winters}>
            {!hourly && winters && <p className={styles.muted}>{t("airNoHourlyText")}</p>}
            {hourly && !winters && <p className={styles.muted}>{t("airNoWintersText")}</p>}
            {!hourly && !winters ? (
              <p className={styles.muted}>{t("airNoDataText")}</p>
            ) : shownTab === "now" ? (
              <CityNow
                city={city}
                loadedAt={loadedAt}
                theme={theme}
                bandName={bandName}
                dataBaseUrl={dataBaseUrl}
              />
            ) : (
              <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>
                <Winters city={city} dataBaseUrl={dataBaseUrl} theme={theme} />
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => {
                    onOpenPage(city.id);
                  }}
                >
                  {t("airOpenPage")}
                </button>
              </Suspense>
            )}
          </CityTabs>
        </div>
      ) : (
        <p className={styles.muted}>{t("airPick")}</p>
      )}
      {/* what the hourly data is and where it comes from; the winters tab names its own (validated, ERA5) */}
      {(!city || shownTab === "now") && (
        <>
          <p className={styles.note}>{t("airUnverified")}</p>
          <p className={styles.note}>{t("airWhere")}</p>
          <p className={styles.note}>
            {t("airSources")}{" "}
            {air.sources.map((source, index) => (
              <span key={source.url}>
                {index > 0 && " · "}
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.name}
                </a>
                {source.license && ` (${source.license})`}
              </span>
            ))}
          </p>
        </>
      )}
    </section>
  );
}

function CityTabs({
  tab,
  onTab,
  hourly,
  winters,
  children,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  /** false: the city has nothing hourly, so "now" is there but cannot be opened */
  hourly: boolean;
  /** false: a town with hourly data only, so "winters" is there but cannot be opened */
  winters: boolean;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const id = useId();
  const names = { now: t("airTabNow"), winters: t("airTabWinters") } as const satisfies Record<Tab, string>;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (!hourly || !winters || (event.key !== "ArrowRight" && event.key !== "ArrowLeft")) return;
    const next = TABS[(TABS.indexOf(tab) + 1) % TABS.length] ?? "now";
    onTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };
  return (
    <>
      <div role="tablist" aria-label={t("airTabs")} className={styles.tabs}>
        {TABS.map((candidate) => (
          <button
            key={candidate}
            id={`${id}-tab-${candidate}`}
            type="button"
            role="tab"
            aria-selected={candidate === tab}
            aria-controls={`${id}-panel`}
            tabIndex={candidate === tab ? 0 : -1}
            disabled={candidate === "now" ? !hourly : !winters}
            className={styles.tab}
            onClick={() => {
              onTab(candidate);
            }}
            onKeyDown={onKeyDown}
          >
            {names[candidate]}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`}>
        {children}
      </div>
    </>
  );
}

function CityNow({
  city,
  loadedAt,
  theme,
  bandName,
  dataBaseUrl,
}: {
  city: AirCity;
  loadedAt: Date;
  theme: Theme;
  bandName: (band: EaqiBand | null) => string;
  dataBaseUrl: URL;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  const now = cityNow(city, loadedAt);
  // the hour a value ends, without the year: values are from the last week, and the bar must fit a phone
  const dayHour = new Intl.DateTimeFormat(i18n.locale, {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Zagreb",
  });
  // the city's seven days: asked for when the city is opened, never with the list
  const [week, retry] = useAsync<AirWeek>(
    city.series.length > 0 ? `air-week:${dataBaseUrl.href}:${city.id}` : null,
    (signal) => loadAirWeek(dataBaseUrl, city.id, signal),
  );

  return (
    <>
      {now.readings.length === 0 ? (
        <p className={styles.muted}>{t("airNoReadings")}</p>
      ) : (
        <table className={styles.readings}>
          <thead>
            <tr>
              <th scope="col">{t("airPoint")}</th>
              <th scope="col">{t("airValue")}</th>
              <th scope="col">{t("airBand")}</th>
              <th scope="col">{t("airHour")}</th>
            </tr>
          </thead>
          <tbody>
            {now.readings.map((reading) => (
              // one station of the second source gives several pollutants: the point alone is not a key
              <tr key={`${reading.samplingPoint}:${reading.pollutant}`} data-fresh={reading.fresh}>
                <th scope="row">
                  {POLLUTANT_NAMES[reading.pollutant]}{" "}
                  {/* the place and where its figures come from: two sources stand side by side, never merged */}
                  <span className={styles.point}>
                    {pointName(reading)} · {SOURCE_NAMES[reading.source]}
                  </span>
                </th>
                <td>{`${i18n.number(reading.value, 1)} µg/m³`}</td>
                <td>
                  <i
                    className={styles.swatch}
                    style={{ background: palette.air.bands[reading.band], borderColor: palette.air.ring }}
                    aria-hidden="true"
                  />{" "}
                  {bandName(reading.band)}
                </td>
                <td>
                  <time
                    dateTime={reading.hourEnd.toISOString()}
                    title={i18n.dateTime(reading.hourEnd.toISOString())}
                  >
                    {dayHour.format(reading.hourEnd)}
                  </time>
                  {!reading.fresh && <span className={styles.stale}> · {t("airStale")}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!city.series.some((series) => series.pollutant === "pm25") && (
        <p className={styles.muted}>{t("airNoPm25")}</p>
      )}
      {/* the week keeps its place while it is on its way, so what stands under it does not jump (#222) */}
      {week && week.status !== "ready" && (
        <div className={styles.weekHold}>
          {week.status === "loading" ? (
            <p className={styles.muted} role="status">
              {t("loadingData")}
            </p>
          ) : (
            <p className={styles.muted} role="alert">
              {t("airWeekFailed")}{" "}
              <button type="button" className={styles.link} onClick={retry}>
                {t("retry")}
              </button>
            </p>
          )}
        </div>
      )}
      {week?.status === "ready" && <CityWeek week={week.value} name={city.name} theme={theme} />}
      <p className={styles.note}>{t("airWeatherModel")}</p>
    </>
  );
}

/** The last seven days of one city: the weather at the newest hour in words, then three charts on one time axis. */
function CityWeek({ week, name, theme }: { week: AirWeek; name: string; theme: Theme }) {
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  const { city } = week;
  const ink = palette.labelText;
  const grid = theme === "dark" ? "rgba(163,174,184,0.18)" : "rgba(94,106,117,0.16)";
  const lineColours = [palette.flow, palette.gas, palette.charger, palette.traveller];
  // the axis is the end of each hour, as the hour is read ("20:00" is the mean from 19:00 to 20:00)
  const hourLabel = new Intl.DateTimeFormat(i18n.locale, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Zagreb",
  });
  const labels = Array.from({ length: week.hours }, (_, index) =>
    hourLabel.format(hourStart(week, index + 1)),
  );
  const lastWeather = city.weather.temperature.findLastIndex((value) => value !== null);

  return (
    <>
      {lastWeather !== -1 && (
        <p className={styles.muted}>
          {t("airWeatherNow", {
            time: i18n.dateTime(hourStart(week, lastWeather + 1).toISOString()),
            temperature: i18n.number(city.weather.temperature[lastWeather] ?? 0, 1),
            wind: i18n.number(city.weather.wind[lastWeather] ?? 0, 1),
            layer:
              city.weather.boundaryLayer[lastWeather] == null
                ? "–"
                : i18n.number(city.weather.boundaryLayer[lastWeather] ?? 0),
          })}
        </p>
      )}
      <Suspense fallback={<div className={styles.weekHold} />}>
        <div className={styles.chart}>
          <Lines
            labels={labels}
            lines={city.series.map((series, index) => ({
              label: `${POLLUTANT_NAMES[series.pollutant]} ${pointName(series)}`,
              color: lineColours[index % lineColours.length] ?? palette.flow,
              values: series.values,
            }))}
            description={t("airChartAir", { city: name })}
            format={(value) => `${i18n.number(value, 1)} µg/m³`}
            ink={ink}
            grid={grid}
            points={false}
          />
        </div>
        <div className={styles.chart}>
          <Lines
            labels={labels}
            lines={[
              { label: t("airLayerLine"), color: palette.traveller, values: city.weather.boundaryLayer },
            ]}
            description={t("airChartLayer", { city: name })}
            format={(value) => `${i18n.number(value)} m`}
            ink={ink}
            grid={grid}
            points={false}
          />
        </div>
        {/* the wind of the same hours, on a chart of its own (never two scales on one): a lull and bad air
            then read one under the other; an hour without a figure is a gap, not a zero */}
        <div className={styles.chart}>
          <Lines
            labels={labels}
            lines={[{ label: t("airWindLine"), color: palette.flow, values: city.weather.wind }]}
            description={t("airChartWind", { city: name })}
            format={(value) => `${i18n.number(value, 1)} m/s`}
            ink={ink}
            grid={grid}
            points={false}
          />
        </div>
      </Suspense>
    </>
  );
}
