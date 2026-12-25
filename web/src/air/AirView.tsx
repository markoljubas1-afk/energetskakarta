/**
 * The air page (Faza Z, Z3b): a city's winter air on a page of its own, wider than the air bar. App.tsx loads it
 * when the page is first opened.
 *
 * The cities are the ones the summary `air/now/index.json` lists; each city's figures come from its `air/<city>/patterns.json`,
 * drawn with the same pieces as the bar's "Winters" tab (air/sections.tsx). The city and the one it is compared
 * with are in the address ("grad=", "uz="), so a link opens the same comparison; an unknown city falls back to
 * the first, and an unknown or identical second city is left out.
 *
 * Every card is passed on the way the energy page's are (share/ChartShare.tsx): a link to it, a picture with
 * its title, source and link, its numbers as CSV and a citation. The weather grids are tables on the page and
 * are drawn on a canvas for their picture (air/gridPicture.ts).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useAsync } from "../app/useAsync";
import { loadAirNow, withWinters, type AirNowLoad } from "../data/air";
import { airCityName, localAirNow } from "../data/airCityNames";
import { loadAirPatterns, type AirPatterns } from "../data/airPatterns";
import { Segmented } from "../energy/Card";
import { useI18n, type I18n } from "../i18n";
import { PATHS } from "../seo/site";
import { PALETTES, type Theme } from "../map/palette";
import { ChartShare } from "../share/ChartShare";
import type { Table } from "../share/csv";
import { pictureTheme } from "../share/download";
import type { AppState } from "../state/url";
import { ExplainBody, Glossary, lidColours, lidWords, Terms } from "./Explain";
import type { TermId } from "./glossary";
import { GRID_SCALE, paintGrids } from "./gridPicture";
import { incompleteNote } from "./facts";
import { gridLegend, regimeBlocks, windBlocks } from "./gridSpecs";
import {
  AirIntro,
  AirNotes,
  EpisodeCharts,
  RecentCharts,
  episodeTitle,
  MonthsChart,
  RegimeGrid,
  StepLegend,
  useAirPatterns,
  WeekTable,
  WindGrid,
  WintersChart,
  WintersTable,
  type WinterMeasure,
} from "./sections";
import {
  episodeTable,
  recentTable,
  monthsTable,
  regimesTable,
  seasons,
  weekTable,
  windTable,
  wintersTable,
} from "./tables";
import { paintLid } from "./lidPicture";
import { cityGroups } from "./cityGroups";
import { CityPicker } from "./CityPicker";
import { paintStripes } from "./stripesPicture";
import { winterDaysTable, winterHeadline, type DayMeasure } from "./winterDays";
import { WinterStripes } from "./WinterStripes";
import { WHOLE_WINTER_SHARE } from "./facts";
import { medianStep } from "./steps";
import { winterGrid, winterGridTable, type GridCell } from "./winterGrid";
import { storyLeads, wholeWinters } from "./story";
import styles from "./AirView.module.css";

interface Props {
  dataBaseUrl: URL;
  /** the city the address asks for; null or unknown: the first */
  city: string | null;
  /** the city to compare with; null, unknown or the same: none */
  vs: string | null;
  setState: (update: (state: AppState) => AppState) => void;
  theme: Theme;
  /** opens the picture "winter in three figures" on a city; absent: the page offers none */
  onWinterPicture?: (city: string) => void;
}

