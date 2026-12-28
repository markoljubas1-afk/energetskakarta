/** Layers for our own data, built from state + theme; merged into whichever basemap is active. */
import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from "maplibre-gl";

import { TECHNOLOGIES, type CountryCode, type LayerKey } from "../domain";
import { en } from "../i18n/en";
import { hr } from "../i18n/hr";
import {
  chargerCount,
  chargerFilter,
  chargerOverviewFilter,
  cityFilter,
  dataCenterFilter,
  distributionLineFilter,
  distributionSubstationFilter,
  extractionFilter,
  gasContextFilter,
  lineFilter,
  pipelineFilter,
  plantFilter,
  selectionFilter,
  substationFilter,
  type StyleState,
} from "./filters";
import { stepPattern } from "./flowAnimation";
import { oilMarkImage } from "./oilMarks";
import { MARK_SPACE_IMAGE, plantSignImage, SIGN_CSS } from "./plantIcons";
import {
  CITY_RADIUS_STOPS,
  DATACENTER_RADIUS_STOPS,
  GAS_FLOW_RADIUS,
  GAS_RADIUS,
  LINE_WIDTH_STOPS,
  HOLLOW_FILL,
  PLANT_CASING,
  PLANT_RADIUS_STOPS,
  SUBSTATION_RADIUS_STOPS,
  arcWidth,
  byZoom,
  cityRadius,
  datacenterRadius,
  hoverStroke,
  hovered,
  lineWidth,
  lineWidthByZoom,
  pipelineColor,
  plantRadius,
  selectedRing,
  substanceColor,
  substationRadius,
  technologyColor,
  visible,
  voltageColor,
  type Expr,
} from "./layerStyle";
import {
  BACKGROUND,
  gridOpacity,
  plantLabelFilter,
  plantOpacity,
  TIME_MACHINE_GRID,
  type Spotlight,
} from "./spotlight";
import { CURATED_COUNTRY } from "../data/geothermal";
import type { Band } from "../data/greenShare";
import type { Around } from "../data/nearby";
import type { Palette } from "./palette";
import { priceFill } from "./priceScale";
import {
  AIR_LAYER,
  AIR_SOURCE,
  BOUNDARY_SOURCE,
  CAPACITY_LAYER,
  GAS_BORDER_HIT_LAYER,
  GAS_BORDER_SOURCE,
  GAS_DASH_LAYER,
  GAS_FLOW_LAYER,
  GAS_FLOW_SOURCE,
  GAS_STORAGE_LAYER,
  GAS_STORAGE_SOURCE,
  LNG_LAYER,
  LNG_SOURCE,
  CHARGER_OVERVIEW_LAYER,
  CAPACITY_SOURCE,
  CHARGER_OVERVIEW_SOURCE,
  CHARGER_SOURCE,
  DISTRIBUTION_SOURCE,
  EXTRACTION_SOURCE,
  FLOW_CASING_LAYER,
  FLOW_DASH_LAYER,
  FLOW_HALO_LAYER,
  GAS_SOURCE,
  GEOTHERMAL_PLANTS_LAYER,
  GEOTHERMAL_SITES_LAYER,
  GEOTHERMAL_SPRINGS_LAYER,
  GEOTHERMAL_POTENTIAL_LAYER,
  GEOTHERMAL_SOURCE,
  GRID_SOURCE,
  LAYER_PREFIX,
  LINE_GLOW_LAYER,
  LIVE_SOURCE,
  MARKS_SOURCE,
  OIL_SITES_LAYER,
  OIL_SOURCE,
  PRICE_FILL_LAYER,
  PRICE_NONE_HATCH,
  PRICE_NONE_LAYER,
  SOLAR_SOURCE,
  TIMELINE_SOURCE,
  TRAVEL_SOURCE,
  UNION_LINES_LAYER,
  UNION_SITES_LAYER,
  UNION_SOURCE,
  type OptIn,
} from "./sources";

// Everything other modules have always imported from here stays importable from here.
export {
  AIR_LAYER,
  BOUNDARY_SOURCE,
  CAPACITY_LAYER,
  CAPACITY_SOURCE,
  CHARGER_OVERVIEW_LAYER,
  CHARGER_OVERVIEW_SOURCE,
  GAS_BORDER_HIT_LAYER,
  GAS_DASH_LAYER,
  GAS_FLOW_LAYER,
  GAS_FLOW_SOURCE,
  GAS_STORAGE_LAYER,
  GAS_STORAGE_SOURCE,
  LNG_LAYER,
  LNG_SOURCE,
  CHARGER_SOURCE,
  dataSources,
  DISTRIBUTION_SOURCE,
  EXTRACTION_SOURCE,
  FEATURE_ID,
  FLOW_CASING_LAYER,
  FLOW_DASH_LAYER,
  FLOW_HALO_LAYER,
  GAS_SOURCE,
  GEOTHERMAL_PLANTS_LAYER,
  GEOTHERMAL_SITES_LAYER,
  GEOTHERMAL_SPRINGS_LAYER,
  GEOTHERMAL_POTENTIAL_LAYER,
  GEOTHERMAL_SOURCE,
  GRID_SOURCE,
  INTERACTIVE_LAYERS,
  LAYER_PREFIX,
  LINE_GLOW_LAYER,
  LIVE_SOURCE,
  NOTHING_OPTED_IN,
  OPT_IN_ARCHIVES,
  optedIn,
  PRICE_FILL_LAYER,
  PRICE_NONE_LAYER,
  SELECTABLE,
  SOLAR_SOURCE,
  TIMELINE_SOURCE,
  TRAVEL_SOURCE,
  type OptIn,
  type OptInArchive,
  type OptionalArchive,
  type Overlays,
  type TileUrls,
} from "./sources";
export { SELECTED_RING_STROKE, SELECTED_RING_SUFFIX } from "./layerStyle";

export interface LayerOptions {
  /** only what the style is made of (StyleState): a pan changes nothing here */
  state: StyleState;
  palette: Palette;
  /** Whether the basemap provides glyphs; labels are only added when it does. */
  labels: string[] | null;
  /** Dim countries outside the selected scope (on top of a detailed basemap). */
  maskOutside: boolean;
  /** Which opt-in archives to draw: switch on and archive published (see `optedIn`). */
  optIn: OptIn;
  /** Day-ahead prices at the live layer's hour (EUR/MWh per country); the countries are filled by them. */
  livePrices?: Partial<Record<CountryCode, number>> | null;
  /** Countries with no power exchange (no price at any hour); hatched, never coloured as a price. */
  liveNoExchange?: readonly CountryCode[];
  /** one technology or voltage lit, the rest receding (spotlight.ts); null: everything as it is */
  spotlight?: Spotlight;
  /** one gas border crossing lit (pointed at on the map or in the gas bar), the others receding */
  gasLit?: string | null;
  /**
   * The zoom from which single charging stations are in the tiles; below it they are drawn added up by
   * cell. Null when the build has no such overview: then nothing is drawn below that zoom, as before.
   */
  chargerOverviewBelow?: number | null;
  /** the grid next to the selected plant (data/nearby.ts): its substation and lines are lit; null: nothing */
  around?: Around | null;
  /** the solar potential picture is declared as a source (layer on and published): draw it */
  solar?: boolean;
  /** the air quality cities are declared as a source (Faza Z, layer on and published): draw them */
  air?: boolean;
  /**
   * How green each country's electricity is right now (data/greenShare.ts): charging stations are
   * coloured by their country's band. Null or a country left out: the plain charger colour.
   */
  chargerBands?: Record<string, Band> | null;
}

