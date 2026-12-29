import "maplibre-gl/dist/maplibre-gl.css";

import {
  addProtocol,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  GeoJSONSource,
  setWorkerUrl,
  type LngLatBoundsLike,
  type MapGeoJSONFeature,
  type Point,
  type PointLike,
  type StyleSpecification,
} from "maplibre-gl";
// Vite bundles MapLibre's worker (with its shared chunk) and gives us its URL; MapLibre would otherwise look
// for the worker next to its own module file, which does not exist after bundling.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { Protocol } from "pmtiles";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { FeatureCollection, Point as GeoPoint } from "geojson";

import type { CrossingProperties } from "../data/gasFlows";
import { flowPair, labelPriority, type LiveOverlay } from "../data/live";
import { oilFeatures, type OilSites } from "../data/oilSites";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { useI18n } from "../i18n";
import { coverOffset, freeArea } from "./cover";
import { DEFAULT_VIEW, type AppState } from "../state/url";
import { composeStyle, loadBasemap, type Basemap } from "./basemap";
import { foldCreditsWhenNarrow, showCredits } from "./credits";
import { labelControls } from "./controlLabels";
import {
  dataLayers,
  dataSources,
  FLOW_DASH_LAYER,
  CAPACITY_LAYER,
  CHARGER_OVERVIEW_LAYER,
  GAS_BORDER_HIT_LAYER,
  GAS_DASH_LAYER,
  GAS_STORAGE_LAYER,
  LNG_LAYER,
  AIR_LAYER,
  GEOTHERMAL_POTENTIAL_LAYER,
  GEOTHERMAL_SITES_LAYER,
  GEOTHERMAL_SPRINGS_LAYER,
  GRID_SOURCE,
  INTERACTIVE_LAYERS,
  LAYER_PREFIX,
  LINE_GLOW_LAYER,
  optedIn,
  SELECTABLE,
  SELECTED_RING_STROKE,
  SELECTED_RING_SUFFIX,
  type TileUrls,
} from "./layers";
import {
  GAS_BORDER_SOURCE,
  OIL_SITES_LAYER,
  TRAVEL_SOURCE,
  UNION_LINES_LAYER,
  UNION_SITES_LAYER,
} from "./sources";
import type { MarkProperties } from "../stories/marks";
import type { Traveller } from "../stories/travel";
import type { Band } from "../data/greenShare";
import type { Around } from "../data/nearby";
import type { SolarImage } from "../data/solar";
import type { StyleState } from "./filters";
import { firstViewBounds } from "./firstView";
import { fitZoom, MARK_MARGIN } from "./frame";
import { BREATH_EVERY_MS, BREATH_FADE_MS, BREATH_STEP_MS, breathes, breathPeak } from "./glowBreath";
import type { Spotlight } from "./spotlight";
import { provideImages } from "./plantIcons";
import { inView, sameInView, NOTHING_IN_VIEW, type InView } from "./inView";
import { shownLabels } from "./labelCollision";
import {
  flightPlan,
  INTRO_STAGE_AT,
  introEnd,
  SETTLE_DELAY_MS,
  type Camera,
  type Flight,
} from "./introFlight";
import { INTRO_SETTLE, introLayers, introStyle, type IntroStage } from "./introStyle";
import { pulseWidth, SELECTION_PULSE_MS } from "./selectionPulse";
import { PALETTES, type Theme } from "./palette";
import { fromProperties, toSelection, type Selection } from "./selection";
import { drawPicture, pictureBasemap, pictureStyle } from "./pictureMap";
import { canvasToBlob, composeSnapshot } from "./snapshot";
import { FLOW_CYCLE_MS, FLOW_STEPS, stepAt, stepPattern } from "./flowAnimation";
import { arrowShapes } from "./gasArrows";
import {
  geoSiteTooltip,
  heatTooltip,
  oilTooltip,
  springTooltip,
  timelineTooltip,
  tooltipFor,
  unionTooltip,
} from "./tooltip";
import { useMediaQuery } from "../app/useMediaQuery";
import styles from "./MapView.module.css";

/** Follows the visitor's "reduce motion" preference, live. */
function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

/** The time machine's layers of plants drawn from the timeline (layers.ts). */
const TIMELINE_LAYERS = [`${LAYER_PREFIX}timeline-running`, `${LAYER_PREFIX}timeline-closed`];

/** The map's own limits; the intro lifts them while it flies in from the globe and puts them back. */
const MIN_ZOOM = 3;
const INTRO_MIN_ZOOM = 1.5;
const regionMaxBounds = (bounds: [number, number, number, number]): LngLatBoundsLike => [
  [bounds[0] - 12, bounds[1] - 8],
  [bounds[2] + 12, bounds[3] + 8],
];

let initialized = false;
function initMapLibre(): void {
  if (initialized) return;
  setWorkerUrl(workerUrl);
  addProtocol("pmtiles", new Protocol().tile);
  initialized = true;
}

/** How a guided story looks at the map: tilted (degrees from straight down) and turned (degrees from north). */
export interface Tilt {
  pitch: number;
  bearing: number;
}

export interface MapApi {
  flyTo: (lng: number, lat: number, zoom: number) => void;
  /**
   * The same, for a move the reader did not ask for by name (a step of a guided story): unhurried, and
   * a plain jump for readers who asked their system for less motion. With `keep`, those places (a step's
   * marks) land in the part of the map no panel hides, the zoom going out as far as they need (map/frame.ts).
   */
  travelTo: (
    lng: number,
    lat: number,
    zoom: number,
    tilt?: Tilt,
    keep?: readonly { lng: number; lat: number }[],
  ) => void;
  /** Back to a flat map facing north, if a story left it tilted or turned; otherwise nothing. */
  level: () => void;
  /** A guided story's point of light and the trail behind it; null takes both off the map. */
  showTraveller: (traveller: Traveller | null) => void;
  /** A PNG of the current view with the credits written into the picture. */
  snapshot: () => Promise<Blob>;
}

