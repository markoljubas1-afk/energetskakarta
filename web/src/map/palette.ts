/** Map colours. One source of truth for the map layers and the legend; tuned for both themes. */
import type { EaqiBand } from "../data/air";
import type { Band } from "../data/greenShare";
import type { Medium, Substance, Technology, VoltageClass } from "../domain";

export type Theme = "light" | "dark";

export interface Palette {
  voltage: Record<VoltageClass, string>;
  technology: Record<Technology, string>;
  casing: string;
  interconnector: string;
  selection: string;
  /** live cross-border flows */
  flow: string;
  /** gas production discs: the pipeline gas colour, so gas is one colour everywhere */
  gas: string;
  /** offshore pipelines by medium */
  pipeline: Record<Medium, string>;
  /** extraction sites by what they dig; oil and gas match the pipeline media so one colour means one fuel */
  substance: Record<Substance, string>;
  datacenter: string;
  /** opacity of the blurred halo under running data centres */
  datacenterGlow: number;
  /** opacity of the halo under running plants; 0: none (the light theme, like the lines' glow) */
  plantGlow: number;
  /** the point of light of a guided story and its trail */
  traveller: string;
  /**
   * a guided story's mark of a fault (stories/marks.ts): a red stronger than the 400 kV lines it sits on, in a
   * white casing that parts it from them
   */
  fault: string;
  charger: string;
  /** how green the electricity is right now (data/greenShare.ts): charging stations take their country's band */
  green: Record<Band, string>;
  /** cities' consumption: a warm tone, unlike any generation technology */
  city: string;
  cityRing: string;
  labelText: string;
  labelHalo: string;
  /** fallback basemap */
  sea: string;
  land: string;
  landOutside: string;
  border: string;
  outsideMask: string;
  /**
   * Day-ahead price fill of the countries (Faza 18-2): cold below zero, neutral at zero, warm when dear.
   * Stops are EUR/MWh; the fill sits under the grid, so it stays translucent.
   */
  price: { stops: readonly (readonly [number, string])[]; opacity: number };
  /**
   * An hour's price as a field of the price page (seo/energyPages.ts, `PRICE_EDGES`): blue below zero, then one warm
   * hue that stands out the more, the dearer the hour. Solid colours, so not the map's washed fill.
   */
  priceBands: readonly [string, string, string, string, string, string];
  /** Soft glow under transmission lines (Faza 18-4): only the muted dark theme glows; 0 switches it off. */
  lineGlow: number;
  /**
   * Under the live flow arcs: in the dark theme a glow in the flow colour; in the light theme a soft shadow,
   * shifted down, that lifts the arc off the map, plus a pale casing that parts it from the grid beneath.
   * `extra` and `casing` are line widths added to the arc's own (px); casing 0 = none.
   */
  flowHalo: { color: string; opacity: number; extra: number; blur: number; offsetY: number; casing: number };
  /** Geothermal potential (Faza 21): heat flow in mW/m², one warm ramp from pale yellow to deep red. */
  heatFlow: { stops: readonly (readonly [number, string])[]; opacity: number };
  /**
   * HEP ODS acceptance categories (Faza 25), one hue from light to strong: an ordinal band of how much a new
   * plant can connect, not a verdict, so no red and green. "none" is a muted ring.
   */
  capacity: Record<"none" | "A" | "B" | "C" | "D", string> & { ring: string; noneRing: string };
  /**
   * The European Air Quality Index (Faza Z): EEA's own six colours, so the map reads like every other EAQI map,
   * on both themes. Several are pale or dark against the land, so each disc has a ring in the label colour that
   * carries the contrast; "none" (no recent measurement) is a grey kept apart from every band.
   */
  air: {
    bands: Record<EaqiBand, string>;
    none: string;
    ring: string;
    /**
     * The winter tab's median PM2.5 (Z3): one blue hue, low to high, six steps, each with the text drawn on it
     * (a sixth, ≥ 75, since 2026-12-18: Slavonski Brod's grid was nearly all in "≥ 50").
     * Deliberately not the index colours: a daily median is not the hourly index. Checked with the dataviz
     * validator (ordinal; the lowest step clears 2:1 on the bar) and every text clears 4.5:1 on its step.
     */
    medianSteps: readonly [string, string, string, string, string, string];
    medianInk: readonly [string, string, string, string, string, string];
    /**
     * Two cities side by side on the air page (Z3b): identity, so two categorical hues (the dataviz reference's
     * first two slots), validated together in each theme. The light orange is under 3:1 on the card, so every
     * chart that uses it has a legend and a table beside it.
     */
    cities: readonly [string, string];
    /**
     * The winter stripes (air/winterDays.ts), a colour per band of a day. Particles and temperature are
     * diverging: blue up to the EU daily limit (or freezing) and warm above it; wind is one hue. A missing day is
     * the page itself, so every band stands clear of the ground as well as of the others (palette.test.ts).
     */
    days: {
      pm25: readonly [string, string, string, string, string, string];
      temperatureMean: readonly [string, string, string, string, string];
      windMean: readonly [string, string, string, string, string];
    };
    /** the dashed line of a limit (EU daily PM2.5): neutral, so it never reads as a third series */
    limit: string;
  };
  /** Geothermal sites by phase: what runs is solid and strong, what is coming is lighter. */
  geoPhase: Record<
    "operating" | "project" | "potential_confirmed" | "exploration" | "local_project" | "stopped",
    string
  >;
  /** thermal springs from OpenStreetMap (Faza G-4): water-blue, apart from the warm colours of the sites */
  geoSpring: string;
  /**
   * Projects of the EU Union list (Faza U), schematic: one colour of its own, apart from the voltages and the
   * plants, so a straight line between two end points is never read as a planned line of OpenStreetMap.
   */
  union: string;
  /**
   * The first-visit intro (Faza 22) is always at night, whatever the theme: a veil darkens the basemap under
   * the data, the region's borders glow, the grid glows at `glow`, cities give off a warm light, and around
   * the globe there is sky.
   */
  intro: {
    night: string;
    veil: number;
    glow: number;
    cityGlow: string;
    sky: string;
    horizon: string;
    /** the region's borders, glowing while the camera comes in */
    region: string;
    /** the countries' names over the night */
    ink: string;
  };
}