/**
 * The EAQI bands in the palette's order. Spelled out here rather than imported from data/air.ts, which is loaded
 * only when the air layer is first switched on; air.test.ts checks the two agree.
 */
export const EAQI_ORDER = ["good", "fair", "moderate", "poor", "veryPoor", "extremelyPoor"] as const;

/** From this zoom a plant's disc carries the sign of its type (where the disc is large enough). */
export const SIGN_MIN_ZOOM = 7;
/** The sign's width as a share of the disc's radius: well inside the disc and its casing. */
const SIGN_SHARE = 1.2;
/** A disc smaller than this radius (px) carries no sign: it would be a smudge. */
const SIGN_MIN_RADIUS = 5;

/** The sign's size, following the disc's radius at every zoom stop. */
const signSize: ExpressionSpecification = [
  "interpolate",
  ["linear"],
  ["zoom"],
  ...PLANT_RADIUS_STOPS.flatMap(([zoom, radius]) => [zoom, ["*", radius, SIGN_SHARE / SIGN_CSS]]),
] as unknown as ExpressionSpecification;

/** Shown only on discs large enough, and lit or receding with its plant. */
function signOpacity(spotlight: Spotlight): ExpressionSpecification {
  const lit = plantOpacity(spotlight, 1);
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    ...PLANT_RADIUS_STOPS.flatMap(([zoom, radius]) => [
      zoom,
      ["*", ["case", [">=", radius, SIGN_MIN_RADIUS], 1, 0], lit],
    ]),
  ] as unknown as ExpressionSpecification;
}

/** the quiet ring round a story mark of an earlier step (stories/marks.ts); the current one's is HTML */
export const MARK_RING_LAYER = `${LAYER_PREFIX}story-mark-ring`;

