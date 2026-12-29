import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  List,
  SlidersHorizontal,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { FeatureCollection } from "geojson";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { AppConfig } from "../config";
import type { AirNow } from "../data/air";
import { gasOverlay, loadGas, type GasLoad } from "../data/gas";
import {
  balance as gasBalance,
  borderOverlay,
  flowCountries,
  flowOverlay,
  GAS_FLOWS_KEY,
  latestBorderDay,
  loadGasFlows,
} from "../data/gasFlows";
import { GAS_STORAGE_KEY, loadGasStorage, storageOverlay } from "../data/gasStorage";
import { LNG_KEY, lngOverlay, loadLng } from "../data/lngTerminals";
import { loadStorageDays, STORAGE_DAYS_KEY } from "../data/storageDays";
import { alerts, closedAlerts, rememberClosed, type Alert } from "../data/alerts";
import {
  hourKey,
  loadLive,
  overlay,
  pickHour,
  LIVE_DAYS_KEY,
  loadLiveDay,
  loadLiveDays,
  noonOf,
} from "../data/live";
import { GEOTHERMAL_KEY, geothermalFeatures, loadGeothermal, type GeothermalLoad } from "../data/geothermal";
import { capacityOverlay, HEP_KEYS, loadHep, type HepLoad } from "../data/hep";
import { loadTimeline, retiredFeatures } from "../data/timeline";
import { SCOPE_COUNTRIES, type CountryCode, type LayerKey, type Technology } from "../domain";
import { assetSlug, PATHS } from "../seo/site";
import { assetUrl, fetchJson, loadCurrent, regionBounds, type Current } from "../data/current";
import { SpringsSchema, withSprings } from "../data/springs";
import { OilSitesSchema } from "../data/oilSites";
import { hasCroatianNames, unionCounts, unionFeatures, UnionProjectsSchema } from "../data/unionProjects";
import { loadSearchIndex, placeOf, type SearchHit } from "../data/search";
import { I18nProvider, useI18n } from "../i18n";
import type { Basemap } from "../map/basemap";
import { airExtraSources, mapSources } from "../map/mapSources";
import type { InView } from "../map/inView";
import { loadImages, photoOf } from "../data/images";
import { NOTHING_IN_VIEW, nothingShown } from "../map/inView";
import type { Spotlight } from "../map/spotlight";
import { StoryCard } from "../panels/StoryCard";
import { StoriesChip } from "../panels/StoriesChip";
import {
  chipWasClosed,
  playableStories,
  rememberChipClosed,
  storyChipShown,
} from "../panels/storiesChipRule";
import { StoryPicker } from "../panels/StoryPicker";
import { GreenLight } from "../panels/GreenLight";
import { GasCrossingBar } from "../panels/GasCrossingBar";
import { GasBar, type GasTab } from "../panels/GasBar";
import { GasFlowBar } from "../panels/GasFlowBar";
import { GasStorageBar, type StorageView } from "../panels/GasStorageBar";
import { LngBar } from "../panels/LngBar";
import { SolarBar } from "../panels/SolarBar";
import { HOME_KEY, loadHomeShapes, nearestCell } from "../data/homeFlow";
import { loadRoofPlanes, planesKey } from "../data/roofPlanes";
import { loadSolar, SOLAR_KEY, solarImage, type SolarLoad } from "../data/solar";
import { loadRoutes } from "../data/routes";
import { loadRenewables, RENEWABLES_KEY } from "../data/eurostat";
import { freshBands, mixNow } from "../data/greenShare";
import { HOUSEHOLDS_KEY, loadHouseholds } from "../data/households";
import { GEOTHERMAL_STATS_KEY, loadGeothermalStats } from "../data/geothermalStats";
import { loadSolarCapita, SOLAR_CAPITA_KEY } from "../data/solarCapita";
import { loadUsual, USUAL_KEY } from "../data/usual";
import { aroundOf, loadNearby } from "../data/nearby";
import { loadPromises } from "../data/promises";
import { marksInView, marksToFeatures } from "../stories/marks";
import { measure } from "../stories/travel";
import { useTravel } from "../stories/useTravel";
import { showingCountryPlants } from "../state/showOnMap";
import { applyStep, leave, remember, sameBefore, STORIES, type Before } from "../stories/stories";
import type { TileUrls } from "../map/layers";
import type { MapApi } from "../map/MapView";
import type { Selection } from "../map/selection";
import type { Locate } from "../panels/ChangesPanel";
import { AlertBanner } from "../panels/AlertBanner";
import { DayCardDialog, type AirWinterSource } from "../panels/DayCardDialog";
import { askedGasPicture } from "../share/gasCard";
import { askedGeothermalPicture } from "../share/geothermalCard";
import { askedSolarPicture } from "../share/solarCapitaCard";
import { borderFlowDetail, flowPointText } from "../share/gasFlowCard";
import { askedPictureMonth } from "../share/sourcesCard";
import { DetailsPanel } from "../panels/DetailsPanel";
import { OilSiteCard } from "../panels/OilSiteCard";
import { ShortcutsHelp } from "../panels/ShortcutsHelp";
import { Header } from "../panels/Header";
import { Legend } from "../panels/Legend";
import { LiveBar } from "../panels/LiveBar";
import { SearchBox } from "../panels/SearchBox";
import { SidePanel } from "../panels/SidePanel";
import { CapacityBar } from "../panels/CapacityBar";
import { GeothermalBar } from "../panels/GeothermalBar";
import { StatusBar } from "../panels/StatusBar";
import { TimeBar } from "../panels/TimeBar";
import { useWelcome, Welcome, type WelcomeEntries } from "../panels/Welcome";
import {
  askedSunPoint,
  PAGES,
  pathForLang,
  TIME_MACHINE_START,
  serializeState,
  useUrlState,
  type AppState,
  type Lang,
  type Page,
  type View,
} from "../state/url";
import { barsAreFolded, foldForStep } from "./bars";
import { DockHandle, type DockSize } from "./DockHandle";
import styles from "./App.module.css";
import { ChunkLoadError, loadChunk } from "./chunks";
import { ErrorBoundary } from "./ErrorBoundary";
import { useMissingSelection } from "./useMissingSelection";
import { Intro } from "./Intro";
import { ErrorScreen, LoadingScreen } from "./Screens";
import { useShortcuts, type Shortcut } from "./shortcuts";
import { useAsync } from "./useAsync";
import { useOverlay, type OverlayLoad } from "./useOverlay";
import { useHourClock } from "./useHourClock";
import { useIntro, type IntroControl } from "./useIntro";
import { useTheme } from "./theme";
import { COUNTRY_CENTER, SHOW_PLANTS_ZOOM } from "../map/countryView";
import { useLatched } from "./useLatched";
import { useMediaQuery } from "./useMediaQuery";
import { EmptyMapNotice } from "../panels/EmptyMapNotice";
import { filtersAreDefault, resetFilters } from "../panels/FiltersPanel";
import { OfflineNotice } from "../panels/OfflineNotice";
import { useOnline } from "../pwa/useOnline";

/** How often an open map reloads the live layer (the pipeline publishes hourly, at :12). */
const LIVE_REFRESH_MS = 15 * 60_000;

// The energy view brings Chart.js; it is only loaded when someone opens it.
const CompareView = lazy(() =>
  loadChunk(() => import("../reports/CompareView")).then((module) => ({ default: module.CompareView })),
);
const EnergyView = lazy(() =>
  loadChunk(() => import("../energy/EnergyView")).then((module) => ({ default: module.EnergyView })),
);

// MapLibre is by far the largest dependency; the shell and search render before it arrives.
const MapView = lazy(() =>
  loadChunk(() => import("../map/MapView")).then((module) => ({ default: module.MapView })),
);

/** The same view on the full site: what an embedded map links to, and what a host page's readers open. */
function fullSiteHref(state: AppState): string {
  return `${window.location.origin}${pathForLang(state.lang)}${serializeState({ ...state, embed: false }, state.lang)}`;
}

/** Zoom used when jumping to a search result; every point asset is visible from here (tiles.py rules). */
const SEARCH_ZOOM = 11;
/** How close the map goes to a linked object it had to look for: the zoom the site's own links use. */
const SELECTION_ZOOM = 12;

const LAYER_OF_HIT = {
  plant: "plants",
  substation: "substations",
  datacenter: "datacenters",
  city: "cities",
  extraction: "extraction",
} as const satisfies Record<SearchHit["kind"], LayerKey>;

const LAYER_OF_SELECTION = {
  line: "lines",
  cable: "lines",
  substation: "substations",
  pipeline: "pipelines",
  charger: "chargers",
  extraction: "extraction",
  datacenter: "datacenters",
  plant: "plants",
  city: "cities",
  gas: "gas",
} as const satisfies Record<Selection["kind"], LayerKey>;

/** Map features of each optional layer's release; module-level so they are stable (useOverlay). */
type Ready<L> = Extract<L, { kind: "ready" }>;
const gasFeaturesOf = (loaded: Ready<GasLoad>) => gasOverlay(loaded.gas);
const geoFeaturesOf = (loaded: Ready<GeothermalLoad>) => geothermalFeatures(loaded.geothermal);
const solarOf = (loaded: Ready<SolarLoad>) => loaded.solar;
const capFeaturesOf = (loaded: Ready<HepLoad>) => capacityOverlay(loaded.release);

/**
 * The air quality layer (Faza Z, released in Z5): its data module is fetched when the layer is first switched on,
 * so the map's first load carries none of it.
 */