/** The same in both themes: the intro is night, and the light theme dawns when it ends. */
const INTRO: Palette["intro"] = {
  night: "#0E151C",
  veil: 0.62,
  glow: 0.9,
  cityGlow: "#FFC680",
  sky: "#0B1622",
  horizon: "#2F6E9E",
  region: "#F2D9A6",
  ink: "#EEF3F7",
};

const light: Palette = {
  voltage: {
    "380+": "#C0310C",
    "220-379": "#037549",
    "110-219": "#0D82E0",
    "60-109": "#7F529A",
    "<60": "#A38EBD",
    unknown: "#757E87",
  },
  technology: {
    hydro: "#4766A2",
    pumped_storage: "#295888",
    solar: "#CF9A1F",
    wind: "#329A7A",
    nuclear: "#826DBA",
    gas: "#CF6E2D",
    coal: "#5F564E",
    lignite: "#8A6B4C",
    oil: "#994628",
    biomass: "#62964C",
    geothermal: "#BE4F23",
    battery: "#41857E",
    other: "#89949F",
  },
  casing: "#F3F4F5",
  interconnector: "rgba(31, 111, 139, 0.28)",
  selection: "#1F6F8B",
  flow: "#1F6F8B",
  gas: "#B5652B",
  pipeline: { gas: "#B5652B", oil: "#5B4636", other: "#8A6F9E", unknown: "#8A8F96" },
  datacenter: "#2E3B4E",
  datacenterGlow: 0.3,
  plantGlow: 0,
  traveller: "#D97A00",
  fault: "#D0021B",
  charger: "#8E6480",
  green: { high: "#038B63", mid: "#C98A12", low: "#CC4B24" },
  substance: {
    oil: "#5B4636",
    gas: "#B5652B",
    oil_gas: "#8A5A2E",
    coal: "#2F2F33",
    lignite: "#6B4F2A",
    peat: "#7A6A3A",
    uranium: "#4C8C3A",
    other: "#8A6F9E",
    unknown: "#8A8F96",
  },
  city: "rgba(214, 120, 48, 0.28)",
  cityRing: "#B8611E",
  labelText: "#1E262E",
  labelHalo: "rgba(243, 244, 245, 0.92)",
  sea: "#CDD8E0",
  land: "#F3F4F5",
  landOutside: "#E2E5E8",
  border: "#8A949E",
  outsideMask: "rgba(220, 223, 226, 0.55)",
  price: {
    stops: [
      [-50, "#3D7FB8"],
      [0, "#E4E7EA"],
      [100, "#D9A35B"],
      [200, "#B5532F"],
    ],
    opacity: 0.42,
  },
  priceBands: ["#2F6FB0", "#E3BE7C", "#D2954A", "#B9662F", "#8C3A1E", "#551A12"],
  lineGlow: 0,
  flowHalo: { color: "#1E262E", opacity: 0.22, extra: 5, blur: 4, offsetY: 2, casing: 3 },
  heatFlow: {
    stops: [
      [40, "#FFF1B8"],
      [60, "#FDC86A"],
      [80, "#F28B3C"],
      [100, "#D43D22"],
      [120, "#8E1414"],
    ],
    opacity: 0.5,
  },
  // no room is red, room is green and darker the more there is (decision 2026-11-16; "none" used to be grey)
  air: {
    bands: {
      good: "#50F0E6",
      fair: "#50CCAA",
      moderate: "#F0E641",
      poor: "#FF5050",
      veryPoor: "#960032",
      extremelyPoor: "#7D2181",
    },
    none: "#8A9097",
    ring: "#1E262E",
    medianSteps: ["#6AABF1", "#3F92EA", "#2370CD", "#1A5AAE", "#124590", "#0A2D63"],
    medianInk: ["#1E262E", "#1E262E", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF"],
    cities: ["#257DE0", "#F47230"],
    days: {
      pm25: ["#A3C3D3", "#6B9DB8", "#3B7294", "#E8AE33", "#CC5F17", "#931224"],
      temperatureMean: ["#10497B", "#3D86BD", "#86B4D3", "#A3968F", "#B9562A"],
      windMean: ["#123F33", "#2B6B58", "#4F9580", "#79B29E", "#9FC8BA"],
    },
    limit: "#5E6A75",
  },
  capacity: {
    none: "#C84029",
    A: "#CFE8DA",
    B: "#9DD0B5",
    C: "#5BAE88",
    D: "#2A7F5E",
    ring: "#FFFFFF",
    noneRing: "#8E2A22",
  },
  geoPhase: {
    operating: "#B3261E",
    project: "#E07A3F",
    potential_confirmed: "#C7922B",
    exploration: "#8A949E",
    local_project: "#8A949E",
    stopped: "#4E5862",
  },
  geoSpring: "#2E86AB",
  union: "#B5179E",
  intro: INTRO,
};

const dark: Palette = {
  voltage: {
    "380+": "#E47970",
    "220-379": "#79D692",
    "110-219": "#64A3FC",
    "60-109": "#A285BB",
    "<60": "#D1C1F0",
    unknown: "#A3AEB9",
  },
  technology: {
    hydro: "#65A2E1",
    pumped_storage: "#88B3DF",
    solar: "#E0BB55",
    wind: "#8ECEB6",
    nuclear: "#AB82BD",
    gas: "#EC9F8C",
    coal: "#9D9D9D",
    lignite: "#CF9A66",
    oil: "#C27F76",
    biomass: "#B2D58C",
    geothermal: "#DA754E",
    battery: "#65CFDB",
    other: "#A3AFB9",
  },
  casing: "#2A3036",
  interconnector: "rgba(95, 176, 204, 0.3)",
  selection: "#5FB0CC",
  flow: "#5FB0CC",
  gas: "#E09A5F",
  pipeline: { gas: "#E09A5F", oil: "#B89A84", other: "#B8A2CC", unknown: "#9EA5AD" },
  datacenter: "#C3D0E0",
  datacenterGlow: 0.5,
  plantGlow: 0.38,
  traveller: "#FFD166",
  fault: "#FF3B3B",
  charger: "#C9A0BC",
  green: { high: "#17A97B", mid: "#DFA527", low: "#E96138" },
  substance: {
    oil: "#B89A84",
    gas: "#E09A5F",
    oil_gas: "#D2A070",
    coal: "#B9BCC4",
    lignite: "#C8A46E",
    peat: "#C9B77A",
    uranium: "#8FD07A",
    other: "#B8A2CC",
    unknown: "#9EA5AD",
  },
  city: "rgba(240, 160, 90, 0.26)",
  cityRing: "#F0A05A",
  labelText: "#E4E8EC",
  labelHalo: "rgba(42, 48, 54, 0.92)",
  sea: "#26323B",
  land: "#3E464E",
  landOutside: "#353C43",
  border: "#6D7882",
  outsideMask: "rgba(42, 48, 54, 0.55)",
  price: {
    stops: [
      [-50, "#5F9FD6"],
      [0, "#4B545D"],
      [100, "#C08A45"],
      [200, "#E07A55"],
    ],
    opacity: 0.45,
  },
  priceBands: ["#5FA8E8", "#6E5C45", "#9A7444", "#C98F45", "#EDB257", "#FFE3A0"],
  lineGlow: 0.28,
  flowHalo: { color: "#5FB0CC", opacity: 0.5, extra: 8, blur: 7, offsetY: 0, casing: 0 },
  heatFlow: {
    stops: [
      [40, "#5A4A1E"],
      [60, "#8A5E1E"],
      [80, "#C0662A"],
      [100, "#E2502E"],
      [120, "#FF8A6B"],
    ],
    opacity: 0.55,
  },
  air: {
    bands: {
      good: "#50F0E6",
      fair: "#50CCAA",
      moderate: "#F0E641",
      poor: "#FF5050",
      veryPoor: "#960032",
      extremelyPoor: "#7D2181",
    },
    none: "#8A9097",
    ring: "#E4E8EC",
    medianSteps: ["#2370CD", "#4A93E6", "#74B0F0", "#9FC9F6", "#C6DFFA", "#E8F2FE"],
    medianInk: ["#FFFFFF", "#1E262E", "#1E262E", "#1E262E", "#1E262E", "#1E262E"],
    cities: ["#338CED", "#E76624"],
    days: {
      pm25: ["#41718E", "#6B9FB6", "#A9D0DB", "#F2C14E", "#EC7A2B", "#F23A32"],
      temperatureMean: ["#E2F3FF", "#93C8EA", "#5590B8", "#94878F", "#D0825E"],
      windMean: ["#E6F6EE", "#ACDBC6", "#79B9A0", "#53917B", "#467463"],
    },
    limit: "#A3AEB8",
  },
  capacity: {
    none: "#EE6838",
    A: "#4B7464",
    B: "#5E9B7F",
    C: "#76C29C",
    D: "#A6E6C3",
    ring: "#1E262E",
    noneRing: "#F2A39B",
  },
  geoPhase: {
    operating: "#FF7A66",
    project: "#F2A36B",
    potential_confirmed: "#E0B65C",
    exploration: "#9AA6B2",
    local_project: "#9AA6B2",
    stopped: "#5E6A76",
  },
  geoSpring: "#5BC0EB",
  union: "#F15BB5",
  intro: INTRO,
};

export const PALETTES: Record<Theme, Palette> = { light, dark };