export function dataLayers({
  state,
  palette,
  labels,
  maskOutside,
  optIn,
  livePrices = null,
  liveNoExchange = [],
  spotlight = null,
  gasLit = null,
  chargerOverviewBelow = null,
  around = null,
  solar = false,
  air = false,
  chargerBands = null,
}: LayerOptions): LayerSpecification[] {
  // the few words the style itself writes on the map
  const words = state.lang === "en" ? en : hr;
  // Added only while something is lit, the plants are narrowed to some types, or the time machine runs:
  // otherwise the style is exactly what it always was. Asking for some types of plant is asking where they
  // are, so the grid steps back as it does for a lit technology. A spotlight wins over both: it is the
  // reader's own, momentary question; of the other two the stronger step back holds.
  const plantsNarrowed = state.layers.has("plants") && state.technologies.size < TECHNOLOGIES.length;
  const gridReceded = spotlight !== null || state.year !== null || plantsNarrowed;
  const gridShare = (full: number) =>
    spotlight !== null
      ? gridOpacity(spotlight, full)
      : Math.round(
          full *
            Math.min(state.year !== null ? TIME_MACHINE_GRID : 1, plantsNarrowed ? BACKGROUND : 1) *
            1000,
        ) / 1000;
  const lineLight = gridReceded ? { "line-opacity": gridShare(1) } : {};
  const gridMarkLight = (fill: number) =>
    gridReceded ? { "circle-opacity": gridShare(fill), "circle-stroke-opacity": gridShare(1) } : {};
  const plantLight = (fill: number) =>
    spotlight === null
      ? {}
      : {
          "circle-opacity": plantOpacity(spotlight, fill),
          "circle-stroke-opacity": plantOpacity(spotlight, 1),
        };
  const { distribution: showDistribution, chargers: showChargers, extraction: showExtraction } = optIn;
  const show = (key: LayerKey) => visible(state.layers.has(key));
  const layers: LayerSpecification[] = [];

  // Solar potential: a picture under everything else, see-through enough for borders and coast to
  // show, so lines and plants are read on top of it.
  if (solar) {
    layers.push({
      id: `${LAYER_PREFIX}solar`,
      type: "raster",
      source: SOLAR_SOURCE,
      paint: { "raster-opacity": 0.72, "raster-fade-duration": 0 },
    });
  }

  if (maskOutside) {
    layers.push({
      id: `${LAYER_PREFIX}outside-mask`,
      type: "fill",
      source: BOUNDARY_SOURCE,
      "source-layer": "countries",
      filter: ["!", ["get", "inScope"]],
      paint: { "fill-color": palette.outsideMask },
    });
  }
  // Prices colour the countries under everything else, only while the live layer is on (Faza 18-2).
  const fill = state.live && livePrices ? priceFill(livePrices, palette.price.stops) : null;
  layers.push({
    id: PRICE_FILL_LAYER,
    type: "fill",
    source: BOUNDARY_SOURCE,
    "source-layer": "countries",
    filter: ["get", "inScope"],
    layout: { visibility: visible(fill !== null) },
    paint: { "fill-color": fill ?? "rgba(0, 0, 0, 0)", "fill-opacity": palette.price.opacity },
  });
  // Countries with no exchange: hatched, so a missing price never reads as a colour. The pattern
  // is set only when something is hatched: a pattern in the style would otherwise fetch the icon sheet.
  const hatched = state.live && livePrices !== null && liveNoExchange.length > 0;
  layers.push({
    id: PRICE_NONE_LAYER,
    type: "fill",
    source: BOUNDARY_SOURCE,
    "source-layer": "countries",
    filter: ["all", ["get", "inScope"], ["in", ["get", "code"], ["literal", [...liveNoExchange]]]],
    layout: { visibility: visible(hatched) },
    paint: hatched ? { "fill-pattern": PRICE_NONE_HATCH } : { "fill-color": "rgba(0, 0, 0, 0)" },
  });
  // Geothermal potential (Faza 21): heat-flow cells under the grid, translucent, only near measurements.
  const heatStops = palette.heatFlow.stops.flatMap(([q, color]) => [q, color]);
  layers.push({
    id: GEOTHERMAL_POTENTIAL_LAYER,
    type: "fill",
    source: GEOTHERMAL_SOURCE,
    filter: ["==", ["geometry-type"], "Polygon"],
    layout: { visibility: show("geothermal") },
    paint: {
      "fill-color": ["interpolate", ["linear"], ["get", "q"], ...heatStops] as ExpressionSpecification,
      "fill-opacity": palette.heatFlow.opacity,
      "fill-antialias": false,
    },
  });
  layers.push({
    id: `${LAYER_PREFIX}scope-outline`,
    type: "line",
    source: BOUNDARY_SOURCE,
    "source-layer": "countries",
    filter: ["get", "inScope"],
    paint: {
      "line-color": palette.border,
      "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.8, 10, 1.6],
    },
  });

  // The distribution network sits underneath everything: it is context for the grid, never the subject.
  // Its source is only declared for builds that publish the archive, so its layers follow the same rule.
  if (showDistribution) {
    layers.push(
      {
        id: `${LAYER_PREFIX}distribution-lines`,
        type: "line",
        source: DISTRIBUTION_SOURCE,
        "source-layer": "distribution_lines",
        filter: distributionLineFilter(state),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": voltageColor(palette),
          // thin, because a real distribution network is dense; opaque, so a single line is still legible
          "line-opacity": 0.9,
          "line-width": lineWidthByZoom([
            [10, 0.7],
            [14, 1.9],
          ]),
        },
      },
      {
        id: `${LAYER_PREFIX}distribution-lines-selected`,
        type: "line",
        source: DISTRIBUTION_SOURCE,
        "source-layer": "distribution_lines",
        filter: selectionFilter(state.selected),
        layout: { "line-cap": "round" },
        paint: { "line-color": palette.selection, "line-width": 6, "line-opacity": 0.55 },
      },
      {
        id: `${LAYER_PREFIX}distribution-substations`,
        type: "circle",
        source: DISTRIBUTION_SOURCE,
        "source-layer": "distribution_substations",
        filter: distributionSubstationFilter(state),
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 1.8, 14, 3.4],
          "circle-color": voltageColor(palette),
          "circle-opacity": 0.8,
          ...hoverStroke(palette, 0, voltageColor(palette)),
        },
      },
      {
        id: `${LAYER_PREFIX}distribution-substations-selected`,
        type: "circle",
        source: DISTRIBUTION_SOURCE,
        "source-layer": "distribution_substations",
        filter: selectionFilter(state.selected),
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 5, 14, 7],
          "circle-color": "rgba(0,0,0,0)",
          "circle-stroke-color": palette.selection,
          "circle-stroke-width": 3,
        },
      },
    );
  }

  // one colour per country that has a fresh figure; the others keep the plain charger colour
  const [firstBand, ...otherBands] = Object.entries(chargerBands ?? {});
  const chargerColour: ExpressionSpecification | string =
    firstBand === undefined
      ? palette.charger
      : [
          "match",
          ["get", "country"],
          firstBand[0],
          palette.green[firstBand[1]],
          ...otherBands.flatMap(([country, band]) => [country, palette.green[band]]),
          palette.charger,
        ];
  if (showChargers && chargerOverviewBelow !== null) {
    // Below the zoom where stations are drawn one by one: a disc per cell and country, its area growing
    // with the number of stations. Discs are small while cells are small on screen and translucent, so
    // dense regions read as denser, not as a pile.
    const size: ExpressionSpecification = [
      "interpolate",
      ["linear"],
      ["sqrt", ["get", chargerCount(state)]],
      1,
      4,
      30,
      26,
    ];
    layers.push({
      id: CHARGER_OVERVIEW_LAYER,
      type: "circle",
      source: CHARGER_OVERVIEW_SOURCE,
      maxzoom: chargerOverviewBelow,
      filter: chargerOverviewFilter(state),
      paint: {
        // a cell doubles in width with every zoom level; its disc grows more slowly, so it never fills it
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          5,
          ["*", 0.45, size],
          8,
          ["*", 1.2, size],
          11,
          ["*", 2.6, size],
        ],
        "circle-color": chargerColour,
        "circle-opacity": 0.6,
        "circle-stroke-color": chargerColour,
        "circle-stroke-width": 1,
        "circle-stroke-opacity": 0.9,
      },
    });
    if (labels) {
      layers.push({
        id: `${LAYER_PREFIX}chargers-overview-count`,
        type: "symbol",
        source: CHARGER_OVERVIEW_SOURCE,
        // from the zoom at which a cell is wide enough on screen for its number
        minzoom: 8,
        maxzoom: chargerOverviewBelow,
        filter: chargerOverviewFilter(state),
        layout: {
          "text-field": ["number-format", ["get", chargerCount(state)], { locale: state.lang }],
          "text-font": labels,
          "text-size": 11,
        },
        paint: {
          "text-color": palette.labelText,
          "text-halo-color": palette.labelHalo,
          "text-halo-width": 1.2,
        },
      });
    }
  }

  if (showChargers) {
    layers.push({
      id: `${LAYER_PREFIX}chargers`,
      type: "circle",
      source: CHARGER_SOURCE,
      "source-layer": "chargers",
      filter: chargerFilter(state),
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 2.4, 15, 4.5],
        "circle-color": chargerColour,
        "circle-opacity": 0.9,
        ...hoverStroke(palette, 0.8, palette.casing),
      },
    });
    layers.push(
      selectedRing(
        "chargers",
        CHARGER_SOURCE,
        "chargers",
        ["interpolate", ["linear"], ["zoom"], 11, 6, 15, 8.5],
        palette,
        state.selected,
      ),
    );
  }

  if (showExtraction) {
    // Discs coloured by substance, larger for a platform, mine or open pit than for a single well or
    // shaft: the map says where something is dug, never how much (the layer has no production figures).
    layers.push({
      id: `${LAYER_PREFIX}extraction`,
      type: "circle",
      source: EXTRACTION_SOURCE,
      "source-layer": "extraction",
      filter: extractionFilter(state),
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          6,
          ["match", ["get", "kind"], "platform", 3.5, "mine", 3, 2],
          14,
          ["match", ["get", "kind"], "platform", 8, "mine", 7, "quarry", 7, 5],
        ],
        "circle-color": substanceColor(palette),
        "circle-opacity": ["match", ["get", "kind"], "well", 0.85, "shaft", 0.85, "adit", 0.85, 0.95],
        "circle-stroke-color": palette.casing,
        "circle-stroke-width": hovered(1.8, 0.6),
      },
    });
    layers.push(
      selectedRing(
        "extraction",
        EXTRACTION_SOURCE,
        "extraction",
        ["interpolate", ["linear"], ["zoom"], 6, 7, 14, 12],
        palette,
        state.selected,
      ),
    );
  }

  // Cities sit under the grid: translucent discs whose area tracks yearly electricity, so a reader sees
  // where consumption is without the discs hiding the plants and lines drawn on top of them.
  layers.push(
    {
      id: `${LAYER_PREFIX}cities`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "cities",
      filter: cityFilter(state),
      layout: { visibility: show("cities"), "circle-sort-key": ["-", ["get", "electricityMwh"]] },
      paint: {
        "circle-radius": cityRadius,
        "circle-color": palette.city,
        ...hoverStroke(palette, 1.2, palette.cityRing),
      },
    },
    {
      id: `${LAYER_PREFIX}cities-selected`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "cities",
      filter: selectionFilter(state.selected),
      layout: { visibility: show("cities") },
      paint: {
        "circle-radius": byZoom(CITY_RADIUS_STOPS, 1, 3),
        "circle-color": "rgba(0,0,0,0)",
        "circle-stroke-color": palette.selection,
        "circle-stroke-width": 3,
      },
    },
  );

  // Lines: casing and interconnector halo underneath, then planned (dashed), then operating.
  layers.push(
    // Under the gas layer the gas pipelines in operation are drawn faintly, so its points and arrows sit on
    // the network that joins them (owner, 2026-12-20: "prigušeni cjevovodi"). Not clickable: the pipelines
    // layer itself is the one to read them; switched on, it draws them in full and this one steps aside.
    {
      id: `${LAYER_PREFIX}pipelines-gas-context`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "pipelines",
      filter: gasContextFilter(state),
      layout: {
        visibility: visible(state.layers.has("gas") && !state.layers.has("pipelines")),
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": palette.pipeline.gas,
        "line-opacity": 0.45,
        "line-width": lineWidthByZoom([
          [5, 1],
          [10, 2.5],
        ]),
      },
    },
    // offshore pipelines under the power grid: brown family, dashed when not in operation
    {
      id: `${LAYER_PREFIX}pipelines-planned`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "pipelines",
      filter: pipelineFilter(state, false),
      layout: { visibility: show("pipelines") },
      paint: {
        "line-color": pipelineColor(palette),
        "line-width": hovered(4.5, 2),
        "line-dasharray": [1.5, 1.5],
      },
    },
    {
      id: `${LAYER_PREFIX}pipelines`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "pipelines",
      filter: pipelineFilter(state, true),
      layout: { visibility: show("pipelines"), "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": pipelineColor(palette),
        "line-width": lineWidthByZoom([
          [5, 1.5],
          [10, 3.5],
        ]),
      },
    },
    {
      id: `${LAYER_PREFIX}pipelines-selected`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "pipelines",
      filter: selectionFilter(state.selected),
      layout: { "line-cap": "round" },
      paint: { "line-color": palette.selection, "line-width": 7, "line-opacity": 0.55 },
    },
    {
      // Night glow (Faza 18-4): in the muted dark theme lines sit on a soft halo of their own colour. It is
      // the same theme, not a new one; the light theme has no glow (palette.lineGlow = 0).
      id: LINE_GLOW_LAYER,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "lines",
      filter: lineFilter(state, true),
      layout: {
        visibility: visible(state.layers.has("lines") && palette.lineGlow > 0),
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": voltageColor(palette),
        "line-width": byZoom(LINE_WIDTH_STOPS, 4),
        "line-blur": byZoom(LINE_WIDTH_STOPS, 3),
        "line-opacity": gridReceded ? gridShare(palette.lineGlow) : palette.lineGlow,
      },
    },
    {
      id: `${LAYER_PREFIX}interconnectors`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "lines",
      filter: ["all", ["get", "isInterconnector"], lineFilter(state, true)],
      layout: { visibility: show("lines"), "line-cap": "round" },
      paint: {
        "line-color": palette.interconnector,
        "line-width": byZoom(LINE_WIDTH_STOPS, 3.2),
        ...lineLight,
      },
    },
    {
      id: `${LAYER_PREFIX}lines-planned`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "lines",
      filter: lineFilter(state, false),
      layout: { visibility: show("lines") },
      paint: {
        "line-color": voltageColor(palette),
        "line-width": lineWidth,
        "line-dasharray": [2, 2],
        ...lineLight,
      },
    },
    {
      id: `${LAYER_PREFIX}lines`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "lines",
      filter: lineFilter(state, true),
      layout: { visibility: show("lines"), "line-cap": "round", "line-join": "round" },
      paint: { "line-color": voltageColor(palette), "line-width": lineWidth, ...lineLight },
    },
    {
      id: `${LAYER_PREFIX}lines-selected`,
      type: "line",
      source: GRID_SOURCE,
      "source-layer": "lines",
      filter: selectionFilter(state.selected),
      layout: { "line-cap": "round" },
      paint: {
        "line-color": palette.selection,
        "line-width": byZoom(LINE_WIDTH_STOPS, 1, 4),
        "line-opacity": 0.55,
      },
    },
  );

  // Projects of the EU Union list (Faza U), above the grid: a line is drawn straight between the end points
  // the list names (schematic, not the route), so it is dashed and in a colour of its own; a storage project
  // is a ring at its site.
  layers.push(
    {
      id: UNION_LINES_LAYER,
      type: "line",
      source: UNION_SOURCE,
      filter: ["!=", ["geometry-type"], "Point"],
      layout: { visibility: show("union"), "line-cap": "round" },
      paint: {
        "line-color": palette.union,
        "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2.5, 10, 4],
        "line-dasharray": [1, 1.5],
      },
    },
    {
      id: UNION_SITES_LAYER,
      type: "circle",
      source: UNION_SOURCE,
      filter: ["==", ["geometry-type"], "Point"],
      layout: { visibility: show("union") },
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 5, 10, 8],
        "circle-color": palette.casing,
        "circle-stroke-color": palette.union,
        "circle-stroke-width": 3,
      },
    },
  );

  // Hover thickens the ring and turns it the selection colour; the fill is left alone so the
  // technology or voltage colour stays readable under the pointer.
  // A planned or building plant is a ring with a light fill, an operating one a full disc; both thick
  // enough to read at the region's scale. The disc's casing (the ground's colour) parts it from a line of
  // the same colour beneath: hydro and 110 kV, wind and 220 kV are close in both palettes.
  const hollow = (color: string | Expr) => ({
    "circle-opacity": HOLLOW_FILL,
    ...hoverStroke(palette, 2, color),
  });
  const solid = { "circle-opacity": 0.92, ...hoverStroke(palette, PLANT_CASING, palette.casing) };

  layers.push(
    {
      id: `${LAYER_PREFIX}substations-planned`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "substations",
      filter: substationFilter(state, false),
      layout: { visibility: show("substations") },
      paint: {
        "circle-radius": substationRadius,
        "circle-color": voltageColor(palette),
        ...hollow(voltageColor(palette)),
        ...gridMarkLight(0.15),
      },
    },
    {
      id: `${LAYER_PREFIX}substations`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "substations",
      filter: substationFilter(state, true),
      layout: { visibility: show("substations") },
      paint: {
        "circle-radius": substationRadius,
        "circle-color": voltageColor(palette),
        ...solid,
        ...gridMarkLight(0.92),
      },
    },
    // A halo under the running plants (2026-11-16), like the one under the lines and the data centres: in
    // the dark theme a plant is a light, not only a dot. Its own technology colour, blurred; a spotlight
    // dims it with its plant. The light theme has no glow anywhere (palette.plantGlow is 0 there).
    ...(palette.plantGlow > 0
      ? [
          {
            id: `${LAYER_PREFIX}plants-glow`,
            type: "circle",
            source: GRID_SOURCE,
            "source-layer": "plants",
            filter: plantFilter(state, true),
            layout: { visibility: show("plants") },
            paint: {
              "circle-radius": byZoom(PLANT_RADIUS_STOPS, 2.2, 4),
              "circle-color": technologyColor(palette),
              "circle-blur": 1,
              "circle-opacity": plantOpacity(spotlight, palette.plantGlow),
            },
          } satisfies LayerSpecification,
        ]
      : []),
    {
      id: `${LAYER_PREFIX}plants-planned`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "plants",
      filter: plantFilter(state, false),
      layout: {
        visibility: show("plants"),
        "circle-sort-key": ["-", ["coalesce", ["get", "capacityMw"], 0]],
      },
      paint: {
        "circle-radius": plantRadius,
        "circle-color": technologyColor(palette),
        ...hollow(technologyColor(palette)),
        ...plantLight(0.15),
      },
    },
    {
      id: `${LAYER_PREFIX}plants`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "plants",
      filter: plantFilter(state, true),
      // small plants drawn last so they stay clickable on top of large ones
      layout: {
        visibility: show("plants"),
        "circle-sort-key": ["-", ["coalesce", ["get", "capacityMw"], 0]],
      },
      paint: {
        "circle-radius": plantRadius,
        "circle-color": technologyColor(palette),
        ...solid,
        ...plantLight(0.92),
      },
    },
    // The type's sign inside each disc (plantIcons.ts), where the disc is large enough to hold one: in the
    // ground's colour on a running plant, in the type's colour in a planned plant's ring.
    ...[true, false].map((operating): LayerSpecification => ({
      id: `${LAYER_PREFIX}${operating ? "plant-signs" : "plant-signs-planned"}`,
      type: "symbol",
      source: GRID_SOURCE,
      "source-layer": "plants",
      minzoom: SIGN_MIN_ZOOM,
      filter: plantFilter(state, operating),
      layout: {
        visibility: show("plants"),
        "icon-image": plantSignImage,
        "icon-size": signSize,
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "symbol-sort-key": ["-", ["coalesce", ["get", "capacityMw"], 0]],
      },
      paint: {
        "icon-color": operating ? palette.casing : technologyColor(palette),
        "icon-opacity": signOpacity(spotlight),
      },
    })),
    // Time machine (Faza 18-3): plants GEM lists as retired, from the timeline. While they ran they look
    // like any plant; once closed they stay as grey outlines, unlike the coloured rings of planned plants.
    {
      id: `${LAYER_PREFIX}timeline-closed`,
      type: "circle",
      source: TIMELINE_SOURCE,
      filter: ["==", ["get", "phase"], "closed"],
      layout: { visibility: visible(state.year !== null && state.layers.has("plants")) },
      paint: {
        "circle-radius": plantRadius,
        "circle-opacity": 0,
        "circle-stroke-color": palette.border,
        "circle-stroke-width": 1.4,
        "circle-stroke-opacity": 0.9,
      },
    },
    {
      id: `${LAYER_PREFIX}timeline-running`,
      type: "circle",
      source: TIMELINE_SOURCE,
      filter: ["==", ["get", "phase"], "running"],
      layout: {
        visibility: visible(state.year !== null && state.layers.has("plants")),
        "circle-sort-key": ["-", ["coalesce", ["get", "capacityMw"], 0]],
      },
      paint: {
        "circle-radius": plantRadius,
        "circle-color": technologyColor(palette),
        "circle-opacity": 0.92,
        "circle-stroke-color": palette.casing,
        "circle-stroke-width": 1,
      },
    },
    // Data centres are loads, not generation, so they stay out of the technology palette entirely: one
    // dark slate colour, a ring for the ones not yet running, and a legend entry that names them.
    // (A distinct shape would mean sprites or SDF icons; that machinery is not worth it for one layer.)
    // A halo under the running ones (2026-11-16): there are few of them and their dots are small, so
    // with the layer switched on they were close to invisible among the lines. Same colour, blurred, so the
    // legend's dot still names what glows.
    {
      id: `${LAYER_PREFIX}datacenters-glow`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "datacenters",
      filter: dataCenterFilter(state, true),
      layout: { visibility: show("datacenters") },
      paint: {
        "circle-radius": byZoom(DATACENTER_RADIUS_STOPS, 2.4, 7),
        "circle-color": palette.datacenter,
        "circle-blur": 1,
        "circle-opacity": palette.datacenterGlow,
      },
    },
    {
      id: `${LAYER_PREFIX}datacenters-planned`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "datacenters",
      filter: dataCenterFilter(state, false),
      layout: { visibility: show("datacenters") },
      paint: {
        "circle-radius": datacenterRadius,
        "circle-color": palette.datacenter,
        ...hollow(palette.datacenter),
      },
    },
    {
      id: `${LAYER_PREFIX}datacenters`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "datacenters",
      filter: dataCenterFilter(state, true),
      layout: { visibility: show("datacenters") },
      paint: { "circle-radius": datacenterRadius, "circle-color": palette.datacenter, ...solid },
    },
    {
      id: `${LAYER_PREFIX}datacenters-selected`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "datacenters",
      filter: selectionFilter(state.selected),
      paint: {
        "circle-radius": byZoom(DATACENTER_RADIUS_STOPS, 1, 5),
        "circle-color": "rgba(0,0,0,0)",
        "circle-stroke-color": palette.selection,
        "circle-stroke-width": 3,
      },
    },
    {
      id: `${LAYER_PREFIX}points-selected`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "plants",
      filter: selectionFilter(state.selected),
      paint: {
        "circle-radius": byZoom(PLANT_RADIUS_STOPS, 1, 5),
        "circle-color": "rgba(0,0,0,0)",
        "circle-stroke-color": palette.selection,
        "circle-stroke-width": 3,
      },
    },
    {
      id: `${LAYER_PREFIX}substations-selected`,
      type: "circle",
      source: GRID_SOURCE,
      "source-layer": "substations",
      filter: selectionFilter(state.selected),
      paint: {
        "circle-radius": byZoom(SUBSTATION_RADIUS_STOPS, 1, 5),
        "circle-color": "rgba(0,0,0,0)",
        "circle-stroke-color": palette.selection,
        "circle-stroke-width": 3,
      },
    },
  );

  // Gas production per country: a disc whose area follows the latest gas day, at the country's anchor.
  // There is one figure per country, so the disc is the whole layer; the days are in the details.
  layers.push({
    id: `${LAYER_PREFIX}gas`,
    type: "circle",
    source: GAS_SOURCE,
    layout: { visibility: show("gas") },
    paint: {
      "circle-radius": GAS_RADIUS,
      "circle-color": palette.gas,
      "circle-opacity": 0.55,
      "circle-stroke-color": palette.gas,
      "circle-stroke-width": hovered(3, 1.5),
      "circle-stroke-opacity": 0.95,
    },
  });
  layers.push(
    selectedRing("gas", GAS_SOURCE, undefined, ["+", GAS_RADIUS, 4], palette, state.selected, show("gas")),
  );

  // HEP ODS free capacity (Faza 25): a point per substation, stronger the more a new plant can connect;
  // 110/x kV larger than 35/x kV; the best categories drawn on top where points overlap.
  const cap = palette.capacity;
  const byLevel = (hv: number, mv: number): ExpressionSpecification => [
    "match",
    ["get", "level"],
    "hv",
    hv,
    mv,
  ];
  layers.push({
    id: CAPACITY_LAYER,
    type: "circle",
    source: CAPACITY_SOURCE,
    layout: { visibility: show("capacity"), "circle-sort-key": ["get", "rank"] },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, byLevel(5, 3.5), 11, byLevel(9, 6)],
      "circle-color": [
        "match",
        ["get", "existing"],
        "A",
        cap.A,
        "B",
        cap.B,
        "C",
        cap.C,
        "D",
        cap.D,
        cap.none,
      ],
      "circle-stroke-color": ["match", ["get", "existing"], "none", cap.noneRing, cap.ring],
      "circle-stroke-width": 1,
      // a substation with no room says so as clearly as one with room; it is drawn underneath (rank)
      "circle-opacity": ["match", ["get", "existing"], "none", 0.8, 0.95],
    },
  });

  // Gas storage (GIE AGSI): a ringed disc where the operator's platform places the facility, with the
  // gas layer. How full it is stands next to it as a number, never as a size: sizes here mean flows.
  layers.push({
    id: GAS_STORAGE_LAYER,
    type: "circle",
    source: GAS_STORAGE_SOURCE,
    layout: { visibility: show("gas") },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 5, 10, 9],
      "circle-color": palette.casing,
      "circle-stroke-color": palette.gas,
      "circle-stroke-width": 3,
    },
  });
  if (labels) {
    layers.push({
      id: `${LAYER_PREFIX}gas-storage-labels`,
      type: "symbol",
      source: GAS_STORAGE_SOURCE,
      layout: {
        visibility: show("gas"),
        "text-field": ["concat", ["get", "name"], "\n", ["to-string", ["get", "full"]], " %"],
        "text-font": labels,
        "text-size": 11.5,
        "text-offset": [0, 1.2],
        "text-anchor": "top",
        "text-max-width": 12,
      },
      paint: {
        "text-color": palette.labelText,
        "text-halo-color": palette.labelHalo,
        "text-halo-width": 1.4,
      },
    });
  }

  // The points of the gas system that are one place (the LNG terminal, the border points): a circle whose
  // area follows what flowed through the point on the gas day the bar shows, on the country disc's scale.
  layers.push({
    id: GAS_FLOW_LAYER,
    type: "circle",
    source: GAS_FLOW_SOURCE,
    layout: { visibility: show("gas") },
    paint: {
      "circle-radius": GAS_FLOW_RADIUS,
      "circle-color": palette.gas,
      "circle-opacity": 0.3,
      "circle-stroke-color": palette.gas,
      "circle-stroke-width": 2,
    },
  });
  if (labels) {
    layers.push({
      id: `${LAYER_PREFIX}gas-flow-labels`,
      type: "symbol",
      source: GAS_FLOW_SOURCE,
      layout: {
        visibility: show("gas"),
        "text-field": ["get", "text"],
        "text-font": labels,
        "text-size": 11.5,
        "text-variable-anchor": ["top", "bottom", "left", "right"],
        "text-radial-offset": 1,
        "text-max-width": 12,
        "text-allow-overlap": true,
      },
      paint: {
        "text-color": palette.labelText,
        "text-halo-color": palette.labelHalo,
        "text-halo-width": 1.4,
      },
    });
  }

  // LNG terminals (GIE ALSI, plan "LNG"): a disc in the gas colour with the casing's ring, the other way
  // round from storage, over the flow circles (on Krk the terminal sits in the circle of what it sends into
  // the Croatian system). The label is the terminal and how much of its declared send-out it used.
  layers.push({
    id: LNG_LAYER,
    type: "circle",
    source: LNG_SOURCE,
    layout: { visibility: show("gas") },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 5, 10, 9],
      "circle-color": palette.gas,
      "circle-stroke-color": palette.casing,
      "circle-stroke-width": 2.5,
    },
  });
  if (labels) {
    layers.push({
      id: `${LAYER_PREFIX}lng-labels`,
      type: "symbol",
      source: LNG_SOURCE,
      layout: {
        visibility: show("gas"),
        "text-field": ["get", "text"],
        "text-font": labels,
        "text-size": 11.5,
        "text-offset": [0, -1.2],
        "text-anchor": "bottom",
        "text-max-width": 12,
      },
      paint: {
        "text-color": palette.labelText,
        "text-halo-color": palette.labelHalo,
        "text-halo-width": 1.4,
      },
    });
  }

  // Gas across the borders (map/gasArrows.ts): an arrow of a fixed size on the screen where the pipeline
  // crosses, the way the gas went net that gas day, its width by the GWh (capped). Quieter than the grid
  // and the plants; dashes move along it with the gas. One crossing may be lit, the others recede.
  const crossingShare = (full: number): number | ExpressionSpecification =>
    gasLit === null ? full : ["case", ["==", ["get", "id"], gasLit], 1, Math.round(full * 0.3 * 100) / 100];
  const shaft: FilterSpecification = ["==", ["geometry-type"], "LineString"];
  layers.push(
    {
      id: `${LAYER_PREFIX}gas-border-casing`,
      type: "line",
      source: GAS_BORDER_SOURCE,
      filter: shaft,
      layout: { visibility: show("gas"), "line-cap": "round" },
      paint: {
        "line-color": palette.casing,
        "line-width": ["+", ["get", "width"], 2],
        "line-opacity": crossingShare(0.7),
      },
    },
    {
      id: `${LAYER_PREFIX}gas-border-arrows`,
      type: "line",
      source: GAS_BORDER_SOURCE,
      filter: shaft,
      layout: { visibility: show("gas"), "line-cap": "round" },
      paint: {
        "line-color": palette.gas,
        "line-width": ["get", "width"],
        "line-opacity": crossingShare(0.8),
      },
    },
    {
      // only where gas went across; butt caps, so a zero-length dash of the pattern draws nothing
      id: GAS_DASH_LAYER,
      type: "line",
      source: GAS_BORDER_SOURCE,
      filter: ["all", shaft, [">", ["get", "kwh"], 0]],
      layout: { visibility: show("gas"), "line-cap": "butt" },
      paint: {
        "line-color": palette.casing,
        "line-width": ["max", 1, ["*", ["get", "width"], 0.5]],
        "line-opacity": crossingShare(0.75),
        "line-dasharray": [...stepPattern(0)],
      },
    },
    {
      id: `${LAYER_PREFIX}gas-border-heads`,
      type: "fill",
      source: GAS_BORDER_SOURCE,
      filter: ["==", ["geometry-type"], "Polygon"],
      layout: { visibility: show("gas") },
      paint: {
        "fill-color": palette.gas,
        "fill-outline-color": palette.casing,
        "fill-opacity": crossingShare(0.9),
      },
    },
    {
      // unseen and wide: a 3 px arrow is too thin to tap
      id: GAS_BORDER_HIT_LAYER,
      type: "line",
      source: GAS_BORDER_SOURCE,
      filter: shaft,
      layout: { visibility: show("gas"), "line-cap": "round" },
      paint: { "line-color": palette.gas, "line-width": 24, "line-opacity": 0 },
    },
  );
  if (labels) {
    layers.push({
      id: `${LAYER_PREFIX}gas-border-labels`,
      type: "symbol",
      source: GAS_BORDER_SOURCE,
      filter: ["==", ["geometry-type"], "Point"],
      // a name and a figure at every crossing would crowd the region's view; closer, they have room
      minzoom: 7,
      layout: {
        visibility: show("gas"),
        "text-field": ["concat", ["get", "name"], "\n", ["get", "detail"]],
        "text-font": labels,
        "text-size": 11,
        "text-variable-anchor": ["left", "right", "top", "bottom"],
        "text-radial-offset": 1.6,
        "text-max-width": 12,
      },
      paint: {
        "text-color": palette.labelText,
        "text-halo-color": palette.labelHalo,
        "text-halo-width": 1.4,
        "text-opacity": crossingShare(1),
      },
    });
  }

  // Thermal springs from OpenStreetMap (Faza G-4): small water-blue points under the sites, in the same
  // source and told apart by `spring`; a natural feature, not a project, so one colour and one size.
  layers.push({
    id: GEOTHERMAL_SPRINGS_LAYER,
    type: "circle",
    source: GEOTHERMAL_SOURCE,
    filter: ["all", ["==", ["geometry-type"], "Point"], ["has", "spring"]],
    layout: { visibility: show("geothermal") },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 2.5, 10, 4.5],
      "circle-color": palette.geoSpring,
      "circle-stroke-color": palette.casing,
      "circle-stroke-width": 1,
    },
  });
  // Geothermal sites: solid for what runs, lighter for what is coming; size grows with electric capacity.
  layers.push({
    id: GEOTHERMAL_SITES_LAYER,
    type: "circle",
    source: GEOTHERMAL_SOURCE,
    filter: ["all", ["==", ["geometry-type"], "Point"], ["!", ["has", "spring"]]],
    layout: { visibility: show("geothermal") },
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["get", "mw"], 0, 5, 20, 7, 100, 11],
      "circle-color": [
        "match",
        ["get", "status"],
        "operating",
        palette.geoPhase.operating,
        "project",
        palette.geoPhase.project,
        "potential_confirmed",
        palette.geoPhase.potential_confirmed,
        "exploration",
        palette.geoPhase.exploration,
        "stopped",
        palette.geoPhase.stopped,
        palette.geoPhase.local_project,
      ],
      "circle-stroke-color": palette.casing,
      "circle-stroke-width": 1.5,
    },
  });
  // The map's geothermal plants outside Croatia (Faza G, G-2), drawn like the sites: in operation solid, the
  // rest as projects. Croatia has its curated sites instead. The plants layer draws them itself when it shows
  // geothermal, so this one steps aside then: no point twice, no doubt which one a click opens.
  const plantsShowGeothermal = state.layers.has("plants") && state.technologies.has("geothermal");
  layers.push({
    id: GEOTHERMAL_PLANTS_LAYER,
    type: "circle",
    source: GRID_SOURCE,
    "source-layer": "plants",
    filter: ["all", ["==", ["get", "technology"], "geothermal"], ["!=", ["get", "country"], CURATED_COUNTRY]],
    layout: { visibility: visible(state.layers.has("geothermal") && !plantsShowGeothermal) },
    paint: {
      "circle-radius": [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "capacityMw"], 0],
        0,
        5,
        20,
        7,
        100,
        11,
      ],
      "circle-color": [
        "match",
        ["get", "status"],
        "operating",
        palette.geoPhase.operating,
        palette.geoPhase.project,
      ],
      // a plant like any other: hover and selection light its ring
      ...hoverStroke(palette, 1.5, palette.casing),
    },
  });

  // Oil terminals and refineries: a tank or a plant with a chimney (oilMarks.ts), empty where nothing runs, in
  // the colour of oil everywhere on the map. One size for all: their capacities are in different units.
  layers.push({
    id: OIL_SITES_LAYER,
    type: "symbol",
    source: OIL_SOURCE,
    layout: {
      visibility: show("oil"),
      "icon-image": oilMarkImage,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.95, 10, 1.35],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: {
      "icon-color": palette.pipeline.oil,
      "icon-halo-color": palette.casing,
      "icon-halo-width": 1.5,
    },
  });

  // Live flows on top of the grid: arcs scaled by MW, arrowheads as small triangles (no glyphs needed).
  const liveVisibility = visible(state.live);
  const halo = palette.flowHalo;
  layers.push(
    {
      // dark theme: a glow in the flow colour; light theme: a soft shadow below the arc (Faza 18)
      id: FLOW_HALO_LAYER,
      type: "line",
      source: LIVE_SOURCE,
      filter: ["==", ["geometry-type"], "LineString"],
      layout: { visibility: liveVisibility, "line-cap": "round" },
      paint: {
        "line-color": halo.color,
        "line-opacity": halo.opacity,
        "line-width": arcWidth(halo.extra),
        "line-blur": halo.blur,
        "line-translate": [0, halo.offsetY],
      },
    },
    {
      // light theme: a pale edge that parts the arc from the lines and points beneath it
      id: FLOW_CASING_LAYER,
      type: "line",
      source: LIVE_SOURCE,
      filter: ["==", ["geometry-type"], "LineString"],
      layout: { visibility: visible(state.live && halo.casing > 0), "line-cap": "round" },
      paint: { "line-color": palette.casing, "line-width": arcWidth(halo.casing) },
    },
    {
      id: `${LAYER_PREFIX}live-arcs`,
      type: "line",
      source: LIVE_SOURCE,
      filter: ["==", ["geometry-type"], "LineString"],
      layout: { visibility: liveVisibility, "line-cap": "round" },
      paint: {
        "line-color": palette.flow,
        "line-opacity": 0.85,
        "line-width": arcWidth(0),
      },
    },
    {
      // pale dashes travelling along the arc in the direction of the flow (flowAnimation.ts)
      id: FLOW_DASH_LAYER,
      type: "line",
      source: LIVE_SOURCE,
      filter: ["==", ["geometry-type"], "LineString"],
      // butt caps: a zero-length dash in the pattern must not render as a dot
      layout: { visibility: liveVisibility, "line-cap": "butt" },
      paint: {
        "line-color": palette.casing,
        "line-opacity": 0.75,
        "line-width": ["interpolate", ["linear"], ["get", "mw"], 0, 0.6, 500, 1.6, 1500, 3.5],
        "line-dasharray": [...stepPattern(0)],
      },
    },
    {
      id: `${LAYER_PREFIX}live-heads`,
      type: "fill",
      source: LIVE_SOURCE,
      filter: ["==", ["geometry-type"], "Polygon"],
      layout: { visibility: liveVisibility },
      paint: { "fill-color": palette.flow, "fill-opacity": 0.95 },
    },
  );

  if (labels) {
    // the day's figure on each gas disc, in GWh with one decimal, formatted the way the interface is
    layers.push({
      id: `${LAYER_PREFIX}gas-labels`,
      type: "symbol",
      source: GAS_SOURCE,
      layout: {
        visibility: show("gas"),
        "text-field": [
          "concat",
          [
            "number-format",
            ["/", ["get", "latestKwh"], 1_000_000],
            { locale: state.lang, "min-fraction-digits": 1, "max-fraction-digits": 1 },
          ],
          " GWh",
        ],
        "text-font": labels,
        "text-size": 12,
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: {
        "text-color": palette.labelText,
        "text-halo-color": palette.labelHalo,
        "text-halo-width": 1.6,
      },
    });
    const plantLabel = {
      type: "symbol" as const,
      source: GRID_SOURCE,
      "source-layer": "plants",
      minzoom: 7,
      paint: {
        "text-color": palette.labelText,
        "text-halo-color": palette.labelHalo,
        "text-halo-width": 1.4,
        // the names follow their plants: a lit technology keeps only its own names (below), a lit voltage
        // lets them step back with the plants
        ...(spotlight === null ? {} : { "text-opacity": plantOpacity(spotlight, 1) }),
      },
    };
    const litNames = plantLabelFilter(spotlight);
    const named = (filter: ExpressionSpecification): ExpressionSpecification =>
      litNames === null ? filter : ["all", filter, litNames];
    const plantLabelSize: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 7, 10.5, 12, 12.5];
    // the Croatian name where the pipeline gives one (names.py: "Sunčana elektrana Apelovac"), as the
    // tooltip and the details say it; the plant's own name everywhere else
    const plantLabelName: ExpressionSpecification =
      state.lang === "hr" ? ["coalesce", ["get", "nameHr"], ["get", "name"]] : ["get", "name"];
    layers.push({
      ...plantLabel,
      id: `${LAYER_PREFIX}plant-labels`,
      filter: named(["all", ["has", "name"], ["!", ["has", "expansionOf"]], plantFilter(state, true)]),
      layout: {
        visibility: show("plants"),
        "text-field": plantLabelName,
        "text-font": labels,
        "text-size": plantLabelSize,
        "text-offset": [0, 1.1],
        "text-anchor": "top",
        "text-optional": true,
        "symbol-sort-key": ["-", ["coalesce", ["get", "capacityMw"], 0]],
      },
    });
    // A new part of a running plant carries the plant's own name in the source and sits on its very spot.
    // Its label says which it is and goes under the plant's own. A layer of its own, for two reasons found
    // on the live map (2026-11-17): the labels above are for plants in operation only, which an expansion
    // never is; and placed with the others it would collide with the label of the plant it sits on.
    layers.push({
      ...plantLabel,
      id: `${LAYER_PREFIX}plant-expansion-labels`,
      filter: named(["all", ["has", "name"], ["has", "expansionOf"], plantFilter(state, false)]),
      layout: {
        visibility: show("plants"),
        "text-field": [
          "concat",
          plantLabelName,
          " (",
          ["match", ["get", "status"], "construction", words.expansion_construction, words.expansion_planned],
          ")",
        ],
        "text-font": labels,
        "text-size": plantLabelSize,
        "text-offset": [0, 4],
        "text-anchor": "top",
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
    });
  }
  // The grid next to the selected plant: the lines that end at its nearest substation, and that
  // substation. Drawn from the tiles whether or not the lines and substations layers are switched on: the
  // reader asked about this plant, not for another layer.
  if (around) {
    const isLine: ExpressionSpecification = ["in", ["get", "id"], ["literal", around.lines]];
    layers.push(
      {
        id: `${LAYER_PREFIX}around-lines-glow`,
        type: "line",
        source: GRID_SOURCE,
        "source-layer": "lines",
        filter: isLine,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": palette.traveller, "line-width": 8, "line-blur": 6, "line-opacity": 0.5 },
      },
      {
        id: `${LAYER_PREFIX}around-lines`,
        type: "line",
        source: GRID_SOURCE,
        "source-layer": "lines",
        filter: isLine,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": palette.traveller, "line-width": 2 },
      },
      {
        id: `${LAYER_PREFIX}around-substation`,
        type: "circle",
        source: GRID_SOURCE,
        "source-layer": "substations",
        filter: ["==", ["get", "id"], around.substation],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, 5, 12, 10],
          "circle-color": palette.traveller,
          "circle-opacity": 0.25,
          "circle-stroke-color": palette.traveller,
          "circle-stroke-width": 2,
        },
      },
    );
  }

  // A guided story's marks (stories/marks.ts): where something happened, above the grid it happened on. A
  // red dot in a white casing, so it parts from the red 400 kV lines. The mark of the step's own moment gets a
  // swelling ring from MapView (an HTML marker, CSS-animated, so the style stays still); an earlier mark keeps a
  // quiet ring here, so a step that gathers both faults still shows both clearly. Empty unless a step has marks.
  // A named place (StoryMark.place) is no fault: its name alone, in the labels' own colour, under the disc its
  // layer draws.
  const current: ExpressionSpecification = ["!", ["get", "past"]];
  const place: ExpressionSpecification = ["has", "place"];
  layers.push(
    {
      id: MARK_RING_LAYER,
      type: "circle",
      source: MARKS_SOURCE,
      filter: ["get", "past"],
      paint: {
        "circle-radius": 12,
        "circle-opacity": 0,
        "circle-stroke-color": palette.fault,
        "circle-stroke-width": 2,
        "circle-stroke-opacity": 0.6,
      },
    },
    {
      id: `${LAYER_PREFIX}story-mark`,
      type: "circle",
      source: MARKS_SOURCE,
      filter: ["!", place],
      paint: {
        "circle-radius": ["case", current, 7, 6],
        "circle-color": palette.fault,
        "circle-opacity": ["case", current, 1, 0.8],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2.5,
        "circle-stroke-opacity": ["case", current, 1, 0.8],
      },
    },
  );
  if (labels) {
    layers.push({
      id: `${LAYER_PREFIX}story-mark-label`,
      type: "symbol",
      source: MARKS_SOURCE,
      layout: {
        "text-field": ["get", "label"],
        "text-font": labels,
        "text-size": 13,
        "text-offset": [0, 1.3],
        "text-anchor": "top",
        // one line: "Ispad 12:09 (približno)" broke in two at the default 10 ems
        "text-max-width": 30,
        // the point of the step: always drawn, and the basemap's place names (placed after ours, being below
        // it) give way instead of being written across it
        "text-allow-overlap": true,
        "text-ignore-placement": false,
        // a clear image over the dot and its ring (plantIcons.ts), so the basemap's names keep off the ring
        // too, not only off the label: circles take no part in placing names
        "icon-image": MARK_SPACE_IMAGE,
        "icon-allow-overlap": true,
        "icon-ignore-placement": false,
      },
      paint: {
        "text-color": ["case", place, palette.labelText, current, palette.fault, palette.labelText],
        "text-opacity": ["case", current, 1, 0.85],
        "text-halo-color": palette.labelHalo,
        "text-halo-width": 2,
      },
    });
  }

  // Air quality "now" (Faza Z, data/air.ts): one disc per city in its EAQI band's colour, ringed so that EEA's
  // pale and dark colours both stand out from the land, with the city's name. Only while the layer is on (its
  // source is declared only then), so every other style is unchanged.
  if (air) {
    const band: ExpressionSpecification = [
      "match",
      ["get", "band"],
      ...EAQI_ORDER.flatMap((key) => [key, palette.air.bands[key]]),
      palette.air.none,
    ] as unknown as ExpressionSpecification;
    layers.push({
      id: AIR_LAYER,
      type: "circle",
      source: AIR_SOURCE,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 8, 10, 14],
        "circle-color": band,
        // a city with no hourly measurements at all (data/air.ts `hourly`) keeps its ring and loses its fill:
        // nothing is late there, there is only its winters to read. Still a target for a click.
        "circle-opacity": ["case", ["boolean", ["get", "hourly"], true], 1, 0],
        "circle-stroke-color": palette.air.ring,
        "circle-stroke-width": 2,
      },
    });
    if (labels) {
      layers.push({
        id: `${LAYER_PREFIX}air-labels`,
        type: "symbol",
        source: AIR_SOURCE,
        layout: {
          "text-field": ["get", "name"],
          "text-font": labels,
          "text-size": 12,
          "text-offset": [0, 1.4],
          "text-anchor": "top",
          "text-max-width": 12,
        },
        paint: {
          "text-color": palette.labelText,
          "text-halo-color": palette.labelHalo,
          "text-halo-width": 1.4,
        },
      });
    }
  }

  // A guided story's point of light and the trail behind it (stories/travel.ts), above everything else.
  // The source is empty unless a story is showing its traveller, so these layers normally draw nothing.
  layers.push(
    {
      id: `${LAYER_PREFIX}travel-trail-glow`,
      type: "line",
      source: TRAVEL_SOURCE,
      filter: ["==", ["geometry-type"], "LineString"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": palette.traveller, "line-width": 9, "line-blur": 7, "line-opacity": 0.55 },
    },
    {
      id: `${LAYER_PREFIX}travel-trail`,
      type: "line",
      source: TRAVEL_SOURCE,
      filter: ["==", ["geometry-type"], "LineString"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": palette.traveller, "line-width": 2.4 },
    },
    {
      id: `${LAYER_PREFIX}travel-head-glow`,
      type: "circle",
      source: TRAVEL_SOURCE,
      filter: ["==", ["geometry-type"], "Point"],
      paint: {
        "circle-radius": 18,
        "circle-color": palette.traveller,
        "circle-blur": 1,
        "circle-opacity": 0.7,
      },
    },
    {
      id: `${LAYER_PREFIX}travel-head`,
      type: "circle",
      source: TRAVEL_SOURCE,
      filter: ["==", ["geometry-type"], "Point"],
      paint: {
        "circle-radius": 5.5,
        "circle-color": "#ffffff",
        "circle-stroke-color": palette.traveller,
        "circle-stroke-width": 2.5,
      },
    },
  );
  return layers;
}