type AirLoad = OverlayLoad<{ air: AirNow; loadedAt: Date; features: FeatureCollection }>;
const loadAir = async (base: URL, lang: Lang, signal: AbortSignal): Promise<AirLoad> => {
  const [{ airOverlay, loadAirNow }, { localAirNow }] = await Promise.all([
    import("../data/air"),
    import("../data/airCityNames"),
  ]);
  const loaded = localAirNow(await loadAirNow(base, signal), lang);
  return loaded.kind === "ready" ? { ...loaded, features: airOverlay(loaded) } : loaded;
};
const airFeaturesOf = (loaded: Ready<AirLoad>) => loaded.features;
/** its bar and the air page (Z3b), each fetched when first shown */
const AirBar = lazy(() => import("../panels/AirBar").then((m) => ({ default: m.AirBar })));
const AirView = lazy(() => import("../air/AirView"));
/**
 * the winter air picture's figures (Z3b, step 5): its module, with the air data's schemas, is fetched only when
 * that picture is asked for
 */
const AIR_WINTER: AirWinterSource = {
  places: async (base, signal) => (await import("../share/airWinterCard")).airWinterPlaces(base, signal),
  picture: async (base, city, signal) =>
    (await import("../share/airWinterCard")).airWinterPicture(base, city, signal),
};
/** "?pic=airwinter" */
const askedAirWinterPicture = (search: string): "airwinter" | null =>
  new URLSearchParams(search).get("pic") === "airwinter" ? "airwinter" : null;

const SIDE_FOLDED_KEY = "gridatlas-side-folded";