export default function AirView({ dataBaseUrl, city, vs, setState, theme, onWinterPicture }: Props) {
  const i18n = useI18n();
  const { t, lang } = i18n;
  const [cities, retry] = useAsync<AirNowLoad>(`air-now:${dataBaseUrl.href}:${lang}`, async (signal) =>
    localAirNow(await loadAirNow(dataBaseUrl, signal), lang),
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
    // a town with hourly data only has no winters to show: it is on the map, not on this page
    const list = withWinters(cities.value.air.cities);
    const chosen = list.find((entry) => entry.id === city) ?? list[0];
    const second = list.find((entry) => entry.id === vs && entry.id !== chosen?.id) ?? null;
    // by country, as in the air bar
    const groups = cityGroups(list, i18n);
    body = chosen ? (
      <>
        <div className={styles.controls}>
          <CityPicker
            groups={groups}
            chosen={chosen}
            onPick={(id) => {
              // the city compared with cannot be the city itself
              setState((state) => ({
                ...state,
                airCity: id,
                airVs: state.airVs === id ? null : state.airVs,
              }));
            }}
          />
          {list.length > 1 && (
            <label className={styles.select}>
              {t("airCompare")}
              <select
                value={second?.id ?? ""}
                onChange={(event) => {
                  const next = event.target.value;
                  setState((s) => ({ ...s, airVs: next === "" ? null : next }));
                }}
              >
                <option value="">{t("airCompareNone")}</option>
                {groups.map((group) => {
                  const others = group.cities.filter((entry) => entry.id !== chosen.id);
                  return others.length > 0 ? (
                    <optgroup key={group.country} label={group.name}>
                      {others.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
              </select>
            </label>
          )}
        </div>
        <Cities
          key={`${chosen.id}:${second?.id ?? ""}`}
          main={chosen.id}
          vs={second?.id ?? null}
          dataBaseUrl={dataBaseUrl}
          theme={theme}
          {...(onWinterPicture ? { onWinterPicture } : {})}
        />
        <AllWinters cities={list} dataBaseUrl={dataBaseUrl} theme={theme} />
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
      </header>
      {body}
    </div>
  );
}

/**
 * Every city against every winter (air/winterGrid.ts). The other cities' files are fetched only once the
 * reader asks for the grid: a visitor who came for one city pays for one city. A city whose file is missing is
 * named under the grid; the others stay.
 */
function AllWinters({
  cities,
  dataBaseUrl,
  theme,
}: {
  cities: readonly { id: string; name: string }[];
  dataBaseUrl: URL;
  theme: Theme;
}) {
  const i18n = useI18n();
  const { t, lang } = i18n;
  const [asked, setAsked] = useState(false);
  const ids = cities.map((city) => city.id).join(",");
  const [loaded, retry] = useAsync(
    asked ? `air-grid:${dataBaseUrl.href}:${lang}:${ids}` : null,
    async (signal) => {
      const files = await Promise.all(cities.map((city) => loadAirPatterns(dataBaseUrl, city.id, signal)));
      const patterns: AirPatterns[] = [];
      const missing: string[] = [];
      files.forEach((file, index) => {
        const city = cities[index];
        if (!city) return;
        if (file.kind === "ready") {
          const own = file.patterns.city;
          patterns.push({ ...file.patterns, city: { ...own, name: airCityName(lang, own) } });
        } else missing.push(city.name);
      });
      return { patterns, missing };
    },
  );
  // the newest winters are the ones a reader came for, and the oldest columns are mostly empty: where the grid
  // is wider than its box (a phone), it opens scrolled to its newest end
  const box = useRef<HTMLDivElement>(null);
  const shown = loaded?.status === "ready";
  useEffect(() => {
    if (shown && box.current) box.current.scrollLeft = box.current.scrollWidth;
  }, [shown]);
  if (!asked || loaded?.status !== "ready") {
    return (
      <section className={`${styles.card} ${styles.gridCard}`} aria-labelledby="air-grid-title">
        <h3 id="air-grid-title">{t("airGridTitle")}</h3>
        <p className={styles.muted}>{t("airGridIntro")}</p>
        {!asked ? (
          <button
            type="button"
            className={styles.open}
            onClick={() => {
              setAsked(true);
            }}
          >
            {t("airGridOpen")}
          </button>
        ) : loaded?.status === "error" ? (
          <p className={styles.muted} role="alert">
            {t("airWintersFailed")}{" "}
            <button type="button" className={styles.link} onClick={retry}>
              {t("retry")}
            </button>
          </p>
        ) : (
          <p className={styles.muted} role="status">
            {t("loadingData")}
          </p>
        )}
      </section>
    );
  }
  const { patterns, missing } = loaded.value;
  const grid = winterGrid(patterns, i18n);
  const kit = makeKit(patterns, i18n);
  const palette = PALETTES[theme];
  const first = patterns[0];
  const cell = (city: string, season: string, value: GridCell, key: string): ReactNode => {
    if (value === null) {
      return <td key={key} aria-label={t("airGridCellNone", { city, season })} />;
    }
    const figure = value.median === null ? "" : i18n.number(value.median, 1);
    const text = value.partial ? `${figure}*` : figure;
    // a partial winter is not coloured: its figure is not one to compare
    const step = value.median === null || value.partial ? null : medianStep(value.median);
    return (
      <td
        key={key}
        aria-label={t("airGridCell", { city, season, value: text })}
        style={
          step === null
            ? undefined
            : { background: palette.air.medianSteps[step], color: palette.air.medianInk[step] }
        }
      >
        {text}
      </td>
    );
  };
  return (
    <div className={styles.gridCard}>
      <AirCard
        id="air-grid"
        title={t("airGridTitle")}
        subtitle={t("airSubtitleWinters", { from: grid.seasons[0] ?? "", to: grid.seasons.at(-1) ?? "" })}
        kit={kit}
        table={() => winterGridTable(grid, i18n)}
        note={t("airOnePoint")}
        noImage
        wide
      >
        <p className={styles.muted}>{t("airGridIntro")}</p>
        {/* wide on a phone: the box scrolls sideways and the city's name stays in view */}
        <div
          ref={box}
          className={styles.gridScroll}
          tabIndex={0}
          role="region"
          aria-label={t("airGridCaption")}
        >
          <table className={styles.grid} aria-label={t("airGridCaption")}>
            <thead>
              <tr>
                <th scope="col">{t("airPageCity")}</th>
                {grid.seasons.map((season) => (
                  <th key={season} scope="col" aria-label={season}>
                    {season.slice(2)}
                  </th>
                ))}
              </tr>
            </thead>
            {grid.groups.map((group) => (
              <tbody key={group.country}>
                <tr>
                  <th scope="colgroup" colSpan={grid.seasons.length + 1} className={styles.gridCountry}>
                    {group.name}
                  </th>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.name}</th>
                    {row.cells.map((value, index) => {
                      const season = grid.seasons[index] ?? "";
                      return cell(row.name, season, value, season);
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        {first && <StepLegend patterns={first} theme={theme} />}
        <p className={styles.muted}>{t("airGridNote", { share: i18n.number(WHOLE_WINTER_SHARE * 100) })}</p>
        {missing.length > 0 && (
          <p className={styles.muted} role="status">
            {t("airGridMissing", { list: missing.join(", ") })}
          </p>
        )}
      </AirCard>
    </div>
  );
}

/** Loads one or two cities' patterns; a second city that fails leaves the first one shown, with a note. */
function Cities({
  main,
  vs,
  dataBaseUrl,
  theme,
  onWinterPicture,
}: {
  main: string;
  vs: string | null;
  dataBaseUrl: URL;
  theme: Theme;
  onWinterPicture?: (city: string) => void;
}) {
  const { t } = useI18n();
  const [first, retry] = useAirPatterns(dataBaseUrl, main);
  const [second] = useAirPatterns(dataBaseUrl, vs);
  if (!first || first.status === "loading" || (vs !== null && (!second || second.status === "loading"))) {
    return (
      <p className={styles.muted} role="status">
        {t("loadingData")}
      </p>
    );
  }
  if (first.status === "error" || first.value.kind === "none") {
    return (
      <p className={styles.muted} role="alert">
        {first.status === "error" ? t("airWintersFailed") : t("airWintersNone")}{" "}
        {first.status === "error" && (
          <button type="button" className={styles.link} onClick={retry}>
            {t("retry")}
          </button>
        )}
      </p>
    );
  }
  const other = second?.status === "ready" && second.value.kind === "ready" ? second.value.patterns : null;
  return (
    <>
      {vs !== null && !other && (
        <p className={styles.muted} role="alert">
          {t("airCompareFailed")}
        </p>
      )}
      <Analysis
        main={first.value.patterns}
        other={other}
        theme={theme}
        {...(onWinterPicture ? { onWinterPicture } : {})}
      />
    </>
  );
}

/** what every card of a comparison shares: its cities, its words for them and its share kit */
interface Kit {
  cities: readonly AirPatterns[];
  names: string;
  sources: string[];
  dataDate: string;
  sourceLine: string;
}

function makeKit(cities: readonly AirPatterns[], i18n: I18n): Kit {
  const { t } = i18n;
  const sources = [...new Set(cities.flatMap((patterns) => patterns.sources.map((source) => source.name)))];
  // the newer file's date: the figures are as of then
  const dataDate =
    cities
      .map((patterns) => patterns.generatedAt)
      .sort()
      .at(-1) ?? "";
  const hourly = cities.filter((p) => p.basis.kind === "hourMean").map((p) => p.city.name);
  return {
    cities,
    names: cities.map((patterns) => patterns.city.name).join(t("airAnd")),
    sources,
    dataDate,
    sourceLine: [
      t("chartSourceLine", {
        source: sources.join("; "),
        date: dataDate ? i18n.date(dataDate) : "",
        site: window.location.host,
      }),
      // a picture of an hourly monitor's city says so, as the page does above its cards (Z4a)
      ...(hourly.length > 0 ? [t("airSourceHourMean", { cities: hourly.join(t("airAnd")) })] : []),
    ].join(" · "),
  };
}

/** "zime 2012/13–2025/26" across the cities shown */
function winterSpan(kit: Kit, i18n: I18n): string {
  const all = seasons(kit.cities);
  return i18n.t("airSubtitleWinters", { from: all[0] ?? "", to: all.at(-1) ?? "" });
}

/** "validirani dani 2012.–2025." across the cities shown */
function yearSpan(kit: Kit, i18n: I18n): string {
  const firsts = kit.cities.map((patterns) => patterns.basis.firstDay).sort();
  const lasts = kit.cities.map((patterns) => patterns.basis.validatedThrough).sort();
  return i18n.t("airSubtitleYears", {
    from: (firsts[0] ?? "").slice(0, 4),
    to: (lasts.at(-1) ?? "").slice(0, 4),
  });
}

/**
 * A titled card with its share menu. `picture` draws a canvas for the picture alone (the grids, the drawing);
 * without it the card's own chart is used. A card with only a table says `noImage`: its menu then offers no
 * picture, rather than one that cannot be made. `lead` is the card's finding
 * (air/story.ts): the page reads as a story from card to card, and the picture carries the finding too.
 */
function AirCard(props: {
  id: string;
  title: string;
  subtitle: string;
  kit: Kit;
  table?: () => Table;
  lead?: string | null;
  terms?: readonly TermId[];
  note?: string;
  picture?: () => HTMLCanvasElement;
  noImage?: boolean;
  wide?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { id, title, subtitle, kit, table, lead, terms, note, picture, noImage, wide, actions, children } =
    props;
  const ref = useRef<HTMLElement>(null);
  const shown = (): HTMLCanvasElement | null => ref.current?.querySelector("canvas") ?? null;
  const pictureNote = [lead, note]
    .filter((line) => line !== null && line !== undefined && line !== "")
    .join(" ");
  return (
    <section
      id={id}
      ref={ref}
      className={wide ? `${styles.card} ${styles.wide}` : styles.card}
      aria-labelledby={`${id}-title`}
    >
      <div className={styles.cardHead}>
        <h3 id={`${id}-title`}>{title}</h3>
        <div className={styles.cardActions}>
          {actions}
          <ChartShare
            title={title}
            subtitle={subtitle}
            anchor={id}
            sources={kit.sources}
            dataDate={kit.dataDate}
            sourceLine={kit.sourceLine}
            {...(table ? { table } : {})}
            note={pictureNote || null}
            {...(noImage ? {} : { canvas: picture ?? shown })}
            {...(picture ? { canvasScale: GRID_SCALE } : {})}
          />
        </div>
      </div>
      {lead && <p className={styles.lead}>{lead}</p>}
      {terms && terms.length > 0 && <Terms ids={terms} />}
      {children}
    </section>
  );
}

function Analysis({
  main,
  other,
  theme,
  onWinterPicture,
}: {
  main: AirPatterns;
  other: AirPatterns | null;
  theme: Theme;
  onWinterPicture?: (city: string) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const cities = useMemo(() => (other ? [main, other] : [main]), [main, other]);
  const kit = makeKit(cities, i18n);
  const leads = useMemo(() => storyLeads(cities, i18n), [cities, i18n]);
  const [measure, setMeasure] = useState<WinterMeasure>("median");
  const [dayMeasure, setDayMeasure] = useState<DayMeasure>("pm25");
  const two = cities.length > 1;
  const limit = i18n.number(main.basis.dailyLimit);
  const grids = (blocks: typeof regimeBlocks) => () =>
    paintGrids(
      blocks(cities, i18n, theme),
      gridLegend(i18n, theme),
      pictureTheme(document.documentElement),
      GRID_SCALE,
    );
  const drawing = () => {
    const look = pictureTheme(document.documentElement);
    return paintLid(lidWords(i18n), lidColours(theme, look), look, GRID_SCALE);
  };
  // the drawing's sources are the explanation's, not the measurements'
  const lidSources = ["ECMWF", "NOAA National Weather Service"];
  const lidKit: Kit = {
    ...kit,
    sources: lidSources,
    dataDate: "",
    sourceLine: t("airLidSourceLine", { source: lidSources.join("; "), site: window.location.host }),
  };

  return (
    <>
      {cities.map((patterns, index) => {
        // a file from before the days were published has none: the page then opens with its cards
        if (!patterns.winterDays?.length) return null;
        const id = index === 0 ? "air-days" : "air-days-2";
        const own = makeKit([patterns], i18n);
        return (
          <WinterStripes
            key={patterns.city.id}
            id={id}
            patterns={patterns}
            winters={patterns.winterDays}
            measure={dayMeasure}
            onMeasure={setDayMeasure}
            theme={theme}
            actions={
              <ChartShare
                title={t("airDaysTitle")}
                subtitle={`${own.names} · ${winterSpan(own, i18n)}`}
                anchor={id}
                sources={own.sources}
                dataDate={own.dataDate}
                sourceLine={own.sourceLine}
                table={() => winterDaysTable(patterns, i18n)}
                note={[
                  winterHeadline(patterns, i18n)?.concat("."),
                  t("airOnePoint"),
                  incompleteNote([patterns], i18n),
                ]
                  .filter(Boolean)
                  .join(" ")}
                canvas={() =>
                  paintStripes(
                    patterns,
                    dayMeasure,
                    i18n,
                    theme,
                    pictureTheme(document.documentElement),
                    GRID_SCALE,
                  )
                }
                canvasScale={GRID_SCALE}
              />
            }
          />
        );
      })}
      {cities.map((patterns) => (
        <div key={patterns.city.id}>
          {two && <strong className={styles.cityName}>{patterns.city.name}</strong>}
          <AirIntro patterns={patterns} />
          {/* the same winters as text a reader can cite; a city without a whole winter has no such page */}
          {wholeWinters(patterns).length > 0 && (
            <p className={styles.textPage}>
              <a href={PATHS[i18n.lang].airCity(patterns.city.id)}>{t("airTextPage")}</a>
            </p>
          )}
        </div>
      ))}
      <div className={styles.cards}>
        {main.recent && (
          <AirCard
            id="air-recent"
            title={t("airRecentTitle")}
            subtitle={main.city.name}
            kit={makeKit([main], i18n)}
            table={() => (main.recent ? recentTable(main.recent, i18n) : { header: [], rows: [] })}
            wide
          >
            <RecentCharts recent={main.recent} city={main.city.name} theme={theme} tall />
          </AirCard>
        )}

        <AirCard
          id="air-explain"
          title={t("airExplainTitle")}
          subtitle={t("airExplainLidTitle")}
          kit={lidKit}
          picture={drawing}
          wide
        >
          <ExplainBody theme={theme} dailyLimit={main.basis.dailyLimit} />
        </AirCard>

        <AirCard
          id="air-months"
          title={t("airMonthsTitle")}
          subtitle={`${kit.names} · ${yearSpan(kit, i18n)}`}
          kit={kit}
          table={() => monthsTable(cities, i18n)}
          lead={leads.months}
          terms={["median", "euLimits", "whoGuidelines"]}
          note={t("airOnePoint")}
        >
          <MonthsChart cities={cities} theme={theme} tall withLimit />
        </AirCard>

        <AirCard
          id="air-regimes"
          title={t("airRegimesTitle")}
          subtitle={`${kit.names} · ${winterSpan(kit, i18n)}`}
          kit={kit}
          table={() => regimesTable(cities, i18n)}
          lead={leads.regimes}
          terms={["layer", "inversion", "reanalysis"]}
          note={t("airNotCause")}
          picture={grids(regimeBlocks)}
        >
          {cities.map((patterns) => (
            <div key={patterns.city.id}>
              {two && <h4 className={styles.blockTitle}>{patterns.city.name}</h4>}
              <RegimeGrid patterns={patterns} theme={theme} />
            </div>
          ))}
          <StepLegend patterns={main} theme={theme} />
        </AirCard>

        <AirCard
          id="air-wind"
          title={t("airWindTitle")}
          subtitle={`${kit.names} · ${winterSpan(kit, i18n)}`}
          kit={kit}
          table={() => windTable(cities, i18n)}
          lead={leads.wind}
          note={t("airNotCause")}
          picture={grids(windBlocks)}
        >
          {cities.map((patterns) => (
            <div key={patterns.city.id}>
              {two && <h4 className={styles.blockTitle}>{patterns.city.name}</h4>}
              <WindGrid patterns={patterns} theme={theme} />
            </div>
          ))}
          <StepLegend patterns={main} theme={theme} />
        </AirCard>

        <AirCard
          id="air-week"
          title={t("airWeekTitle")}
          subtitle={`${kit.names} · ${yearSpan(kit, i18n)}`}
          kit={kit}
          table={() => weekTable(cities, i18n)}
          noImage
        >
          {cities.map((patterns) => (
            <div key={patterns.city.id}>
              {two && <h4 className={styles.blockTitle}>{patterns.city.name}</h4>}
              <WeekTable patterns={patterns} />
            </div>
          ))}
        </AirCard>

        {main.episode ? (
          <AirCard
            id="air-episode"
            title={episodeTitle(i18n, main.episode)}
            subtitle={main.city.name}
            kit={makeKit([main], i18n)}
            table={() => (main.episode ? episodeTable(main.episode, i18n) : { header: [], rows: [] })}
            lead={leads.episode}
            wide
          >
            <EpisodeCharts episode={main.episode} city={main.city.name} theme={theme} tall />
          </AirCard>
        ) : (
          <p className={styles.muted}>{t("airNoEpisode")}</p>
        )}

        <AirCard
          id="air-winters"
          title={t("airWintersTitle")}
          subtitle={`${kit.names} · ${winterSpan(kit, i18n)}`}
          kit={kit}
          table={() => wintersTable(cities, i18n)}
          lead={leads.winters}
          terms={["validated"]}
          note={[t("airOnePoint"), incompleteNote(cities, i18n)].filter(Boolean).join(" ")}
          actions={
            <Segmented
              label={t("airMeasure")}
              value={measure}
              options={[
                { value: "median", label: t("airMeasureMedian") },
                { value: "over", label: t("airMeasureOver", { limit }) },
              ]}
              onChange={setMeasure}
            />
          }
          wide
        >
          <WintersChart cities={cities} measure={measure} theme={theme} />
          {onWinterPicture && (
            <button
              type="button"
              className={styles.link}
              onClick={() => {
                onWinterPicture(main.city.id);
              }}
            >
              {t("airWintersPicture")}
            </button>
          )}
          <details className={styles.details}>
            <summary>{t("airShowTable")}</summary>
            {cities.map((patterns) => (
              <div key={patterns.city.id}>
                {two && <h4 className={styles.blockTitle}>{patterns.city.name}</h4>}
                <WintersTable patterns={patterns} />
              </div>
            ))}
          </details>
        </AirCard>

        <section className={`${styles.card} ${styles.wide}`} aria-label={t("airSources")}>
          <AirNotes cities={cities} />
        </section>

        <section className={`${styles.card} ${styles.wide}`} aria-labelledby="air-glossary-title">
          <h3 id="air-glossary-title">{t("airGlossaryTitle")}</h3>
          <Glossary />
        </section>
      </div>
    </>
  );
}