/** Credit for the basemap under our data, as its terms ask for it. */
interface Props {
  tiles: TileUrls;
  regionBounds: [number, number, number, number];
  maptilerKey: string | null;
  /** Localised attribution for the data this build is made of. */
  attribution: string;
  /** The same sources in short, shown while the full line is folded. */
  shortAttribution: string;
  /** live flows and prices for the selected hour, or null when the layer is off */
  live: LiveOverlay | null;
  /** gas production per country, or null when the layer is off */
  gas: FeatureCollection | null;
  /** retired plants for the time machine's year, or null when it is off */
  timeline: FeatureCollection | null;
  /** geothermal potential and sites (Faza 21), or null while the layer is off */
  geothermal?: FeatureCollection | null;
  /** the Union list projects (Faza U), schematic, or null while the layer is off */
  union?: FeatureCollection | null;
  /** oil terminals and refineries, or null while the layer is off */
  oil?: OilSites | null;
  /** an oil terminal or a refinery was clicked on the map */
  onOilSite?: (id: string) => void;
  /** a geothermal site was clicked on the map */
  onGeothermalSite?: (id: string) => void;
  /** HEP ODS substations by acceptance category (Faza 25), or null while the layer is off */
  capacity?: FeatureCollection | null;
  /** a HEP ODS substation was clicked on the map */
  onCapacityStation?: (id: string) => void;
  /** gas storage facilities as points, while the gas layer is on (data/gasStorage.ts) */
  gasStorage?: FeatureCollection | null;
  /** LNG terminals as points, while the gas layer is on (data/lngTerminals.ts) */
  lngTerminals?: FeatureCollection | null;
  /** the air quality cities (Faza Z, data/air.ts), only in a build with that feature and while it is on */
  air?: FeatureCollection | null;
  /** an air quality city was clicked: its bar opens it */
  onAirCity?: (id: string) => void;
  /** the gas system's points with the shown day's flow, while the gas layer is on (data/gasFlows.ts) */
  gasFlow?: FeatureCollection | null;
  /** the net flow across each gas border crossing on that day, drawn as arrows (data/gasFlows.ts, gasArrows.ts) */
  gasBorder?: FeatureCollection<GeoPoint, CrossingProperties> | null;
  /** one crossing lit, the others receding: pointed at here or in the gas bar */
  gasLit?: string | null;
  /** the marks of the guided story's step (stories/marks.ts), or null when it has none */
  storyMarks?: FeatureCollection<GeoPoint, MarkProperties> | null;
  /** a storage facility was clicked: the gas layer's bar opens it */
  onGasStorage?: (id: string) => void;
  /** an LNG terminal was clicked: its bar opens it */
  onLng?: (id: string) => void;
  /** a border crossing was clicked: its card opens */
  onGasCrossing?: (id: string) => void;
  /** the pointer came onto a border crossing (its id) or left it (null) */
  onGasHover?: (id: string | null) => void;
  theme: Theme;
  state: AppState;
  /** one technology or voltage lit from the legend or the overview (spotlight.ts) */
  spotlight?: Spotlight;
  /** the solar potential picture, while that layer is on and published (data/solar.ts) */
  solar?: SolarImage | null;
  /** a click on the map that hit nothing: where it was (the solar layer reads a value there) */
  onPoint?: (point: { lng: number; lat: number }) => void;
  /** the grid next to the selected plant, lit on the map (data/nearby.ts) */
  around?: Around | null;
  /** each country's band of green electricity right now, while the charging stations are shown */
  chargerBands?: Record<string, Band> | null;
  onViewChange: (view: { lng: number; lat: number; zoom: number }) => void;
  onSelect: (selection: Selection | null) => void;
  /** the selected object is in none of the tiles loaded once the map has settled (Faza 56, 4.4a) */
  onSelectionMissing?: (id: string) => void;
  onBasemap: (kind: Basemap["kind"]) => void;
  onReady: (api: MapApi) => void;
  /** what kinds of things are on screen, after every settle; the legend plays down the rest */
  onInView: (view: InView) => void;
  /**
   * The first-visit intro (Faza 22): `hold` waits on the globe with the grid dark, `play` flies down to the
   * usual first view and lights the grid up, null is the ordinary map. Only a first visit without state in
   * the link has one, so it is set from the start or never; once null it stays null.
   */
  intro?: "hold" | "play" | null;
  /** the intro's first frame is drawn: it may play */
  onIntroReady?: () => void;
  /** the camera has arrived and the map is settling: the overlay may hand over */
  onIntroDone?: () => void;
}

const HIT_TOLERANCE_PX = 6;
/** Gap between the pointer and the tooltip, so the cursor never covers the first letters. */
const TOOLTIP_OFFSET_PX = 14;

/** The feature under the pointer, addressed the way feature state needs it. */
interface Hovered {
  source: string;
  sourceLayer: string;
  id: string;
}

/** How much a panel over the map must grow or shrink before a flight's target follows it. */
const COVER_FOLLOW_MIN_PX = 24;