function sideWasFolded(): boolean {
  try {
    return window.localStorage.getItem(SIDE_FOLDED_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberSideFolded(folded: boolean): void {
  try {
    if (folded) window.localStorage.setItem(SIDE_FOLDED_KEY, "1");
    else window.localStorage.removeItem(SIDE_FOLDED_KEY);
  } catch {
    // no storage: the panel is simply open again on the next visit
  }
}

export function App({ config }: { config: AppConfig }) {
  const [state, setState] = useUrlState();
  return (
    <I18nProvider lang={state.lang}>
      <Shell config={config} state={state} setState={setState} />
    </I18nProvider>
  );
}

interface ShellProps {
  config: AppConfig;
  state: AppState;
  setState: (update: (state: AppState) => AppState) => void;
}

function Shell({ config, state, setState }: ShellProps) {
  const { t, lang } = useI18n();
  const [current, retry] = useAsync("current.json", (signal) => loadCurrent(config.dataBaseUrl, signal));
  // the first-visit intro (Faza 22); it is night while it plays, whatever the theme
  const intro = useIntro(lang, current?.status === "error");
  const [theme, toggleTheme] = useTheme(intro.theme);

  useEffect(() => {
    document.documentElement.lang = lang;
    // the descriptive title, not just the name: it is what the tab and search results show (todo 16-A2)
    document.title = t("documentTitle");
  }, [lang, t]);

  const setPage = useCallback(
    (page: Page) => {
      setState((s) => ({ ...s, page }));
    },
    [setState],
  );
  const toggleLang = useCallback(() => {
    setState((s) => ({ ...s, lang: s.lang === "hr" ? "en" : "hr" }));
  }, [setState]);

  // Search lives in the header, the map in <main>; both share this handle.
  const map = useRef<MapHandle>({ api: null, zoom: 0 });
  // the picked result, kept so its details show at once while the map flies there and loads the tiles
  const [picked, setPicked] = useState<SearchHit | null>(null);
  const onPick = useCallback(
    (hit: SearchHit) => {
      setPicked(hit);
      // picking a result also switches its layer on, so the map can never fly to something invisible
      const layer = LAYER_OF_HIT[hit.kind];
      setState((s) => ({ ...s, selected: hit.id, layers: new Set([...s.layers, layer]) }));
      map.current.api?.flyTo(hit.lon, hit.lat, Math.max(map.current.zoom, SEARCH_ZOOM));
    },
    [setState],
  );

  // A change-report example: switch its layer on, fly there, and select it if it still exists.
  const onLocate = useCallback(
    (target: Locate) => {
      setState((s) => ({ ...s, selected: target.id, layers: new Set([...s.layers, target.layer]) }));
      map.current.api?.flyTo(target.lon, target.lat, Math.max(map.current.zoom, SEARCH_ZOOM));
    },
    [setState],
  );

  const onMapReady = useCallback((api: MapApi | null) => {
    map.current.api = api;
  }, []);
  const onMapZoom = useCallback((zoom: number) => {
    map.current.zoom = zoom;
  }, []);

  const search =
    current?.status === "ready" ? (
      <SearchBox indexUrl={assetUrl(config.dataBaseUrl, current.value.search)} onPick={onPick} />
    ) : null;

  // Single-key shortcuts (shortcuts.ts). Escape is handled where the panels live (Explorer).
  const [helpOpen, setHelpOpen] = useState(false);
  const closeHelp = useCallback(() => {
    setHelpOpen(false);
  }, []);
  const openHelp = useCallback(() => {
    setHelpOpen(true);
  }, []);
  const onMap = state.page === "map";
  // inside someone else's page the host owns the keyboard; only Escape (in Explorer) stays
  const shortcuts = useMemo<Partial<Record<Shortcut, () => void>>>(
    () => ({
      ...(state.embed
        ? {}
        : {
            help: () => {
              setHelpOpen((open) => !open);
            },
            theme: toggleTheme,
          }),
      ...(onMap && !state.embed
        ? {
            search: () => {
              document.querySelector<HTMLElement>('[data-shortcut="search"]')?.focus();
            },
            live: () => {
              setState((s) => ({ ...s, live: !s.live }));
            },
          }
        : {}),
    }),
    [onMap, setState, state.embed, toggleTheme],
  );
  useShortcuts(shortcuts);

  return (
    <div
      className={styles.app}
      data-embed={state.embed || undefined}
      data-intro={
        intro.phase === "title" || intro.phase === "play"
          ? "on"
          : intro.phase === "handoff"
            ? "handoff"
            : undefined
      }
    >
      {!state.embed && (
        <Header
          theme={theme}
          page={state.page}
          pages={PAGES}
          onPage={setPage}
          onToggleTheme={toggleTheme}
          onToggleLang={toggleLang}
        >
          {search}
        </Header>
      )}
      <main id="map" className={styles.main} tabIndex={-1}>
        {(current === null || current.status === "loading") && <LoadingScreen label={t("loadingData")} />}
        {current?.status === "error" && (
          <ErrorScreen title={t("dataFailedTitle")} body={t("dataFailedBody")} onRetry={retry} />
        )}
        {current?.status === "ready" && (
          <Explorer
            config={config}
            current={current.value}
            state={state}
            setState={setState}
            theme={theme}
            onMapReady={onMapReady}
            onMapZoom={onMapZoom}
            onLocate={onLocate}
            picked={picked}
            intro={intro}
            onShortcuts={openHelp}
          />
        )}
      </main>
      {intro.phase !== "done" && <Intro mode={intro.mode} phase={intro.phase} onSkip={intro.skip} />}
      <ShortcutsHelp open={helpOpen} onClose={closeHelp} />
    </div>
  );
}

/** Live map controls plus the last known zoom, shared between the search box and the map. */
interface MapHandle {
  api: MapApi | null;
  zoom: number;
}

interface ExplorerProps extends ShellProps {
  current: Current;
  theme: "light" | "dark";
  onMapReady: (api: MapApi | null) => void;
  onMapZoom: (zoom: number) => void;
  onLocate: (target: Locate) => void;
  /** the last search result picked: what the search index knows about it, until the map has its details */
  picked: SearchHit | null;
  intro: IntroControl;
  /** open the keyboard shortcuts list */
  onShortcuts: () => void;
}

function Explorer({
  config,
  current,
  state,
  setState,
  theme,
  onMapReady,
  onMapZoom,
  onLocate,
  picked,
  intro,
  onShortcuts,
}: ExplorerProps) {
  const i18n = useI18n();
  const { t } = i18n;
  // the air quality layer (Faza Z): `zrak=1`
  const airOn = state.air;
  const [details, setDetails] = useState<Selection | null>(null);
  // without a network the map shows the last data kept (Faza 59) and says so in the notice slot
  const online = useOnline();
  // up to 1000 px the open legend would sit under the bars (App.module.css, Faza 57-C1): it starts folded
  const narrowWindow = useMediaQuery("(max-width: 1000px)");
  // phones: the map is a column of map, bars and settings bar (App.module.css), and the welcome card is hidden
  const phone = useMediaQuery("(max-width: 720px)");
  const [basemap, setBasemap] = useState<Basemap["kind"] | null>(null);
  // the map's controls, for the share menu here and for search in the header (via onMapReady)
  const [mapApi, setMapApi] = useState<MapApi | null>(null);
  // The map is brought in when its page is first opened and stays behind the other pages from then on. A
  // reader who lands on another page (a shared link to a chart) does not pay for the map's code, style, tiles
  // and fonts: about 900 kB on a phone (measured 22 December 2026). A guided story in the address needs the
  // map before it can turn to the map's page, so it counts as opening it.
  const mapWanted = useLatched(state.page === "map" || state.story !== null);
  const onReady = useCallback(
    (api: MapApi) => {
      setMapApi(api);
      onMapReady(api);
    },
    [onMapReady],
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  // phones: the legend is a sheet of its own (Faza 57-C2); one sheet at a time
  const [legendSheet, setLegendSheet] = useState(false);
  // On a computer the panel of filters can be folded away to leave the map to itself; the choice is kept.
  const [sideFolded, setSideFolded] = useState(sideWasFolded);
  const foldSide = (folded: boolean): void => {
    setSideFolded(folded);
    rememberSideFolded(folded);
  };
  // What a guided story changes is remembered while no story plays, and given back when it ends.
  const [beforeStory, setBeforeStory] = useState<Before>(() => remember(state));
  if (state.story === null && !sameBefore(beforeStory, state)) setBeforeStory(remember(state));
  // The story picker shares the details slot: selecting something on the map puts it away (L-031).
  const [storyPickerOpen, setStoryPickerOpen] = useState(false);
  if (storyPickerOpen && state.selected !== null) setStoryPickerOpen(false);
  // Escape peels one layer at a time: the details first, then the settings sheet.
  const escape = useMemo<Partial<Record<Shortcut, () => void>>>(
    () => ({
      escape: () => {
        if (state.selected) setState((s) => ({ ...s, selected: null }));
        else if (storyPickerOpen) setStoryPickerOpen(false);
        else if (legendSheet) setLegendSheet(false);
        else if (sheetOpen) setSheetOpen(false);
        else if (state.story) setState((s) => leave(s, beforeStory));
      },
    }),
    [
      state.selected,
      state.story,
      beforeStory,
      storyPickerOpen,
      sheetOpen,
      legendSheet,
      setState,
      setSheetOpen,
      setLegendSheet,
      setStoryPickerOpen,
    ],
  );
  useShortcuts(escape);

  const tiles: TileUrls = useMemo(
    () => ({
      grid: assetUrl(config.dataBaseUrl, current.tiles.grid.url),
      boundaries: assetUrl(config.dataBaseUrl, current.tiles.boundaries.url),
      gridMaxZoom: current.tiles.grid.maxZoom,
      boundariesMaxZoom: current.tiles.boundaries.maxZoom,
      ...(current.chargerGrid ? { chargerOverview: assetUrl(config.dataBaseUrl, current.chargerGrid) } : {}),
      ...(current.tiles.distribution
        ? {
            distribution: {
              url: assetUrl(config.dataBaseUrl, current.tiles.distribution.url),
              minZoom: current.tiles.distribution.minZoom,
              maxZoom: current.tiles.distribution.maxZoom,
            },
          }
        : {}),
      ...(current.tiles.chargers
        ? {
            chargers: {
              url: assetUrl(config.dataBaseUrl, current.tiles.chargers.url),
              minZoom: current.tiles.chargers.minZoom,
              maxZoom: current.tiles.chargers.maxZoom,
            },
          }
        : {}),
      ...(current.tiles.extraction
        ? {
            extraction: {
              url: assetUrl(config.dataBaseUrl, current.tiles.extraction.url),
              minZoom: current.tiles.extraction.minZoom,
              maxZoom: current.tiles.extraction.maxZoom,
            },
          }
        : {}),
    }),
    [config.dataBaseUrl, current],
  );

  // Live flows and prices: loaded only while the layer is on; the bar and the map share one copy. The
  // pipeline publishes every hour, so an open map reloads in the background and follows the current hour.
  // the intro shows the flows for a moment when the hour's data is there; the live layer stays off
  const introFlows = intro.map !== null;
  // The welcome card lives in the details slot until the reader has used the map.
  const [welcomeShown, dismissWelcome] = useWelcome(state.embed, state.selected);
  // the card's first door is the live layer only when there is something behind it, so it asks too
  const [liveData, retryLive] = useAsync(
    // always on the full site: the status bar says how green the electricity is right now (GreenLight)
    state.live || introFlows || welcomeShown || !state.embed ? "live/current.json" : null,
    (signal) => loadLive(config.dataBaseUrl, signal),
    { refreshMs: LIVE_REFRESH_MS },
  );
  const liveNow = useHourClock(state.live || !state.embed);
  const liveDoc =
    liveData?.status === "ready" && liveData.value.kind === "ready" ? liveData.value.live : null;
  const livePublished = liveDoc !== null;
  // The official yearly shares for the 2030 target in the green card: asked for when the card is first
  // opened, not on every visit. A failure only means no target is shown.
  const [wantGoal, setWantGoal] = useState(false);
  const askForGoal = useCallback(() => {
    setWantGoal(true);
  }, [setWantGoal]);
  const [renewables] = useAsync(wantGoal ? RENEWABLES_KEY : null, (signal) =>
    loadRenewables(config.dataBaseUrl, signal),
  );
  // the yardstick for the card's megawatts, asked for at the same moment; a failure only leaves it out
  const [households] = useAsync(wantGoal ? HOUSEHOLDS_KEY : null, (signal) =>
    loadHouseholds(config.dataBaseUrl, signal),
  );
  const [usual] = useAsync(wantGoal ? USUAL_KEY : null, (signal) => loadUsual(config.dataBaseUrl, signal));
  // Charging stations take the colour of how green their country's electricity is right now; without
  // fresh figures (or in an embed, which does not load them) they keep their own colour.
  const chargersOn = state.layers.has("chargers");
  const chargerBands = useMemo(() => {
    if (!chargersOn || !liveDoc) return null;
    const bands = freshBands(liveDoc, liveNow);
    return Object.keys(bands).length > 0 ? bands : null;
  }, [chargersOn, liveDoc, liveNow]);
  // A record day (data/live.ts): offered while the layer is on, and shown in place of today when the
  // link names one the list knows. The status bar's pill and the chargers keep to the real present.
  const [liveDays] = useAsync(state.live || !state.embed ? LIVE_DAYS_KEY : null, (signal) =>
    loadLiveDays(config.dataBaseUrl, signal),
  );
  const recordDays = liveDays?.status === "ready" ? liveDays.value : null;
  const recordDay = recordDays?.days.find((day) => day.date === state.liveDay) ?? null;
  // Something out of the ordinary gets one line above the map (data/alerts.ts): a price of zero or below
  // today or tomorrow, or a new record day, or the day's occasion (not for automated browsers, like the
  // intro). Closed notices are remembered and do not come back.
  const [closed, setClosed] = useState(closedAlerts);
  const alert =
    state.embed || state.live
      ? null
      : (alerts(liveDoc, recordDays, liveNow, "HR", !navigator.webdriver).find(
          (each) => !closed.includes(each.id),
        ) ?? null);
  const closeAlert = (each: Alert): void => {
    const next = [...closed, each.id];
    setClosed(next);
    rememberClosed(next);
  };
  const showAlert = (each: Alert): void => {
    setState((s) => ({
      ...s,
      page: "map",
      live: true,
      liveDay: each.kind === "record" ? each.date : null,
      liveHour: each.kind === "free" ? hourKey(each.lowest.hour) : null,
    }));
  };
  const [dayData, retryDay] = useAsync(recordDay?.key ?? null, (signal) =>
    loadLiveDay(config.dataBaseUrl, recordDay?.key ?? "", signal),
  );
  const shownLiveData = recordDay ? dayData : liveData;
  const shownLive =
    shownLiveData?.status === "ready" && shownLiveData.value.kind === "ready"
      ? shownLiveData.value.live
      : null;
  // a past day opens at its noon; today opens at the present hour
  const shownNow = (recordDay && shownLive ? noonOf(shownLive, recordDay.date) : null) ?? liveNow;
  // the live bar plays its day from 00:00 by itself when it is opened without an hour of its own (a shared
  // link to an hour keeps that hour); decided once per opening, from the state the layer was opened with
  const [liveOpening, setLiveOpening] = useState({ live: false, autoplay: false });
  if (liveOpening.live !== state.live) {
    setLiveOpening({ live: state.live, autoplay: state.live && !state.embed && state.liveHour === null });
  }
  const liveAutoplay = liveOpening.autoplay;
  const liveIndex = shownLive ? pickHour(shownLive, state.liveHour, shownNow) : 0;
  const liveOverlay = useMemo(
    () => ((state.live || introFlows) && shownLive ? overlay(shownLive, liveIndex) : null),
    [state.live, introFlows, shownLive, liveIndex],
  );
  // what the map draws: during the intro, the flows as if the layer were on (the link and panels are untouched)
  const mapState = useMemo(
    () => (introFlows && liveOverlay ? { ...state, live: true } : state),
    [introFlows, liveOverlay, state],
  );
  // Optional layers (gas, geothermal, HEP ODS capacity) load only while they are on (app/useOverlay.ts).
  // A geothermal site or a substation picked on the map or in its bar is a moment, not a view: not in the URL.
  const gasOn = state.layers.has("gas");
  const { features: gasFeatures } = useOverlay(
    gasOn ? "live/gas.json" : null,
    (signal) => loadGas(config.dataBaseUrl, signal),
    gasFeaturesOf,
  );
  // gas in storage rides on the gas layer; a failure only means the storage bar is not shown
  // the day card wants it too, and asks only once it is opened
  // a monthly report links to the picture of its month: "?pic=2026-10" opens the dialog on it, once
  const [pictureMonth, setPictureMonth] = useState(() => askedPictureMonth(window.location.search));
  // "?pic=gas" opens it on the gas in storage (the learning corner links to it), once as well
  const [gasPicture, setGasPicture] = useState(() => askedGasPicture(window.location.search));
  // "?pic=solarhead" opens it on solar electricity per inhabitant (the transition page links to it)
  const [capitaPicture, setCapitaPicture] = useState(() => askedSolarPicture(window.location.search));
  // "?pic=geothermal" opens it on geothermal energy through the years (the geothermal page links to it)
  const [geoPicture, setGeoPicture] = useState(() => askedGeothermalPicture(window.location.search));
  // "?pic=airwinter" opens it on a city's winter air
  const [airPicture, setAirPicture] = useState(() => askedAirWinterPicture(window.location.search));
  // the city the air page asked the picture for; without it, the address's
  const [airPictureCity, setAirPictureCity] = useState<string | null>(null);
  const [dayCardOpen, setDayCardOpen] = useState(
    pictureMonth !== null ||
      gasPicture !== null ||
      capitaPicture !== null ||
      geoPicture !== null ||
      airPicture !== null,
  );
  // yearly figures for one picture each: read only once the pictures are opened
  const [geoStats] = useAsync(dayCardOpen ? GEOTHERMAL_STATS_KEY : null, (signal) =>
    loadGeothermalStats(config.dataBaseUrl, signal),
  );
  const [solarCapita] = useAsync(dayCardOpen ? SOLAR_CAPITA_KEY : null, (signal) =>
    loadSolarCapita(config.dataBaseUrl, signal),
  );
  const [storageData] = useAsync(gasOn || dayCardOpen ? GAS_STORAGE_KEY : null, (signal) =>
    loadGasStorage(config.dataBaseUrl, signal),
  );
  // the storage part belongs to the gas card: shown only with the gas layer, like the LNG terminals
  const storageShown = gasOn && storageData?.status === "ready" && storageData.value.kind === "ready";
  // the LNG terminals ride on the gas layer as well; a failure only means their bar is not shown
  const [lngData] = useAsync(gasOn || dayCardOpen ? LNG_KEY : null, (signal) =>
    loadLng(config.dataBaseUrl, signal),
  );
  const lngShown = gasOn && lngData?.status === "ready" && lngData.value.kind === "ready";
  const lngPoints = useMemo(
    () =>
      lngData?.status === "ready" && lngData.value.kind === "ready" ? lngOverlay(lngData.value.lng) : null,
    [lngData],
  );
  // a terminal clicked on the map; a moment, not a view: not in the URL, like a storage facility's
  const [lngPick, setLngPick] = useState<string | null>(null);
  // the storage card's analysis: its daily series by country is read only once the analysis is opened
  const [storageView, setStorageView] = useState<StorageView>("today");
  const [storageDays, retryStorageDays] = useAsync(
    gasOn && storageView === "analysis" ? STORAGE_DAYS_KEY : null,
    (signal) => loadStorageDays(config.dataBaseUrl, signal),
  );
  // what entered the gas system and where it went rides on the gas layer too, and on the pictures
  const [flowData] = useAsync(gasOn || dayCardOpen ? GAS_FLOWS_KEY : null, (signal) =>
    loadGasFlows(config.dataBaseUrl, signal),
  );
  const flowsShown =
    gasOn &&
    flowData?.status === "ready" &&
    flowData.value.kind === "ready" &&
    flowCountries(flowData.value.flows, SCOPE_COUNTRIES).length > 0;
  // the gas day the flow bar shows; the system's points on the map carry that day's flow
  const [flowDay, setFlowDay] = useState<{ day: string; country: string } | null>(null);
  const showFlowDay = useCallback((day: string, country: string) => {
    setFlowDay((was) => (was?.day === day && was.country === country ? was : { day, country }));
  }, []);
  const flowPoints = useMemo(() => {
    if (!gasOn || flowData?.status !== "ready" || flowData.value.kind !== "ready") return null;
    const { flows } = flowData.value;
    const country = flowDay?.country ?? flowCountries(flows, SCOPE_COUNTRIES)[0];
    const latest = country === undefined ? null : gasBalance(flows, country);
    if (!latest || country === undefined) return null;
    const day = flowDay !== null && flows.days.includes(flowDay.day) ? flowDay.day : latest.day;
    return flowOverlay(flows, country, day, (row) => flowPointText(row, i18n));
  }, [gasOn, flowData, flowDay, i18n]);
  // the borders on the day the bar shows (its first country's latest day until the reader moves it), or,
  // without a bar, on the latest day they have figures for
  const shownFlows =
    gasOn && flowData?.status === "ready" && flowData.value.kind === "ready" ? flowData.value.flows : null;
  const borderDay = useMemo(() => {
    if (shownFlows === null) return null;
    const first = flowCountries(shownFlows, SCOPE_COUNTRIES)[0];
    const shown = first === undefined ? null : (gasBalance(shownFlows, first)?.day ?? null);
    return flowDay !== null && shownFlows.days.includes(flowDay.day)
      ? flowDay.day
      : (shown ?? latestBorderDay(shownFlows));
  }, [shownFlows, flowDay]);
  const borderArrows = useMemo(
    () =>
      shownFlows === null || borderDay === null
        ? null
        : borderOverlay(shownFlows, borderDay, (flow) => borderFlowDetail(flow, i18n)),
    [shownFlows, borderDay, i18n],
  );
  // a border crossing pointed at (on the map or in the gas bar) is lit, and so is the one whose card is open;
  // the card is a moment, not a view: not in the URL, like a storage facility's
  const [gasHover, setGasHover] = useState<string | null>(null);
  const [crossingPick, setCrossingPick] = useState<string | null>(null);
  const gasLit = gasHover ?? crossingPick;
  const storagePoints = useMemo(
    () =>
      storageData?.status === "ready" && storageData.value.kind === "ready"
        ? storageOverlay(storageData.value.storage)
        : null,
    [storageData],
  );
  // a storage facility clicked on the map; a moment, not a view: not in the URL
  const [storagePick, setStoragePick] = useState<string | null>(null);
  // the gas card's part on show; a click on the map opens the part it belongs to
  const [gasTab, setGasTab] = useState<GasTab>("flows");
  const geoOn = state.layers.has("geothermal");
  const {
    data: geoData,
    retry: retryGeo,
    features: geoFeatures,
  } = useOverlay(
    geoOn ? GEOTHERMAL_KEY : null,
    (signal) => loadGeothermal(config.dataBaseUrl, signal),
    geoFeaturesOf,
  );
  // thermal springs from the OSM build (Faza G-4), only while the layer is on and only from a build that has them
  const springsUrl = geoOn && current.springs ? assetUrl(config.dataBaseUrl, current.springs) : null;
  const [springsData] = useAsync(springsUrl, (signal) => fetchJson(springsUrl ?? "", SpringsSchema, signal));
  const springs = springsData?.status === "ready" ? springsData.value : null;
  const geoMapFeatures = useMemo(() => withSprings(geoFeatures, springs), [geoFeatures, springs]);
  // the Union list projects (Faza U), only while the layer is on and only from a build that publishes them;
  // without them the layer has no switch at all
  const unionUrl =
    state.layers.has("union") && current.unionProjects
      ? assetUrl(config.dataBaseUrl, current.unionProjects)
      : null;
  const [unionData] = useAsync(unionUrl, (signal) => fetchJson(unionUrl ?? "", UnionProjectsSchema, signal));
  const unionDoc = unionData?.status === "ready" ? unionData.value : null;
  const unionMap = useMemo(() => (unionDoc ? unionFeatures(unionDoc) : null), [unionDoc]);
  const unionLegend = useMemo(
    () =>
      unionDoc
        ? {
            actUrl: unionDoc.actUrl,
            reviewed: unionDoc.reviewed,
            ...unionCounts(unionDoc),
            pageHref: hasCroatianNames(unionDoc) ? PATHS[state.lang].union : null,
          }
        : null,
    [unionDoc, state.lang],
  );
  const unpublished = useMemo<ReadonlySet<LayerKey>>(
    () =>
      new Set<LayerKey>([
        ...(current.unionProjects ? [] : (["union"] as const)),
        ...(current.oilSites ? [] : (["oil"] as const)),
      ]),
    [current.unionProjects, current.oilSites],
  );
  // oil terminals and refineries: as the Union list, only while the layer is on and from a build that has them
  const oilUrl =
    state.layers.has("oil") && current.oilSites ? assetUrl(config.dataBaseUrl, current.oilSites) : null;
  const [oilData] = useAsync(oilUrl, (signal) => fetchJson(oilUrl ?? "", OilSitesSchema, signal));
  const oilDoc = oilData?.status === "ready" ? oilData.value : null;
  const oilLegend = useMemo(
    () => (oilDoc ? { pageHref: PATHS[state.lang].oil } : null),
    [oilDoc, state.lang],
  );
  // a site clicked on the map: a moment, not a view, so it is not in the link
  const [oilPick, setOilPick] = useState<string | null>(null);
  const oilSite = oilDoc && state.selected === null ? oilPick : null;
  const [geoSite, setGeoSite] = useState<string | null>(null);
  // a place clicked on the map while the geothermal layer is on: the bar reads its heat flow; a moment, not a view
  const [geoPoint, setGeoPoint] = useState<{ lng: number; lat: number } | null>(null);
  // Solar potential: the picture goes to the map, a click on the map to the bar, which reads a value there.
  const solarOn = state.layers.has("solar");
  const {
    data: solarData,
    retry: retrySolar,
    features: solarDoc,
  } = useOverlay(solarOn ? SOLAR_KEY : null, (signal) => loadSolar(config.dataBaseUrl, signal), solarOf);
  // the house under the roof calculator: an extra, so its failure leaves the calculator as it is
  const [homeShapes] = useAsync(solarOn ? HOME_KEY : null, (signal) =>
    loadHomeShapes(config.dataBaseUrl, signal),
  );
  const solarPicture = useMemo(
    () => (solarDoc ? solarImage(solarDoc, config.dataBaseUrl) : null),
    [solarDoc, config.dataBaseUrl],
  );
  // a door on a static page opens the reading, and the house under it, on a place: "?sun=45.81,15.98", once
  // the solar card closed with its X while the layer stays on; switching the layer off forgets it
  const [solarCardShut, setSolarCardShut] = useState(false);
  if (!solarOn && solarCardShut) setSolarCardShut(false);
  const solarShown = solarOn && !solarCardShut;
  const [solarPoint, setSolarPoint] = useState<{ lng: number; lat: number } | null>(() =>
    askedSunPoint(window.location.search),
  );
  // the roof planes of the grid point the house is read for (Faza 52): an extra like the house
  const homeDoc = homeShapes?.status === "ready" ? homeShapes.value : null;
  const roofCell = homeDoc && solarPoint ? nearestCell(homeDoc, solarPoint.lng, solarPoint.lat) : null;
  const roofKey = roofCell ? planesKey(roofCell) : null;
  const [roofPlanes] = useAsync(roofKey, (signal) =>
    loadRoofPlanes(config.dataBaseUrl, roofKey ?? "", signal),
  );
  // the map needs the release only; the history is the capacity pages'
  const capOn = state.layers.has("capacity");
  const {
    data: capData,
    retry: retryCap,
    features: capFeatures,
  } = useOverlay(
    // the solar bar reads the nearest substation off the same release
    capOn || solarOn ? HEP_KEYS.current : null,
    (signal) => loadHep(config.dataBaseUrl, signal, { history: false }),
    capFeaturesOf,
  );
  const [capStation, setCapStation] = useState<string | null>(null);
  const {
    data: airData,
    retry: retryAir,
    features: airFeatures,
  } = useOverlay(
    airOn ? `air:${i18n.lang}` : null,
    (signal) => loadAir(config.dataBaseUrl, i18n.lang, signal),
    airFeaturesOf,
  );
  // the gas and air layers' data is not part of the build: credited only while they are shown, and a second
  // source of the air data only when the loaded file carries a series of it
  const sources = mapSources(current.attributionSources, {
    gas: state.layers.has("gas"),
    air: airOn,
    airExtra: airExtraSources(
      airData?.status === "ready" && airData.value.kind === "ready" ? airData.value.air : null,
    ),
  });
  // the city whose card is open; a moment, not a view: not in the URL
  const [airCity, setAirCity] = useState<string | null>(null);
  const openAirPage = useCallback(
    (city: string) => {
      setState((s) => ({ ...s, page: "air", airCity: city }));
    },
    [setState],
  );
  // The bars along the bottom can be folded away together, to see the map (on a phone they take up to
  // half of the screen). Remembered for the bars that were open: opening another one shows them again.
  const openBars = [
    capOn && "capacity",
    solarShown && "solar",
    geoOn && "geothermal",
    (storageShown || flowsShown || lngShown) && "gas",
    state.year !== null && "time",
    state.live && "live",
    airOn && "air",
  ]
    .filter(Boolean)
    .join(",");
  const [foldedBars, setFoldedBars] = useState<string | null>(null);
  // on a phone the cards can be made smaller or larger, not only hidden (S-3)
  const [dockSize, setDockSize] = useState<DockSize>("medium");
  const dockRef = useRef<HTMLDivElement>(null);
  const measureDock = useCallback(() => dockRef.current?.getBoundingClientRect().height ?? 0, []);
  const previewDock = useCallback((height: number | null) => {
    const dock = dockRef.current;
    if (!dock) return;
    dock.style.maxHeight = height === null ? "" : `${String(Math.round(height))}px`;
    // while dragged the cards may take the room large cards would have
    dock.toggleAttribute("data-dragging", height !== null);
  }, []);
  const barsFolded = barsAreFolded(openBars, foldedBars);
  // a click on the map that a bar answers brings the bars back
  // a click that hit nothing is answered by every bar that reads a value off a place
  const pickPoint = useCallback(
    (point: { lng: number; lat: number }) => {
      if (solarOn) {
        setSolarPoint(point);
        setSolarCardShut(false);
      }
      if (geoOn) setGeoPoint(point);
      setFoldedBars(null);
    },
    [solarOn, geoOn, setSolarPoint, setFoldedBars],
  );
  const clearGeoPoint = useCallback(() => {
    setGeoPoint(null);
  }, []);
  const pickCapStation = useCallback(
    (id: string | null) => {
      setCapStation(id);
      setFoldedBars(null);
    },
    [setCapStation, setFoldedBars],
  );
  const pickStorage = useCallback(
    (id: string) => {
      setStoragePick(id);
      setGasTab("storage");
      setFoldedBars(null);
    },
    [setStoragePick, setGasTab, setFoldedBars],
  );
  const pickAirCity = useCallback(
    (id: string) => {
      setAirCity(id);
      setFoldedBars(null);
    },
    [setAirCity, setFoldedBars],
  );
  const pickLng = useCallback(
    (id: string) => {
      setLngPick(id);
      setGasTab("lng");
      setFoldedBars(null);
    },
    [setLngPick, setGasTab, setFoldedBars],
  );
  const pickCrossing = useCallback(
    (id: string) => {
      setCrossingPick(id);
      setGasTab("flows");
      setFoldedBars(null);
    },
    [setCrossingPick, setGasTab, setFoldedBars],
  );
  const closeCrossing = useCallback(() => {
    setCrossingPick(null);
  }, []);
  const pickGeoSite = useCallback(
    (id: string | null) => {
      setGeoSite(id);
      setFoldedBars(null);
    },
    [setGeoSite, setFoldedBars],
  );
  // Time machine (Faza 18-3): the timeline loads while the bar is open; the tiles' plants are filtered by
  // the year in the map style, and retired plants come from the timeline as their own small source.
  const timelineKey = state.year !== null ? (current.timeline ?? null) : null;
  const [timelineData, retryTimeline] = useAsync(timelineKey, (signal) =>
    loadTimeline(config.dataBaseUrl, timelineKey ?? "", signal),
  );
  const timelineScope = useMemo(
    () => ({ countries: state.countries, technologies: state.technologies }),
    [state.countries, state.technologies],
  );
  const timelineFeatures = useMemo(
    () =>
      state.year !== null && timelineData?.status === "ready"
        ? retiredFeatures(timelineData.value, timelineScope, state.year)
        : null,
    [state.year, timelineData, timelineScope],
  );
  const onYear = useCallback(
    (year: number | null) => {
      setState((s) => ({ ...s, year }));
    },
    [setState],
  );
  const onLiveHour = useCallback(
    (key: string) => {
      setState((s) => ({ ...s, liveHour: key }));
    },
    [setState],
  );
  const onLiveDay = useCallback(
    (day: string | null) => {
      // another day has other hours: the hour in the link belongs to the day it was chosen on
      setState((s) => ({ ...s, liveDay: day, liveHour: null }));
    },
    [setState],
  );
  const closeLive = useCallback(() => {
    setState((s) => ({ ...s, live: false }));
  }, [setState]);

  // Details belong to one id; a stale object is never shown for a different selection.
  const shownDetails = details?.id === state.selected ? details : null;
  // until then, what the search result said about the same object
  const preview = !shownDetails && picked?.id === state.selected ? picked : null;

  // A linked object that is not in the loaded tiles: found through the search index and flown to once,
  // or reported as not found (Faza 56, 4.4a).
  const searchIndexUrl = assetUrl(config.dataBaseUrl, current.search);
  const locateSelected = useCallback(
    async (id: string) => placeOf(await loadSearchIndex(searchIndexUrl), id),
    [searchIndexUrl],
  );
  const flyToSelected = useMemo(
    () => (mapApi ? (lon: number, lat: number) => mapApi.flyTo(lon, lat, SELECTION_ZOOM) : null),
    [mapApi],
  );
  const missing = useMissingSelection(state.selected, locateSelected, flyToSelected);

  const pickOilSite = useCallback(
    (id: string) => {
      setOilPick(id);
      setStoryPickerOpen(false);
      setState((s) => ({ ...s, selected: null }));
    },
    [setState],
  );
  const onSelect = useCallback(
    (selection: Selection | null) => {
      setDetails(selection);
      setOilPick(null);
      // a link to an object whose layer is off (most are, by default) switches that layer on: the details
      // of something that is not on the map would read as a mistake
      const layer = selection ? LAYER_OF_SELECTION[selection.kind] : null;
      setState((s) => ({
        ...s,
        selected: selection?.id ?? null,
        layers: layer && !s.layers.has(layer) ? new Set([...s.layers, layer]) : s.layers,
      }));
    },
    [setState],
  );
  const onViewChange = useCallback(
    (view: View) => {
      onMapZoom(view.zoom);
      setState((s) => ({ ...s, view }));
    },
    [onMapZoom, setState],
  );
  // the map is removed with this component; search must not fly a removed map
  useEffect(
    () => () => {
      onMapReady(null);
    },
    [onMapReady],
  );
  // on a phone the settings sheet covers the map; a reader who picked a place wants to see it
  const locateAndShowMap = useCallback(
    (target: Locate) => {
      setSheetOpen(false);
      onLocate(target);
    },
    [onLocate, setSheetOpen],
  );
  // what is on screen, for the legend; the map reports it only when it changes
  const [seen, setSeen] = useState<InView>(NOTHING_IN_VIEW);
  // a layer the map is too far out for: go to where its drawing starts, over the same place. The view in the
  // link is where the reader looks (the side panel covers part of the bounds); the bounds' middle only before
  // the map has written a view.
  const zoomTo = useMemo(() => {
    const bounds = seen.bounds;
    const centre = state.view
      ? { lng: state.view.lng, lat: state.view.lat }
      : bounds
        ? { lng: (bounds[0] + bounds[2]) / 2, lat: (bounds[1] + bounds[3]) / 2 }
        : null;
    if (!mapApi || !centre) return undefined;
    return (zoom: number) => {
      mapApi.flyTo(centre.lng, centre.lat, zoom);
    };
  }, [mapApi, seen.bounds, state.view]);
  // what a legend or overview row lights on the map while it is pointed at; never part of the link
  const [spotlight, setSpotlight] = useState<Spotlight>(null);

  // A guided story (stories/stories.ts): each step sets the layers, lights one kind of thing and moves the
  // map. What the story changes is remembered while no story plays and given back when it ends.
  // a story whose point of light needs a route is played only by a build that has routes
  const asked = state.story ? STORIES[state.story] : null;
  const story = asked && (asked.route === undefined || current.routes !== undefined) ? asked : null;
  const [storyStep, setStoryStep] = useState(0);
  const [storyPlaying, setStoryPlaying] = useState(state.story);
  if (storyPlaying !== state.story) {
    setStoryPlaying(state.story);
    setStoryStep(0);
  }
  const step = story?.steps[storyStep] ?? null;
  // a step that talks about the map itself starts with the cards under it folded (app/bars.ts); the reader
  // can show them, and the next step decides again
  const stepFold = step
    ? `${state.story ?? ""}:${String(storyStep)}:${String(step.cards === "folded")}`
    : null;
  const [stepFoldSeen, setStepFoldSeen] = useState<string | null>(null);
  if (stepFoldSeen !== stepFold) {
    setStepFoldSeen(stepFold);
    setFoldedBars((folded) => foldForStep(folded, step?.cards === "folded"));
  }
  const introPlaying = intro.map !== null;
  useEffect(() => {
    // after the intro, which has the map to itself, and once the map can be moved
    if (!step || !mapApi || introPlaying) return;
    setState((s) => applyStep(s, step));
    mapApi.travelTo(step.view.lng, step.view.lat, step.view.zoom, step.tilt, marksInView(step.marks ?? []));
  }, [step, mapApi, introPlaying, setState]);
  // however the story ended (its button, the cross, Escape, a new link), the map is flat again
  useEffect(() => {
    if (!story && mapApi) mapApi.level();
  }, [story, mapApi]);
  // from the green light: the plants of that country on the map, with what generates the most lit
  // The three "show on the map" buttons of the green-light card filter the map to a country; the map then goes
  // there, close enough for the filtered plants to be drawn (map/countryView.ts, Faza 57-D).
  const goToCountry = (country: CountryCode): void => {
    const { lng, lat } = COUNTRY_CENTER[country];
    mapApi?.flyTo(lng, lat, SHOW_PLANTS_ZOOM);
  };
  const showGenerating = (country: CountryCode, technology: Technology): void => {
    // every type and status back in view first: a filter left from before would hide the lit technology
    setState((s) => showingCountryPlants(s, country));
    setSpotlight({ kind: "technology", value: technology });
    goToCountry(country);
  };
  // The fossil plants behind the hour's carbon footprint: the country's operating plants on those fuels,
  // as a filter the reader can see and undo. Which of them ran in that hour is not known, and not claimed.
  const showFossil = (country: CountryCode, technologies: Technology[]): void => {
    setSpotlight(null);
    setState((s) => ({
      ...s,
      page: "map",
      layers: new Set([...s.layers, "plants"]),
      countries: new Set([country]),
      statuses: new Set(["operating"]),
      technologies: new Set(technologies),
    }));
    goToCountry(country);
  };
  // What is on its way towards the 2030 target: the country's wind and solar plants under construction
  // and planned. A filter the reader can see and undo ("Poništi filtre"), not a hidden state.
  const showComing = (country: CountryCode): void => {
    setSpotlight(null);
    setState((s) => ({
      ...s,
      page: "map",
      layers: new Set([...s.layers, "plants"]),
      countries: new Set([country]),
      statuses: new Set(["construction", "planned"]),
      technologies: new Set(["wind", "solar"]),
    }));
    goToCountry(country);
  };
  const leaveStory = (): void => {
    setState((s) => leave(s, beforeStory));
    const view = beforeStory.view;
    if (view && mapApi) mapApi.travelTo(view.lng, view.lat, view.zoom);
  };
  // a step's own light, unless the reader is pointing at something in the legend right now
  const shownSpotlight = spotlight ?? step?.spotlight ?? null;
  // a step's marks: where something happened, labelled in the reader's language
  const stepMarks = step?.marks;
  const storyMarks = useMemo(
    () => (stepMarks ? marksToFeatures(stepMarks, state.lang) : null),
    [stepMarks, state.lang],
  );

  // The story's point of light (stories/useTravel.ts): its route comes from the data, its position goes
  // straight to the map.
  const routesUrl = story?.route && current.routes ? assetUrl(config.dataBaseUrl, current.routes) : null;
  const [routes] = useAsync(routesUrl, (signal) => loadRoutes(routesUrl ?? "", signal));
  const routeKey = story?.route;
  const route = useMemo(() => {
    const found = routes?.status === "ready" && routeKey ? routes.value.routes[routeKey] : undefined;
    return found ? measure(found.coordinates) : null;
  }, [routes, routeKey]);
  const travel = useTravel(
    mapApi?.showTraveller ?? null,
    route,
    step?.traveller ?? null,
    `${state.story ?? ""}:${storyStep}`,
  );
  const timelinePublished = current.timeline !== undefined;
  const welcomeEntries = useMemo<WelcomeEntries>(
    () => ({
      plants: () => {
        setState((s) => ({ ...s, layers: new Set([...s.layers, "plants"]) }));
      },
      live: livePublished
        ? () => {
            setState((s) => ({ ...s, live: true }));
          }
        : null,
      capacity: () => {
        setState((s) => ({ ...s, layers: new Set([...s.layers, "capacity"]) }));
      },
      changes: current.diff
        ? () => {
            setState((s) => ({ ...s, panel: "changes" }));
            setLegendSheet(false);
            setSheetOpen(true);
          }
        : null,
      cities: () => {
        setState((s) => ({ ...s, layers: new Set([...s.layers, "cities"]), panel: "overview" }));
      },
      openStoryPicker: () => {
        setStoryPickerOpen(true);
      },
      timeMachine: timelinePublished
        ? () => {
            setState((s) => ({ ...s, year: TIME_MACHINE_START, layers: new Set([...s.layers, "plants"]) }));
          }
        : null,
    }),
    [
      setState,
      setSheetOpen,
      setLegendSheet,
      setStoryPickerOpen,
      current.diff,
      livePublished,
      timelinePublished,
    ],
  );

  // The "Guided stories" button on the map (owner, 2026-12-15): the stories are found without the welcome
  // card, which a phone never shows. Its × hides it for good in this browser.
  const [chipClosed, setChipClosed] = useState(chipWasClosed);
  const storyCount = playableStories(current.routes !== undefined);
  const chipShown = storyChipShown({
    closed: chipClosed,
    embed: state.embed,
    intro: intro.phase !== "done",
    storyOpen: state.story !== null || storyPickerOpen,
    selected: state.selected !== null,
    welcomeOnScreen: welcomeShown,
    phone,
    sheetOpen: sheetOpen || legendSheet,
    barsOpen: openBars !== "" && !barsFolded,
    playable: storyCount,
  });
  const storiesChip = chipShown && (
    <StoriesChip
      count={storyCount}
      compact={phone}
      onOpen={() => {
        setStoryPickerOpen(true);
      }}
      onClose={() => {
        rememberChipClosed();
        setChipClosed(true);
      }}
    />
  );

  // The grid next to a plant: asked for once a plant is first selected; a failure only means nothing is lit.
  const plantSelected = shownDetails?.kind === "plant";
  const [wantNearby, setWantNearby] = useState(false);
  if (plantSelected && !wantNearby) setWantNearby(true);
  const nearbyUrl = wantNearby && current.nearby ? assetUrl(config.dataBaseUrl, current.nearby) : null;
  const [nearbyData] = useAsync(nearbyUrl, (signal) => loadNearby(nearbyUrl ?? "", signal));
  const selectedId = state.selected;
  const around = useMemo(
    () =>
      plantSelected && selectedId && nearbyData?.status === "ready"
        ? aroundOf(nearbyData.value, selectedId)
        : null,
    [plantSelected, selectedId, nearbyData],
  );
  // Whether the plant is on the list of promised dates; a failure only means its card has no link to them.
  const promisesUrl = wantNearby && current.promises ? assetUrl(config.dataBaseUrl, current.promises) : null;
  const [promises] = useAsync(promisesUrl, (signal) => loadPromises(promisesUrl ?? "", signal));
  const promiseHref =
    plantSelected &&
    selectedId &&
    promises?.status === "ready" &&
    promises.value.projects.some((project) => project.id === selectedId)
      ? `${PATHS[state.lang].promises}#${assetSlug(selectedId)}`
      : null;

  // Photographs are asked for once, when something is first selected; a failure only means no picture.
  const [wantImages, setWantImages] = useState(false);
  if (state.selected !== null && !wantImages) setWantImages(true);
  const [images] = useAsync(wantImages ? "images/index.json" : null, (signal) =>
    loadImages(config.dataBaseUrl, signal),
  );

  const closeCapacity = useCallback(() => {
    setCapStation(null);
    setState((s) => ({ ...s, layers: new Set([...s.layers].filter((layer) => layer !== "capacity")) }));
  }, [setState, setCapStation]);

  const showStation = useCallback(
    (id: string) => {
      setCapStation(id);
      setState((s) => ({ ...s, layers: new Set([...s.layers, "capacity"]) }));
    },
    [setState, setCapStation],
  );

  // the card's X closes the card, not the layer: the map stays coloured until the filter is switched off,
  // and a new click on the map opens the card again
  const closeSolar = useCallback(() => {
    setSolarPoint(null);
    setSolarCardShut(true);
  }, []);

  const closeGas = useCallback(() => {
    setState((s) => ({ ...s, layers: new Set([...s.layers].filter((layer) => layer !== "gas")) }));
  }, [setState]);

  const closeAir = useCallback(() => {
    setAirCity(null);
    setState((s) => ({ ...s, air: false }));
  }, [setState, setAirCity]);

  const closeGeothermal = useCallback(() => {
    setGeoSite(null);
    setGeoPoint(null);
    setState((s) => ({ ...s, layers: new Set([...s.layers].filter((layer) => layer !== "geothermal")) }));
  }, [setState, setGeoSite]);

  const closeDetails = useCallback(() => {
    setState((s) => ({ ...s, selected: null }));
  }, [setState]);

  const panelFallback = (reset: () => void) => (
    <p className={styles.panelError} role="alert">
      {t("panelFailed")}{" "}
      <button type="button" className={styles.linkButton} onClick={reset}>
        {t("retry")}
      </button>
    </p>
  );

  return (
    <>
      {mapWanted && (
        <ErrorBoundary
          area="map"
          fallback={(reset, error) =>
            // the map's code did not arrive: a connection problem, not the browser's WebGL (Faza 56)
            error instanceof ChunkLoadError ? (
              <ErrorScreen
                title={t("chunkFailedTitle")}
                body={t("chunkFailedBody")}
                onRetry={reset}
                retryLabel={t("reload")}
              />
            ) : (
              <ErrorScreen title={t("mapFailedTitle")} body={t("mapFailedBody")} onRetry={reset} />
            )
          }
        >
          <Suspense fallback={<LoadingScreen label={t("mapLoading")} />}>
            <MapView
              tiles={tiles}
              regionBounds={regionBounds(current)}
              spotlight={shownSpotlight}
              storyMarks={storyMarks}
              around={around}
              chargerBands={chargerBands}
              solar={solarPicture}
              {...(solarOn || geoOn ? { onPoint: pickPoint } : {})}
              maptilerKey={config.maptilerKey}
              live={liveOverlay}
              gas={gasFeatures}
              timeline={timelineFeatures}
              geothermal={geoMapFeatures}
              union={unionMap}
              oil={oilDoc}
              onOilSite={pickOilSite}
              capacity={capOn ? capFeatures : null}
              onCapacityStation={pickCapStation}
              gasStorage={gasOn ? storagePoints : null}
              lngTerminals={gasOn ? lngPoints : null}
              air={airFeatures}
              gasFlow={flowPoints}
              gasBorder={borderArrows}
              gasLit={gasLit}
              onGasStorage={pickStorage}
              onLng={pickLng}
              onAirCity={pickAirCity}
              onGasCrossing={pickCrossing}
              onGasHover={setGasHover}
              onGeothermalSite={pickGeoSite}
              attribution={i18n.attribution(sources)}
              shortAttribution={i18n.shortAttribution(sources)}
              theme={theme}
              state={mapState}
              onViewChange={onViewChange}
              onInView={setSeen}
              onSelect={onSelect}
              onSelectionMissing={missing.onMissing}
              onBasemap={setBasemap}
              onReady={onReady}
              intro={intro.map}
              onIntroReady={intro.onMapReady}
              onIntroDone={intro.onMapDone}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {state.page === "compare" ? (
        <ErrorBoundary area="compare" fallback={panelFallback}>
          <Suspense fallback={<LoadingScreen label={t("loadingData")} />}>
            <CompareView
              dataBaseUrl={config.dataBaseUrl}
              compare={state.compare}
              setState={setState}
              theme={theme}
            />
          </Suspense>
        </ErrorBoundary>
      ) : state.page === "air" ? (
        <ErrorBoundary area="air page" fallback={panelFallback}>
          <Suspense fallback={<LoadingScreen label={t("loadingData")} />}>
            <AirView
              dataBaseUrl={config.dataBaseUrl}
              city={state.airCity}
              vs={state.airVs}
              setState={setState}
              theme={theme}
              onWinterPicture={(id) => {
                setAirPictureCity(id);
                setAirPicture("airwinter");
                setDayCardOpen(true);
              }}
            />
          </Suspense>
        </ErrorBoundary>
      ) : state.page === "energy" ? (
        <ErrorBoundary area="energy" fallback={panelFallback}>
          <Suspense fallback={<LoadingScreen label={t("loadingData")} />}>
            <EnergyView
              dataBaseUrl={config.dataBaseUrl}
              energy={state.energy}
              setState={setState}
              theme={theme}
              embed={state.embed}
            />
          </Suspense>
        </ErrorBoundary>
      ) : (
        <>
          {state.embed && (
            <a
              className={styles.embedLink}
              href={fullSiteHref(state)}
              target="_blank"
              rel="noopener"
              data-embed-link
            >
              {t("embedOpenFull")}
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
          )}
          {!state.embed && (
            <div className={styles.mobileBar}>
              <button
                type="button"
                className={styles.sheetToggle}
                aria-expanded={sheetOpen}
                aria-controls="settings-panel"
                onClick={() => {
                  setLegendSheet(false);
                  setSheetOpen((open) => !open);
                }}
              >
                {sheetOpen ? (
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
                {sheetOpen ? t("closeSettings") : t("openSettings")}
              </button>
              <button
                type="button"
                className={styles.legendToggle}
                aria-expanded={legendSheet}
                aria-controls="map-legend"
                aria-label={legendSheet ? t("legendClose") : t("legendOpen")}
                onClick={() => {
                  setSheetOpen(false);
                  setLegendSheet((open) => !open);
                }}
              >
                {legendSheet ? (
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <List size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
                {t("legendOpen")}
              </button>
            </div>
          )}

          {!state.embed && (
            <aside
              id="settings-panel"
              className={styles.side}
              data-map-cover
              data-open={sheetOpen}
              data-folded={sideFolded}
              aria-label={t("panelLabel")}
            >
              <ErrorBoundary area="side-panel" fallback={panelFallback}>
                <SidePanel
                  state={state}
                  setState={setState}
                  statsUrl={assetUrl(config.dataBaseUrl, current.stats)}
                  diffUrl={current.diff ? assetUrl(config.dataBaseUrl, current.diff) : null}
                  onLocate={locateAndShowMap}
                  theme={theme}
                  timeMachine={current.timeline !== undefined}
                  emptyLayers={seen.emptyLayers}
                  zoomIn={seen.zoomIn}
                  {...(zoomTo ? { onZoomTo: zoomTo } : {})}
                  unpublished={unpublished}
                  onSpotlight={setSpotlight}
                  plantGridUrl={current.plantGrid ? assetUrl(config.dataBaseUrl, current.plantGrid) : null}
                  viewBounds={seen.bounds}
                  fastChargersUrl={
                    current.fastChargers ? assetUrl(config.dataBaseUrl, current.fastChargers) : null
                  }
                />
              </ErrorBoundary>
            </aside>
          )}

          {!state.embed && (
            <button
              type="button"
              className={styles.sideFold}
              data-folded={sideFolded}
              aria-expanded={!sideFolded}
              aria-controls="settings-panel"
              aria-label={t(sideFolded ? "sideUnfold" : "sideFold")}
              title={t(sideFolded ? "sideUnfold" : "sideFold")}
              onClick={() => {
                foldSide(!sideFolded);
              }}
            >
              {sideFolded ? (
                <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          )}

          {story && !state.selected && (
            <aside className={styles.details} data-map-cover>
              <ErrorBoundary area="story" fallback={panelFallback}>
                <StoryCard
                  story={story}
                  step={storyStep}
                  onStep={setStoryStep}
                  onLeave={leaveStory}
                  travel={travel}
                />
              </ErrorBoundary>
            </aside>
          )}

          {!online && (
            <div className={styles.alert}>
              <OfflineNotice />
            </div>
          )}

          {online && !alert && !story && !state.live && nothingShown(state.layers, seen.emptyLayers) && (
            <div className={styles.alert}>
              <EmptyMapNotice
                onReset={
                  filtersAreDefault(state)
                    ? undefined
                    : () => {
                        setState(resetFilters);
                      }
                }
              />
            </div>
          )}

          {online && alert && !story && (
            <div className={styles.alert}>
              <ErrorBoundary area="alert" fallback={() => null}>
                <AlertBanner alert={alert} onShow={showAlert} onClose={closeAlert} />
              </ErrorBoundary>
            </div>
          )}

          {welcomeShown && !story && !storyPickerOpen && oilSite === null && (
            <aside className={`${styles.details} ${styles.welcome}`}>
              <Welcome entries={welcomeEntries} onClose={dismissWelcome} support={config.support} />
            </aside>
          )}

          {/* not the welcome card's slot: that one is hidden on a phone, and the picker opens there too */}
          {storyPickerOpen && !state.selected && (
            <aside className={styles.details}>
              <StoryPicker
                onSelect={(key) => {
                  setStoryPickerOpen(false);
                  dismissWelcome();
                  setState((s) => ({ ...s, story: key }));
                }}
                onClose={() => setStoryPickerOpen(false)}
                hasRoutes={current.routes !== undefined}
              />
            </aside>
          )}

          {state.selected && (
            <aside className={styles.details} aria-label={t("detailsLabel")} data-map-cover>
              <ErrorBoundary area="details" fallback={panelFallback}>
                <DetailsPanel
                  id={state.selected}
                  selection={shownDetails}
                  preview={preview}
                  notFound={missing.notFound}
                  onClose={closeDetails}
                  around={around}
                  promiseHref={promiseHref}
                  mix={
                    liveDoc && shownDetails?.kind === "charger"
                      ? mixNow(liveDoc, shownDetails.country, liveNow)
                      : null
                  }
                  photo={
                    images?.status === "ready" && images.value.kind === "ready"
                      ? photoOf(images.value.index, config.dataBaseUrl, state.selected)
                      : null
                  }
                />
              </ErrorBoundary>
            </aside>
          )}

          {oilDoc && oilSite !== null && (
            <aside className={styles.details} aria-label={t("detailsLabel")} data-map-cover>
              <ErrorBoundary area="oil site" fallback={panelFallback}>
                <OilSiteCard
                  doc={oilDoc}
                  id={oilSite}
                  onClose={() => {
                    setOilPick(null);
                  }}
                />
              </ErrorBoundary>
            </aside>
          )}

          <div id="map-legend" className={styles.legend} data-open={legendSheet}>
            <Legend
              // a phone's legend sheet opens spread out, whatever was chosen for the folded legend before
              key={legendSheet ? "sheet" : "map"}
              theme={theme}
              compact={
                !legendSheet &&
                (state.selected !== null || oilSite !== null || state.embed || welcomeShown || narrowWindow)
              }
              distribution={state.layers.has("distribution")}
              chargers={state.layers.has("chargers")}
              chargersBanded={chargerBands !== null}
              extraction={state.layers.has("extraction")}
              geothermal={state.layers.has("geothermal")}
              union={state.layers.has("union") ? unionLegend : null}
              oil={state.layers.has("oil") ? oilLegend : null}
              gas={state.layers.has("gas")}
              cities={state.layers.has("cities")}
              inView={seen}
              onSpotlight={setSpotlight}
              technologies={state.technologies}
              plantsOn={state.layers.has("plants")}
              onTechnologies={(technologies) => {
                setState((s) => ({ ...s, technologies, layers: new Set([...s.layers, "plants"]) }));
              }}
            />
          </div>

          {/* a phone: the button floats over the map's bottom edge, from a strip of no height above the bars */}
          {phone && storiesChip && <div className={styles.chipAnchor}>{storiesChip}</div>}

          <div
            ref={dockRef}
            className={styles.dock}
            data-map-foot
            data-size={dockSize}
            {...(barsFolded ? { "data-folded": "" } : {})}
          >
            {/* a computer: the first in the column along the bottom, so it stacks with the bars */}
            {!phone && storiesChip}
            {openBars !== "" && !barsFolded && (
              <DockHandle size={dockSize} onSize={setDockSize} measure={measureDock} preview={previewDock} />
            )}
            {openBars !== "" && (
              <button
                type="button"
                className={styles.dockFold}
                aria-expanded={!barsFolded}
                onClick={() => {
                  setFoldedBars(barsFolded ? null : openBars);
                }}
              >
                {barsFolded ? (
                  <ChevronUp size={15} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
                )}
                {t(barsFolded ? "barsUnfold" : "barsFold")}
              </button>
            )}
            {capOn && (
              <div className={styles.liveSlot}>
                <ErrorBoundary area="capacity" fallback={panelFallback}>
                  <CapacityBar
                    data={capData}
                    theme={theme}
                    selected={capStation}
                    onSelect={setCapStation}
                    onRetry={retryCap}
                    onClose={closeCapacity}
                  />
                </ErrorBoundary>
              </div>
            )}
            {solarShown && (
              <div className={styles.liveSlot}>
                <ErrorBoundary area="solar" fallback={panelFallback}>
                  <SolarBar
                    data={solarData}
                    point={solarPoint}
                    onRetry={retrySolar}
                    onClose={closeSolar}
                    capacity={capData}
                    onStation={showStation}
                    home={homeDoc}
                    planes={roofPlanes?.status === "ready" ? roofPlanes.value : null}
                  />
                </ErrorBoundary>
              </div>
            )}
            {/* a crossing just opened from its arrow comes first, above the gas bars */}
            {shownFlows !== null && crossingPick !== null && (
              <div className={`${styles.liveSlot} ${styles.pinned}`}>
                <ErrorBoundary area="gas crossing" fallback={panelFallback}>
                  <GasCrossingBar
                    flows={shownFlows}
                    id={crossingPick}
                    day={borderDay}
                    onClose={closeCrossing}
                  />
                </ErrorBoundary>
              </div>
            )}
            {(flowsShown || storageShown || lngShown) && (
              // one card for the gas layer; folded, the gas day stays as one row: its arrows are what the reader
              // folded the cards to see
              <div className={`${styles.liveSlot} ${flowsShown ? styles.staysFolded : ""}`}>
                <ErrorBoundary area="gas" fallback={panelFallback}>
                  <GasBar
                    tab={gasTab}
                    onTab={setGasTab}
                    onClose={closeGas}
                    folded={barsFolded}
                    slots={{
                      flows: flowsShown ? (
                        <ErrorBoundary area="gas flows" fallback={panelFallback}>
                          <GasFlowBar
                            embedded
                            folded={barsFolded}
                            data={flowData}
                            onClose={closeGas}
                            onDay={showFlowDay}
                            onCrossing={setGasHover}
                            onPickCrossing={pickCrossing}
                          />
                        </ErrorBoundary>
                      ) : null,
                      storage: storageShown ? (
                        <ErrorBoundary area="gas storage" fallback={panelFallback}>
                          <GasStorageBar
                            embedded
                            data={storageData}
                            onClose={closeGas}
                            picked={storagePick}
                            theme={theme}
                            view={storageView}
                            onView={setStorageView}
                            analysis={storageDays}
                            onRetryAnalysis={retryStorageDays}
                          />
                        </ErrorBoundary>
                      ) : null,
                      lng: lngShown ? (
                        <ErrorBoundary area="LNG terminals" fallback={panelFallback}>
                          <LngBar embedded data={lngData} onClose={closeGas} picked={lngPick} />
                        </ErrorBoundary>
                      ) : null,
                    }}
                  />
                </ErrorBoundary>
              </div>
            )}
            {airOn && (
              // until the card's code and its data are both there the slot keeps the room the list will take:
              // the card filled it only then and pushed everything above it up (shifts of 0.16 to 0.23,
              // measured 22 December 2026)
              <div
                className={styles.liveSlot}
                {...(!airData || airData.status === "loading" ? { "data-hold": "" } : {})}
              >
                <ErrorBoundary area="air quality" fallback={panelFallback}>
                  <Suspense fallback={null}>
                    <AirBar
                      data={airData}
                      theme={theme}
                      selected={airCity}
                      onSelect={setAirCity}
                      onRetry={retryAir}
                      onClose={closeAir}
                      dataBaseUrl={config.dataBaseUrl}
                      onOpenPage={openAirPage}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )}
            {geoOn && (
              <div className={styles.liveSlot}>
                <ErrorBoundary area="geothermal" fallback={panelFallback}>
                  <GeothermalBar
                    data={geoData}
                    theme={theme}
                    selected={geoSite}
                    onSelect={setGeoSite}
                    onRetry={retryGeo}
                    onClose={closeGeothermal}
                    point={geoPoint}
                    onClearPoint={clearGeoPoint}
                    statsUrl={assetUrl(config.dataBaseUrl, current.stats)}
                    springs={springs}
                  />
                </ErrorBoundary>
              </div>
            )}
            {state.year !== null && (
              <div className={styles.liveSlot}>
                <ErrorBoundary area="timeline" fallback={panelFallback}>
                  <TimeBar
                    data={timelineData}
                    year={state.year}
                    scope={timelineScope}
                    theme={theme}
                    onYear={onYear}
                    onRetry={retryTimeline}
                  />
                </ErrorBoundary>
              </div>
            )}
            {state.live && (
              <div className={styles.liveSlot}>
                <ErrorBoundary area="live" fallback={panelFallback}>
                  <LiveBar
                    data={shownLiveData}
                    index={liveIndex}
                    now={liveNow}
                    days={recordDays}
                    day={recordDay}
                    onDay={onLiveDay}
                    theme={theme}
                    mapCenter={state.view}
                    onHour={onLiveHour}
                    onRetry={recordDay ? retryDay : retryLive}
                    onClose={closeLive}
                    learnHref={PATHS[i18n.lang].learn}
                    autoplay={liveAutoplay}
                  />
                </ErrorBoundary>
              </div>
            )}
            <StatusBar
              current={current}
              dataBaseUrl={config.dataBaseUrl}
              basemap={basemap}
              basemapExpected={config.maptilerKey !== null}
              map={mapApi}
              onShortcuts={state.embed ? undefined : onShortcuts}
              onDayCard={
                liveDoc && !state.embed
                  ? () => {
                      setDayCardOpen(true);
                    }
                  : undefined
              }
            >
              {liveDoc && !state.embed && (
                <ErrorBoundary area="green" fallback={() => null}>
                  <GreenLight
                    live={liveDoc}
                    now={liveNow}
                    onShow={showGenerating}
                    onShowFossil={showFossil}
                    learnHref={PATHS[i18n.lang].learn}
                    renewables={renewables?.status === "ready" ? renewables.value : null}
                    households={households?.status === "ready" ? households.value : null}
                    usual={usual?.status === "ready" ? usual.value : null}
                    transitionHref={PATHS[i18n.lang].transition}
                    onOpen={askForGoal}
                    onShowComing={showComing}
                  />
                </ErrorBoundary>
              )}
            </StatusBar>
          </div>
        </>
      )}
      {/* the pictures open over any page: the air page offers its winter's */}
      {dayCardOpen && !state.embed && (
        <ErrorBoundary area="day-card" fallback={() => null}>
          <DayCardDialog
            open
            onClose={() => {
              setDayCardOpen(false);
              setPictureMonth(null);
              setGasPicture(null);
              setCapitaPicture(null);
              setGeoPicture(null);
              setAirPicture(null);
              setAirPictureCity(null);
            }}
            month={pictureMonth}
            {...(gasPicture
              ? { start: gasPicture }
              : capitaPicture
                ? { start: capitaPicture }
                : geoPicture
                  ? { start: geoPicture }
                  : airPicture
                    ? { start: airPicture }
                    : {})}
            airWinter={AIR_WINTER}
            airCity={airPictureCity ?? state.airCity}
            geothermal={geoStats?.status === "ready" ? geoStats.value : null}
            geothermalWaiting={geoStats === null || geoStats.status === "loading"}
            solar={solarCapita?.status === "ready" ? solarCapita.value : null}
            solarWaiting={solarCapita === null || solarCapita.status === "loading"}
            flows={
              flowData?.status === "ready" && flowData.value.kind === "ready" ? flowData.value.flows : null
            }
            flowsWaiting={flowData === null || flowData.status === "loading"}
            lng={lngData?.status === "ready" && lngData.value.kind === "ready" ? lngData.value.lng : null}
            lngWaiting={lngData === null || lngData.status === "loading"}
            storageWaiting={storageData === null || storageData.status === "loading"}
            live={liveDoc}
            storage={
              storageData?.status === "ready" && storageData.value.kind === "ready"
                ? storageData.value.storage
                : null
            }
            now={liveNow}
            dataBaseUrl={config.dataBaseUrl}
          />
        </ErrorBoundary>
      )}
    </>
  );
}