export function MapView(props: Props) {
  const { tiles, regionBounds, maptilerKey, attribution, theme, state, live, gas, timeline } = props;
  const spotlight = props.spotlight ?? null;
  const around = props.around ?? null;
  const chargerBands = props.chargerBands ?? null;
  const geothermal = props.geothermal ?? null;
  const union = props.union ?? null;
  const oil = props.oil ?? null;
  const oilRef = useRef(oil);
  const capacity = props.capacity ?? null;
  const gasStorage = props.gasStorage ?? null;
  const lngTerminals = props.lngTerminals ?? null;
  const air = props.air ?? null;
  const gasFlow = props.gasFlow ?? null;
  const storyMarks = props.storyMarks ?? null;
  const gasBorder = props.gasBorder ?? null;
  const gasLit = props.gasLit ?? null;
  const { onGasStorage, onLng, onGasCrossing, onGasHover, onAirCity } = props;
  const solar = props.solar ?? null;
  const { onViewChange, onSelect, onBasemap, onReady, onInView, onGeothermalSite, onCapacityStation } = props;
  const { onOilSite } = props;
  const { onPoint, onSelectionMissing } = props;
  const intro = props.intro ?? null;
  const { onIntroReady, onIntroDone } = props;
  const i18n = useI18n();
  const { t } = i18n;
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  /** stops the last flight's watch on the panels over the map (see flyTo) */
  const followCovers = useRef<(() => void) | null>(null);
  // "ready" means the most recently applied style has finished rendering, so tests and users never act
  // on a map that is still showing the previous filters.
  const appliedStyle = useRef<StyleSpecification | null>(null);
  const [idleStyle, setIdleStyle] = useState<StyleSpecification | null>(null);
  // Same fact for the animation loop, which must not repaint before the new style has settled: a map
  // that is repainted every frame never becomes idle, and "ready" would never arrive.
  const settledRef = useRef(false);
  const [basemap, setBasemap] = useState<{ theme: Theme; value: Basemap } | null>(null);
  const palette = PALETTES[theme];

  // Map handlers are registered once; they read the latest callbacks and selection through refs,
  // which are synchronised after every render (never during it).
  const callbacks = useRef({
    onViewChange,
    onSelect,
    onSelectionMissing,
    onInView,
    onOilSite,
    onGeothermalSite,
    onCapacityStation,
    onGasStorage,
    onLng,
    onGasCrossing,
    onGasHover,
    onAirCity,
    onPoint,
    onIntroReady,
    onIntroDone,
  });
  const inViewRef = useRef<InView>(NOTHING_IN_VIEW);
  // the gas border crossings as last given, for the map's own handlers (arrows, tooltip)
  const gasBorderRef = useRef(gasBorder);
  const selectedRef = useRef(state.selected);
  const i18nRef = useRef(i18n);
  const creditsRef = useRef(attribution);
  // the picture's style, made only when a picture is asked for (pictureMap.ts)
  const pictureRef = useRef<(() => StyleSpecification) | null>(null);
  const shortCredits =
    basemap?.value.kind === "maptiler"
      ? `${props.shortAttribution}, ©\u00a0MapTiler`
      : props.shortAttribution;
  useLayoutEffect(() => {
    callbacks.current = {
      onViewChange,
      onSelect,
      onSelectionMissing,
      onInView,
      onGeothermalSite,
      onOilSite,
      onCapacityStation,
      onGasStorage,
      onLng,
      onGasCrossing,
      onGasHover,
      onAirCity,
      onPoint,
      onIntroReady,
      onIntroDone,
    };
    selectedRef.current = state.selected;
    oilRef.current = oil;
    i18nRef.current = i18n;
    creditsRef.current = attribution;
  });
  // Hover is handled outside React on purpose: it changes at pointer speed, and a re-render or a new
  // style per mouse move would make the map stutter. Feature state highlights, a plain element shows.
  const hoveredRef = useRef<Hovered | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  // Id whose details were already delivered, so idle events do not resolve it again.
  const resolvedRef = useRef<string | null>(null);
  // The intro (Faza 22): while it runs the camera is not the reader's, so it is not written to the link,
  // and the map's limits are lifted. `flight` is set once the map exists; the stage advances on timers.
  const introActiveRef = useRef(intro !== null);
  const introReadyRef = useRef(false);
  // where the intro lands, known as soon as the map exists (the plan reaches the style once it has loaded)
  const introFinalRef = useRef<Camera | null>(null);
  // the flight reached the landing on its own: the end of the intro leaves the camera to the reader
  const introLandedRef = useRef(false);
  const [flight, setFlight] = useState<{ plan: Flight } | null>(null);
  const [introStage, setIntroStage] = useState<IntroStage>(0);
  const stage: IntroStage | null = intro === null ? null : introStage;

  // Create the map once.
  useEffect(() => {
    if (!container.current) return;
    initMapLibre();
    const initial = state.view;
    const map = new MapLibreMap({
      container: container.current,
      style: { version: 8, sources: {}, layers: [] },
      ...(initial
        ? { center: [initial.lng, initial.lat], zoom: initial.zoom }
        : { center: [DEFAULT_VIEW.lng, DEFAULT_VIEW.lat], zoom: DEFAULT_VIEW.zoom }),
      minZoom: MIN_ZOOM,
      maxZoom: 17,
      maxBounds: regionMaxBounds(regionBounds),
      // the credits and the scale are added by their own effect below, which follows the shown sources
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    // the signs of plant types and the marks' clear room are drawn when a style first asks for them
    // (plantIcons.ts)
    const stopSigns = provideImages(map);
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    // The attribution line grows with every data source and wraps on narrow windows, so its height is
    // measured and published as a CSS variable. Everything that sits along the bottom edge keeps clear
    // of it by that number instead of a guess (e2e/layout.spec.ts checks the result).
    const corner = container.current.querySelector(".maplibregl-ctrl-bottom-right");
    const shell = container.current.parentElement;
    let chrome: ResizeObserver | null = null;
    if (corner instanceof HTMLElement && shell) {
      chrome = new ResizeObserver(([entry]) => {
        const height = entry?.contentRect.height ?? corner.offsetHeight;
        shell.style.setProperty("--map-chrome", `${Math.ceil(height)}px`);
      });
      chrome.observe(corner);
    }
    if (!initial) {
      const { clientWidth, clientHeight } = container.current;
      map.fitBounds(firstViewBounds(regionBounds, clientWidth, clientHeight), {
        padding: 24,
        animate: false,
      });
    }
    if (introActiveRef.current) {
      // the view the map would open on is where the intro lands; it starts out on the globe
      const [lng, lat] = map.getCenter().toArray();
      const final: Camera = { center: [lng, lat], zoom: map.getZoom(), pitch: 0, bearing: 0 };
      const plan = flightPlan(final, container.current.clientWidth);
      introFinalRef.current = final;
      map.setMinZoom(INTRO_MIN_ZOOM);
      map.setMaxBounds(null);
      map.jumpTo(plan.start);
      map.once("load", () => {
        setFlight({ plan });
      });
    }

    const interactive = Object.keys(INTERACTIVE_LAYERS);
    const hit = (point: Point): MapGeoJSONFeature | undefined => {
      const present = interactive.filter((id) => map.getLayer(id));
      if (present.length === 0) return undefined;
      const box: [PointLike, PointLike] = [
        [point.x - HIT_TOLERANCE_PX, point.y - HIT_TOLERANCE_PX],
        [point.x + HIT_TOLERANCE_PX, point.y + HIT_TOLERANCE_PX],
      ];
      return map.queryRenderedFeatures(box, { layers: present })[0];
    };

    // geothermal sites and HEP ODS substations open their card instead of the asset details (they are not
    // in the tiles); the first layer listed that has something under the pointer wins
    const overlayHit = (point: Point): { layer: string; id: string } | null => {
      const layers = [
        AIR_LAYER,
        CAPACITY_LAYER,
        GEOTHERMAL_SITES_LAYER,
        LNG_LAYER,
        GAS_STORAGE_LAYER,
        GAS_BORDER_HIT_LAYER,
        OIL_SITES_LAYER,
      ];
      for (const layer of layers) {
        if (!map.getLayer(layer)) continue;
        const id: unknown = map.queryRenderedFeatures(point, { layers: [layer] })[0]?.properties.id;
        if (typeof id === "string") return { layer, id };
      }
      return null;
    };
    // A disc of the charger overview stands for the stations of an area, which are in the tiles only from
    // a closer zoom. A click on it goes there, to where they can be seen and clicked one by one.
    const chargerCell = (point: Point): { center: [number, number]; zoom: number } | null => {
      const layer = map.getLayer(CHARGER_OVERVIEW_LAYER);
      if (!layer) return null;
      const cell = map.queryRenderedFeatures(point, { layers: [CHARGER_OVERVIEW_LAYER] })[0];
      if (cell?.geometry.type !== "Point") return null;
      const [lng, lat] = cell.geometry.coordinates;
      if (lng === undefined || lat === undefined) return null;
      // the overview ends where the single stations begin: half a level past that
      return { center: [lng, lat], zoom: layer.maxzoom + 0.5 };
    };
    // a Union list project under the pointer (Faza U): not in the tiles and nothing to select, so a hover
    // or a tap shows what it is and that it is drawn schematically
    const unionHit = (point: Point): { title: string; detail: string | null } | null => {
      const layers = [UNION_SITES_LAYER, UNION_LINES_LAYER].filter((layer) => map.getLayer(layer));
      if (layers.length === 0) return null;
      const box: [PointLike, PointLike] = [
        [point.x - HIT_TOLERANCE_PX, point.y - HIT_TOLERANCE_PX],
        [point.x + HIT_TOLERANCE_PX, point.y + HIT_TOLERANCE_PX],
      ];
      const feature = map.queryRenderedFeatures(box, { layers })[0];
      return feature ? unionTooltip(feature.properties, i18nRef.current) : null;
    };
    map.on("click", (event) => {
      const overlay = overlayHit(event.point);
      const open =
        overlay?.layer === AIR_LAYER
          ? callbacks.current.onAirCity
          : overlay?.layer === CAPACITY_LAYER
            ? callbacks.current.onCapacityStation
            : overlay?.layer === GAS_STORAGE_LAYER
              ? callbacks.current.onGasStorage
              : overlay?.layer === LNG_LAYER
                ? callbacks.current.onLng
                : overlay?.layer === GAS_BORDER_HIT_LAYER
                  ? callbacks.current.onGasCrossing
                  : overlay?.layer === OIL_SITES_LAYER
                    ? callbacks.current.onOilSite
                    : callbacks.current.onGeothermalSite;
      if (overlay && open) {
        open(overlay.id);
        return;
      }
      const feature = hit(event.point);
      const cell = feature ? null : chargerCell(event.point);
      if (cell) {
        // not `essential`: under prefers-reduced-motion MapLibre jumps instead of flying (Faza 56)
        map.flyTo({ center: cell.center, zoom: cell.zoom });
        return;
      }
      // a Union list project ends on a substation or a plant of the map, which keeps its click; elsewhere on
      // the project a tap says what it is, as the pointer does
      const project = feature ? null : unionHit(event.point);
      if (project) {
        placeTooltip(project, event.point);
        return;
      }
      const selection = feature ? toSelection(feature) : null;
      resolvedRef.current = selection?.id ?? null;
      callbacks.current.onSelect(selection);
      if (!selection) callbacks.current.onPoint?.({ lng: event.lngLat.lng, lat: event.lngLat.lat });
    });
    const clearHover = (): void => {
      const previous = hoveredRef.current;
      if (previous && map.getSource(previous.source)) {
        map.removeFeatureState(previous, "hover");
      }
      hoveredRef.current = null;
      delete map.getContainer().dataset.hovered;
      if (tooltipRef.current) tooltipRef.current.hidden = true;
    };
    const showTooltip = (feature: MapGeoJSONFeature, point: Point): void => {
      const selection = toSelection(feature);
      if (selection) placeTooltip(tooltipFor(selection, i18nRef.current), point);
    };
    const placeTooltip = (
      { title, detail }: { title: string; detail: string | null },
      point: Point,
    ): void => {
      const tip = tooltipRef.current;
      if (!tip) return;
      const [titleEl, detailEl] = tip.children;
      if (titleEl) titleEl.textContent = title;
      if (detailEl) {
        detailEl.textContent = detail ?? "";
        (detailEl as HTMLElement).hidden = detail === null;
      }
      tip.hidden = false;
      // keep it inside the map: flip to the left of the pointer near the right edge, above near the bottom
      const { clientWidth, clientHeight } = map.getContainer();
      const x =
        point.x + TOOLTIP_OFFSET_PX + tip.offsetWidth > clientWidth
          ? point.x - TOOLTIP_OFFSET_PX - tip.offsetWidth
          : point.x + TOOLTIP_OFFSET_PX;
      const y =
        point.y + TOOLTIP_OFFSET_PX + tip.offsetHeight > clientHeight
          ? point.y - TOOLTIP_OFFSET_PX - tip.offsetHeight
          : point.y + TOOLTIP_OFFSET_PX;
      tip.style.transform = `translate(${Math.max(0, x)}px, ${Math.max(0, y)}px)`;
    };
    // the time machine's plants from the timeline are not in the tiles: a tooltip, nothing to select
    const timelineHit = (point: Point): { title: string; detail: string | null } | null => {
      const layers = TIMELINE_LAYERS.filter((layer) => map.getLayer(layer));
      if (layers.length === 0) return null;
      const feature = map.queryRenderedFeatures(point, { layers })[0];
      return feature ? timelineTooltip(feature.properties, i18nRef.current) : null;
    };
    // the border crossing under the pointer, told to the app only when it changes
    let crossingHovered: string | null = null;
    const hoverCrossing = (id: string | null): void => {
      if (id === crossingHovered) return;
      crossingHovered = id;
      callbacks.current.onGasHover?.(id);
    };
    const geothermalHit = (point: Point): { title: string; detail: string | null } | null => {
      for (const [layer, describe] of [
        [GEOTHERMAL_SITES_LAYER, geoSiteTooltip],
        [GEOTHERMAL_SPRINGS_LAYER, springTooltip],
        [GEOTHERMAL_POTENTIAL_LAYER, heatTooltip],
      ] as const) {
        if (!map.getLayer(layer)) continue;
        const feature = map.queryRenderedFeatures(point, { layers: [layer] })[0];
        const tip = feature ? describe(feature.properties, i18nRef.current) : null;
        if (tip) return tip;
      }
      return null;
    };
    map.on("mousemove", (event) => {
      const feature = hit(event.point);
      const overlay = overlayHit(event.point);
      // a Union list project only where nothing else of the map is under the pointer: its end points are
      // substations and plants of the map, which keep their own tooltip and click
      const project = feature || overlay ? null : unionHit(event.point);
      map.getCanvas().style.cursor =
        feature || overlay || project || chargerCell(event.point) ? "pointer" : "";
      hoverCrossing(overlay?.layer === GAS_BORDER_HIT_LAYER ? overlay.id : null);
      // the click opens the oil site, so its name shows even where a line passes under its mark
      const oilSite =
        overlay?.layer === OIL_SITES_LAYER && oilRef.current
          ? oilTooltip(oilRef.current, overlay.id, i18nRef.current)
          : null;
      if (oilSite) {
        clearHover();
        placeTooltip(oilSite, event.point);
        return;
      }
      const id: unknown = feature?.properties.id;
      if (!feature || typeof id !== "string") {
        clearHover();
        // a border crossing: its name and its day's flow, which its label gives only closer in
        const crossing =
          overlay?.layer === GAS_BORDER_HIT_LAYER
            ? gasBorderRef.current?.features.find((each) => each.properties.id === overlay.id)
            : undefined;
        if (crossing) {
          placeTooltip({ title: crossing.properties.name, detail: crossing.properties.detail }, event.point);
          return;
        }
        if (project) {
          placeTooltip(project, event.point);
          return;
        }
        // geothermal: a site's name and figures, or the heat flow of the coloured area under the pointer
        const geothermal = geothermalHit(event.point);
        if (geothermal) {
          placeTooltip(geothermal, event.point);
          return;
        }
        const retired = timelineHit(event.point);
        if (retired) placeTooltip(retired, event.point);
        return;
      }
      if (hoveredRef.current?.id !== id) {
        clearHover();
        const next: Hovered = { source: feature.source, sourceLayer: feature.sourceLayer ?? "", id };
        map.setFeatureState(next, { hover: true });
        hoveredRef.current = next;
        map.getContainer().dataset.hovered = id;
      }
      showTooltip(feature, event.point);
    });
    map.on("mouseout", () => {
      clearHover();
      hoverCrossing(null);
    });
    map.on("movestart", clearHover);
    map.on("moveend", () => {
      if (introActiveRef.current) return;
      const center = map.getCenter();
      callbacks.current.onViewChange({ lng: center.lng, lat: center.lat, zoom: map.getZoom() });
    });
    map.on("error", (event) => {
      console.error("[map]", event.error);
    });
    // A link may carry a selection whose details are not known yet: resolve it from loaded tiles.
    map.on("idle", () => {
      settledRef.current = true;
      setIdleStyle(appliedStyle.current);
      if (introActiveRef.current && !introReadyRef.current && appliedStyle.current) {
        introReadyRef.current = true;
        callbacks.current.onIntroReady?.();
      }
      const seen = inView(map);
      if (!sameInView(seen, inViewRef.current)) {
        inViewRef.current = seen;
        callbacks.current.onInView(seen);
      }
      const selected = selectedRef.current;
      if (!selected || selected === resolvedRef.current || !map.getSource(GRID_SOURCE)) return;
      for (const { source, sourceLayer } of SELECTABLE) {
        if (!map.getSource(source)) continue;
        const [found] = map.querySourceFeatures(source, {
          sourceLayer,
          filter: ["==", ["get", "id"], selected],
        });
        const selection = found ? fromProperties(sourceLayer, found.properties) : null;
        if (selection) {
          resolvedRef.current = selection.id;
          callbacks.current.onSelect(selection);
          return;
        }
      }
      // settled with every tile in view loaded, and the object is not among them
      callbacks.current.onSelectionMissing?.(selected);
    });

    mapRef.current = map;
    /** the frame a story's step waits for before it flies (travelTo); 0: none */
    let pendingTravel = 0;
    onReady({
      flyTo: (lng, lat, zoom) => {
        // The panel a pick opens is drawn in the next frame: the panels over the map are measured then, and the
        // target lands in the part of the map they leave in view (Faza V-3). Not `essential`, so reduced
        // motion jumps (Faza 56).
        requestAnimationFrame(() => {
          const covered = (): [number, number] =>
            coverOffset(
              map.getContainer().getBoundingClientRect(),
              [...document.querySelectorAll("[data-map-cover]")].map((element) =>
                element.getBoundingClientRect(),
              ),
            );
          let offset = covered();
          map.flyTo({ center: [lng, lat], zoom, offset });
          // A phone's sheet grows when the details arrive, which can take seconds: the target follows the free
          // part of the map until the reader moves the map, the next flight starts or the panel closes.
          followCovers.current?.();
          const watch = new ResizeObserver((entries) => {
            if (entries.some((entry) => !entry.target.isConnected)) {
              stop();
              return;
            }
            const next = covered();
            if (Math.hypot(next[0] - offset[0], next[1] - offset[1]) < COVER_FOLLOW_MIN_PX) return;
            offset = next;
            map.easeTo({ center: [lng, lat], zoom, offset, duration: 300 });
          });
          document.querySelectorAll("[data-map-cover]").forEach((element) => {
            watch.observe(element);
          });
          // Any move the reader starts (drag, wheel, touch, keyboard, the zoom buttons) carries its DOM event;
          // the flight and the follow-up eases do not.
          const onMove = (event: { originalEvent?: unknown }): void => {
            if (event.originalEvent !== undefined) stop();
          };
          const stop = (): void => {
            watch.disconnect();
            map.off("movestart", onMove);
            followCovers.current = null;
          };
          map.on("movestart", onMove);
          followCovers.current = stop;
        });
      },
      showTraveller: (traveller) => {
        const source = map.getSource(TRAVEL_SOURCE);
        if (!(source instanceof GeoJSONSource)) return;
        // the data is set at once; the promise only reports when the map has drawn it
        void source.setData(
          traveller === null
            ? { type: "FeatureCollection", features: [] }
            : {
                type: "FeatureCollection",
                features: [
                  {
                    type: "Feature",
                    properties: {},
                    geometry: { type: "LineString", coordinates: traveller.trail },
                  },
                  {
                    type: "Feature",
                    properties: {},
                    geometry: { type: "Point", coordinates: traveller.head },
                  },
                ],
              },
        );
      },
      travelTo: (lng, lat, zoom, tilt, keep) => {
        // not `essential`: MapLibre then jumps instead of flying under prefers-reduced-motion. Every move
        // names its pitch and bearing, so a step after a tilted one is flat again without being told.
        const travel = (target: number, offset?: [number, number]): void => {
          map.flyTo({
            center: [lng, lat],
            zoom: target,
            pitch: tilt?.pitch ?? 0,
            bearing: tilt?.bearing ?? 0,
            speed: 0.9,
            curve: 1.3,
            ...(offset ? { offset } : {}),
          });
        };
        // a step left before its frame came (a quick "Next", or closing the story) does not fly after it
        cancelAnimationFrame(pendingTravel);
        if (keep === undefined || keep.length === 0) {
          travel(zoom);
          return;
        }
        // The step's card is drawn in the next frame: measured then, like the panels in flyTo, the places
        // land above or beside it. A phone's card is a sheet over the bottom of the map (Faza V-3).
        pendingTravel = requestAnimationFrame(() => {
          const boxes = (selector: string): DOMRect[] =>
            [...document.querySelectorAll(selector)].map((element) => element.getBoundingClientRect());
          const free = freeArea(
            map.getContainer().getBoundingClientRect(),
            boxes("[data-map-cover]"),
            boxes("[data-map-foot]"),
          );
          // MapLibre places the target `offset` px from the middle at the zoom the flight ends at
          travel(fitZoom({ lng, lat }, zoom, keep, free, MARK_MARGIN), free.offset);
        });
      },
      level: () => {
        // only when there is something to undo: a move that changes nothing would still report a new view
        if (map.getPitch() !== 0 || map.getBearing() !== 0) map.easeTo({ pitch: 0, bearing: 0 });
      },
      snapshot: async () => {
        if (!pictureRef.current) throw new Error("the map has no style yet");
        const [lng, lat] = map.getCenter().toArray();
        const canvas = await drawPicture(
          pictureRef.current(),
          {
            container: map.getContainer(),
            center: [lng, lat],
            zoom: map.getZoom(),
            bearing: map.getBearing(),
            pitch: map.getPitch(),
            pixelRatio: map.getPixelRatio(),
            minZoom: map.getMinZoom(),
            maxBounds: map.getMaxBounds(),
          },
          (picture) => {
            const arrows = picture.getSource(GAS_BORDER_SOURCE);
            const crossings = gasBorderRef.current;
            if (arrows instanceof GeoJSONSource && crossings) {
              void arrows.setData(arrowShapes(crossings, picture.getZoom()));
            }
          },
        );
        const css = getComputedStyle(map.getContainer());
        const composed = composeSnapshot(
          canvas,
          {
            title: `${i18nRef.current.t("appName")} · ${i18nRef.current.date(new Date().toISOString())}`,
            attribution: creditsRef.current,
          },
          {
            background: css.getPropertyValue("--surface").trim() || "#eef0f1",
            ink: css.getPropertyValue("--ink").trim() || "#1e262e",
            muted: css.getPropertyValue("--muted").trim() || "#5e6a75",
            font: css.getPropertyValue("--font").trim() || "system-ui, sans-serif",
          },
          window.devicePixelRatio || 1,
        );
        return canvasToBlob(composed);
      },
    });
    return () => {
      cancelAnimationFrame(pendingTravel);
      stopSigns();
      chrome?.disconnect();
      shell?.style.removeProperty("--map-chrome");
      mapRef.current = null;
      map.remove();
    };
    // The map is created once; later changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The credits name the sources of what is shown and are in the page's language, so they follow both
  // (Faza 56, 4.2). On a phone they run to seven lines, so a narrow map keeps them folded: MapLibre opens
  // every new control, so the fold is asked for at once after each replacement (it only folds what is open),
  // and once more when the map has loaded. Waiting for `loaded()` alone left them open whenever the sources
  // changed while a layer's data was still arriving (the air layer, 22 December 2026).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const remove = showCredits(map, attribution, shortCredits);
    const fold = (): void => {
      foldCreditsWhenNarrow(map);
    };
    fold();
    if (!map.loaded()) map.once("load", fold);
    return () => {
      map.off("load", fold);
      remove();
    };
  }, [attribution, shortCredits]);

  // after the credits: their effect makes a new (i) button, which MapLibre names in English
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    labelControls(map.getContainer(), {
      zoomIn: t("mapZoomIn"),
      zoomOut: t("mapZoomOut"),
      canvas: t("mapCanvas"),
      credits: t("mapCreditsToggle"),
    });
  }, [t, attribution, shortCredits]);

  // Load the basemap for the current theme.
  useEffect(() => {
    let cancelled = false;
    void loadBasemap(maptilerKey, theme, palette).then((value) => {
      if (cancelled) return;
      setBasemap({ theme, value });
      onBasemap(value.kind);
    });
    return () => {
      cancelled = true;
    };
  }, [maptilerKey, theme, palette, onBasemap]);

  // Read before the style: colour changes between hours fade, unless the visitor asked for reduced motion.
  const reducedMotion = useReducedMotion();
  // What the style is made of. A pan changes only `state.view`, so it no longer rebuilds the style and makes
  // MapLibre diff it after every move; StyleState's type keeps this list complete.
  const styleState: StyleState = useMemo(
    () => ({
      layers: state.layers,
      statuses: state.statuses,
      technologies: state.technologies,
      voltages: state.voltages,
      minMw: state.minMw,
      fastChargers: state.fastChargers,
      countries: state.countries,
      year: state.year,
      lang: state.lang,
      live: state.live,
      selected: state.selected,
    }),
    [
      state.layers,
      state.statuses,
      state.technologies,
      state.voltages,
      state.minMw,
      state.fastChargers,
      state.countries,
      state.year,
      state.lang,
      state.live,
      state.selected,
    ],
  );
  // the data on a background: MapTiler's or our own for the screen, always our own for a picture
  const styleOn = useCallback(
    (value: Basemap, stage: IntroStage | null): StyleSpecification => {
      // one decision per opt-in archive: no source is declared for a layer that is not drawn, and vice versa
      const optIn = optedIn(tiles, styleState.layers);
      const layers = dataLayers({
        state: styleState,
        palette,
        labels: value.fonts,
        maskOutside: value.kind === "maptiler",
        optIn,
        livePrices: live?.prices ?? null,
        liveNoExchange: live?.noExchange ?? [],
        spotlight,
        gasLit,
        around,
        chargerBands,
        solar: solar !== null,
        air: air !== null,
        chargerOverviewBelow:
          tiles.chargerOverview !== undefined && tiles.chargers ? tiles.chargers.minZoom : null,
      });
      return composeStyle(
        value.style,
        dataSources(
          tiles,
          {
            live: live?.features ?? null,
            gas,
            timeline,
            geothermal,
            union,
            oil: oil ? oilFeatures(oil) : null,
            capacity,
            gasStorage,
            lng: lngTerminals,
            gasFlow,
            // always empty here: the arrows depend on the zoom, so they are set on the map itself (below)
            gasBorder: null,
            storyMarks,
            solar,
            air,
          },
          optIn,
        ),
        stage === null ? layers : introLayers(layers, stage, palette),
        reducedMotion,
      );
    },
    [
      tiles,
      styleState,
      palette,
      live,
      gas,
      timeline,
      geothermal,
      union,
      oil,
      capacity,
      gasStorage,
      lngTerminals,
      gasFlow,
      storyMarks,
      solar,
      air,
      reducedMotion,
      spotlight,
      gasLit,
      around,
      chargerBands,
    ],
  );
  const style: StyleSpecification | null = useMemo(() => {
    if (basemap?.theme !== theme) return null;
    const { value } = basemap;
    const composed = styleOn(value, stage);
    // without the intro the style is exactly what it always was
    if (stage === null) return composed;
    const label = Object.fromEntries(SCOPE_COUNTRIES.map((code) => [code, i18n.country(code)])) as Record<
      CountryCode,
      string
    >;
    return introStyle(composed, {
      stage,
      globe: flight?.plan.globe ?? null,
      palette,
      names: value.fonts ? { label, fonts: value.fonts } : null,
    });
  }, [basemap, theme, styleOn, stage, flight, palette, i18n]);
  useLayoutEffect(() => {
    pictureRef.current = () => {
      const own = pictureBasemap(palette);
      const names = Object.fromEntries(SCOPE_COUNTRIES.map((code) => [code, i18n.country(code)])) as Record<
        CountryCode,
        string
      >;
      return pictureStyle(styleOn(own, null), names, palette, own.fonts ?? []);
    };
  });

  // The intro plays: two legs from the globe (one on a phone), the grid's stages on timers, then "settle".
  useEffect(() => {
    const map = mapRef.current;
    if (intro !== "play" || !map || !flight) return;
    let cancelled = false;
    const timers: number[] = INTRO_STAGE_AT.slice(1).map((share, index) =>
      window.setTimeout(() => {
        setIntroStage((index + 1) as IntroStage);
      }, share * flight.plan.totalMs),
    );
    const fly = (leg: Flight["legs"][number], first: boolean): Promise<void> =>
      new Promise((resolve) => {
        map.once("moveend", () => {
          resolve();
        });
        const options = { ...leg.to, duration: leg.durationMs, essential: false };
        // from the globe a flight arcs out and back in; the last stretch is a plain glide
        if (first && flight.plan.globe) map.flyTo({ ...options, curve: 1.3 });
        else map.easeTo(options);
      });
    const run = async (): Promise<void> => {
      for (const [index, leg] of flight.plan.legs.entries()) {
        await fly(leg, index === 0);
        if (cancelled) return;
      }
      introLandedRef.current = true;
      timers.push(
        window.setTimeout(() => {
          setIntroStage(INTRO_SETTLE);
          callbacks.current.onIntroDone?.();
        }, SETTLE_DELAY_MS),
      );
    };
    void run();
    return () => {
      cancelled = true;
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    };
  }, [intro, flight]);

  // The intro ends (done, skipped, or given up on): a flight cut short is put on the usual first view, one
  // that landed is left to the reader (introEnd), the limits come back, and the next style is the ordinary one.
  useEffect(() => {
    const map = mapRef.current;
    if (intro !== null || !map || !introActiveRef.current) return;
    const [lng, lat] = map.getCenter().toArray();
    const now: Camera = {
      center: [lng, lat],
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
    };
    const end = introEnd(introLandedRef.current, introFinalRef.current, now);
    if (end.jumpTo) {
      map.stop();
      map.jumpTo(end.jumpTo);
    }
    map.setMaxBounds(regionMaxBounds(regionBounds));
    map.setMinZoom(MIN_ZOOM);
    introActiveRef.current = false;
    if (end.moved) {
      const center = map.getCenter();
      callbacks.current.onViewChange({ lng: center.lng, lat: center.lat, zoom: map.getZoom() });
    }
  }, [intro, regionBounds]);

  // One code path for every change: MapLibre diffs the style and only applies what changed.
  useEffect(() => {
    const map = mapRef.current;
    if (!style || !map) return;
    appliedStyle.current = style;
    settledRef.current = false;
    map.setStyle(style, { diff: true });
    // A diff that changes nothing may not trigger a new render; ask for one so "idle" always follows.
    map.triggerRepaint();
  }, [style]);

  const status = style !== null && idleStyle === style ? "ready" : "loading";
  // Faza V-3: a cold start used to show a black map for over ten seconds; until the first time the map is
  // ready, it says that it is loading. A later restyle (another basemap) redraws over the map that is there.
  const [shownOnce, setShownOnce] = useState(false);
  if (status === "ready" && !shownOnce) setShownOnce(true);

  // The gas border arrows keep their size on the screen (gasArrows.ts), so their shape depends on the zoom:
  // they are set on the map's source, never in the style (whose copy stays empty, so a style diff leaves
  // them alone). Drawn again after every style and every change of the crossings, and as the zoom changes,
  // at most once per frame and only when it moved enough to show.
  const gasDrawnAt = useRef<number | null>(null);
  const drawGasArrows = useRef((map: MapLibreMap, force: boolean): boolean => {
    const source = map.getSource(GAS_BORDER_SOURCE);
    if (!(source instanceof GeoJSONSource)) return false;
    const zoom = map.getZoom();
    const drawnAt = gasDrawnAt.current;
    if (!force && drawnAt !== null && Math.abs(zoom - drawnAt) < 0.02) return true;
    gasDrawnAt.current = zoom;
    const crossings = gasBorderRef.current;
    void source.setData(
      crossings ? arrowShapes(crossings, zoom) : { type: "FeatureCollection", features: [] },
    );
    return true;
  });
  useEffect(() => {
    const map = mapRef.current;
    gasBorderRef.current = gasBorder;
    if (!map || !style) return;
    const draw = (): void => {
      drawGasArrows.current(map, true);
    };
    // the style may still be on its way: then once it is
    if (drawGasArrows.current(map, true)) return;
    map.once("idle", draw);
    return () => {
      map.off("idle", draw);
    };
  }, [style, gasBorder]);
  const gasArrowsShown = gasBorder !== null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !gasArrowsShown) return;
    let frame = 0;
    const redraw = (): void => {
      frame = 0;
      drawGasArrows.current(map, false);
    };
    const onZoom = (): void => {
      if (frame === 0) frame = requestAnimationFrame(redraw);
    };
    map.on("zoom", onZoom);
    return () => {
      map.off("zoom", onZoom);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [gasArrowsShown]);

  // Flow direction as motion: the live arcs, and the gas across the borders. The loop only runs while one
  // of them is on, the tab is visible and the visitor has not asked for reduced motion; it changes one paint
  // property per layer, at most once per frame.
  const liveShown = live !== null && state.live;
  const gasMoving = gasArrowsShown && state.layers.has("gas");
  const animateFlows = (liveShown || gasMoving) && !reducedMotion;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    if (!liveShown && !gasMoving) delete container.dataset.flowAnimation;
    else container.dataset.flowAnimation = reducedMotion ? "reduced" : "running";
    if (!animateFlows) return;
    const moving = [...(liveShown ? [FLOW_DASH_LAYER] : []), ...(gasMoving ? [GAS_DASH_LAYER] : [])];
    const startedAt = performance.now();
    let frame = 0;
    let lastStep = -1;
    const tick = (now: number): void => {
      frame = requestAnimationFrame(tick);
      if (document.hidden || !settledRef.current) return;
      const step = stepAt(now, startedAt, FLOW_STEPS, FLOW_CYCLE_MS);
      if (step === lastStep) return;
      lastStep = step;
      // a layer missing for a moment (a new style on its way) is simply skipped
      for (const layer of moving) {
        if (map.getLayer(layer)) map.setPaintProperty(layer, "line-dasharray", [...stepPattern(step)]);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [animateFlows, liveShown, gasMoving, reducedMotion]);

  // The grid breathes (glowBreath.ts): now and then the glow under the lines swells and settles. Between
  // breaths nothing is scheduled and the map rests.
  const breathing = breathes({
    resting: palette.lineGlow,
    linesShown: state.layers.has("lines"),
    reducedMotion,
    intro: stage !== null,
    spotlight: spotlight !== null,
  });
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !breathing) return;
    const resting = palette.lineGlow;
    const peak = breathPeak(resting);
    let step = 0;
    const steps = Math.round((2 * BREATH_FADE_MS) / BREATH_STEP_MS);
    let fade: number | undefined;
    const breathe = (): void => {
      if (document.hidden || !settledRef.current || !map.getLayer(LINE_GLOW_LAYER)) return;
      step = 0;
      window.clearInterval(fade);
      fade = window.setInterval(() => {
        step += 1;
        // up and down along one smooth hump, ending exactly where it began
        const lift = Math.sin((Math.PI * step) / steps) ** 2;
        const done = step >= steps;
        if (map.getLayer(LINE_GLOW_LAYER)) {
          map.setPaintProperty(
            LINE_GLOW_LAYER,
            "line-opacity",
            done ? resting : resting + (peak - resting) * lift,
          );
        }
        if (done) window.clearInterval(fade);
      }, BREATH_STEP_MS);
    };
    const timer = window.setInterval(breathe, BREATH_EVERY_MS);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(fade);
      // a breath cut short must not leave the glow half-way up
      if (map.getLayer(LINE_GLOW_LAYER)) map.setPaintProperty(LINE_GLOW_LAYER, "line-opacity", resting);
    };
  }, [breathing, palette.lineGlow]);

  // A new selection announces itself: every selection ring swells twice and settles, so the eye finds
  // the object among hundreds of points. One short loop, never while the style is still settling, and
  // nothing at all for a visitor who asked for reduced motion (the ring alone is the signal then).
  useEffect(() => {
    const map = mapRef.current;
    const selected = state.selected;
    if (!map || selected === null) return;
    const container = map.getContainer();
    const rings = (): string[] =>
      map
        .getStyle()
        .layers.filter((layer) => layer.id.endsWith(SELECTED_RING_SUFFIX) && layer.type === "circle")
        .map((layer) => layer.id);
    const setWidth = (width: number): void => {
      for (const id of rings()) if (map.getLayer(id)) map.setPaintProperty(id, "circle-stroke-width", width);
    };
    if (reducedMotion) {
      container.dataset.selectionPulse = "reduced";
      return;
    }
    container.dataset.selectionPulse = "running";
    let frame = 0;
    let startedAt: number | null = null;
    const tick = (now: number): void => {
      if (!settledRef.current) {
        frame = requestAnimationFrame(tick);
        return;
      }
      startedAt ??= now;
      const elapsed = now - startedAt;
      if (elapsed >= SELECTION_PULSE_MS) {
        setWidth(SELECTED_RING_STROKE);
        container.dataset.selectionPulse = "done";
        return;
      }
      setWidth(pulseWidth(elapsed));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      // effects clean up in order: on unmount the map is already gone by the time this runs
      if (mapRef.current === map) setWidth(SELECTED_RING_STROKE);
    };
  }, [state.selected, reducedMotion]);

  // The mark of a story step's own moment calls for attention: a ring swells from its dot and fades, again
  // and again while the step is open. The ring is an HTML marker animated by CSS (MapView.module.css), not a
  // paint property changed on every frame: that would keep the style dirty, and the map would never go idle
  // (no settle, no in-view legend, no flow dashes) for as long as the step stays open (L-119). A reader who
  // asked for less motion gets the ring at rest, by the same stylesheet. Earlier marks have no ring here: theirs
  // is the quiet one drawn in the style. A named place is no moment, so it has none either.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !storyMarks) return;
    const rings = storyMarks.features
      .filter((mark) => !mark.properties.past && !mark.properties.place)
      .map((mark) => {
        const element = document.createElement("div");
        element.className = styles.markRing ?? "";
        element.setAttribute("aria-hidden", "true");
        element.dataset.markRing = mark.properties.label;
        element.style.setProperty("--mark-ring", palette.fault);
        // MapLibre places the marker by its own transform; the swell is on a child, so the two never collide
        element.append(document.createElement("span"));
        const [lng, lat] = mark.geometry.coordinates;
        return new Marker({ element, anchor: "center" }).setLngLat([lng ?? 0, lat ?? 0]).addTo(map);
      });
    return () => {
      rings.forEach((ring) => ring.remove());
    };
  }, [storyMarks, palette]);

  // Numbers for flows and prices as HTML markers: they need no map fonts (the fallback basemap has none).
  // The same figures are available as a table in the live bar, so markers are hidden from screen readers.
  // Where two would lie on top of each other (the south: Montenegro, Kosovo, Albania), the one that comes later
  // in `labelPriority` is hidden until there is room again; its arrow stays, and its figure is in the table.
  useEffect(() => {
    const map = mapRef.current;
    // during the intro the flows are a picture only; their numbers belong to the live layer
    if (!map || !live || intro !== null) return;
    const placed = live.labels.map((label) => {
      const element = document.createElement("div");
      element.className = label.kind === "flow" ? (styles.flowLabel ?? "") : (styles.priceLabel ?? "");
      element.setAttribute("aria-hidden", "true");
      element.dataset.liveLabel = label.key;
      if (label.kind === "flow") {
        // the MW, and under it who sends to whom ("SLO → HR")
        const pair = document.createElement("span");
        pair.className = styles.flowPair ?? "";
        pair.textContent = label.from && label.to ? flowPair(i18n.lang, label.from, label.to) : "";
        element.append(`${i18n.number(label.mw ?? 0)} ${i18n.t("unitMw")}`, pair);
      } else if (label.kind === "noExchange") {
        // the hatched country says why it has no colour: it has no power exchange
        element.className = styles.noPriceLabel ?? "";
        element.textContent = i18n.t("liveMapNoExchange");
      } else {
        element.textContent = `${i18n.number(label.eur ?? 0)} ${i18n.t("unitEurMwh")}`;
      }
      // centred on its point: MapLibre owns the element's transform, so a CSS lift would not apply
      const marker = new Marker({ element, anchor: "center" }).setLngLat([label.lng, label.lat]).addTo(map);
      return { marker, element, priority: labelPriority(label), key: label.key };
    });
    // Reads every box first, then writes: one layout per pass. Hidden labels keep their box (visibility, not
    // display), so a label hidden now is measured where it would stand and comes back once it has room.
    const declutter = () => {
      const boxes = placed.map(({ element, priority, key }) => {
        const { left, top, right, bottom } = element.getBoundingClientRect();
        return { key, priority, left, top, right, bottom };
      });
      const shown = shownLabels(boxes);
      for (const { element, key } of placed) {
        const hidden = !shown.has(key);
        element.style.visibility = hidden ? "hidden" : "";
        if (hidden) element.dataset.liveHidden = "";
        else delete element.dataset.liveHidden;
      }
    };
    // once a frame at most while the map moves; markers have been moved by MapLibre by then
    let frame = 0;
    const schedule = () => {
      if (frame === 0)
        frame = requestAnimationFrame(() => {
          frame = 0;
          declutter();
        });
    };
    declutter();
    map.on("move", schedule);
    map.on("resize", schedule);
    return () => {
      map.off("move", schedule);
      map.off("resize", schedule);
      cancelAnimationFrame(frame);
      placed.forEach(({ marker }) => marker.remove());
    };
  }, [live, i18n, intro]);

  return (
    <div
      ref={container}
      className={styles.map}
      role="region"
      aria-label={t("appName")}
      data-map-status={status}
      data-basemap={basemap?.value.kind ?? "loading"}
      data-intro={intro ?? undefined}
    >
      {!shownOnce && (
        <div className={styles.loading} role="status" data-map-loading>
          <span className={styles.spinner} aria-hidden="true" />
          {t("mapLoading")}
        </div>
      )}
      <div ref={tooltipRef} className={styles.tooltip} hidden data-map-tooltip>
        <span className={styles.tooltipTitle} />
        <span className={styles.tooltipDetail} />
      </div>
    </div>
  );
}
