/** What the details panel shows, read from vector tile properties. */
import type { MapGeoJSONFeature } from "maplibre-gl";

import {
  DATA_SOURCES,
  EXTRACTION_KINDS,
  isOneOf,
  MEDIA,
  PLANNED_PHASES,
  SCOPE_COUNTRIES,
  SECTORS,
  STATUSES,
  SUBSTANCES,
  TECHNOLOGIES,
  type CountryCode,
  type DataSource,
  type ExtractionKind,
  type Medium,
  type PlannedPhase,
  type Sector,
  type Status,
  type Substance,
  type Technology,
  SOCKET_KINDS,
  type SocketKind,
} from "../domain";
import { INTERACTIVE_LAYERS } from "./layers";

const CHARGER_ACCESS = ["customers", "private"] as const;
type ChargerAccess = (typeof CHARGER_ACCESS)[number];

export interface ChargerSocket {
  kind: SocketKind;
  /** null: the map says it is there, not how many */
  count: number | null;
}

interface Base {
  id: string;
  status: Status;
  operator: string | null;
  /** Where the record's data comes from; tiles without the property are OpenStreetMap only. */
  sources: DataSource[];
  /** GEM wiki page, when GEM contributed. */
  gemUrl: string | null;
}

/** One sector of a city's inventory: electricity and all carriers, in MWh per year. */
export interface SectorEnergy {
  electricityMwh: number;
  totalMwh: number;
}

/** A city's reported consumption is not an asset: no status, no operator, its own record shape. */
export interface CitySelection {
  kind: "city";
  id: string;
  name: string;
  country: string;
  population: number | null;
  inventoryYear: number;
  baseline: boolean;
  electricityMwh: number;
  totalMwh: number;
  baselineYear: number | null;
  baselineElectricityMwh: number | null;
  sectors: Partial<Record<Sector, SectorEnergy>>;
  sources: DataSource[];
}

/** A country's gas production over the last gas days: no status, no operator, its own record shape. */
export interface GasSelection {
  kind: "gas";
  id: string;
  country: CountryCode;
  /** gas days, ISO dates, oldest first */
  days: string[];
  /** kWh per gas day, null where nothing was reported */
  kwhPerDay: (number | null)[];
  /** the production points behind the figure, as the platform names them */
  points: { label: string; operator: string }[];
  generatedAt: string;
  sources: DataSource[];
}

export type Selection =
  | CitySelection
  | GasSelection
  | (Base & {
      kind: "line" | "cable";
      voltagesKv: number[];
      maxVoltageKv: number | null;
      circuits: number | null;
      isHvdc: boolean;
      isInterconnector: boolean;
      countries: string[];
    })
  | (Base & {
      kind: "substation";
      name: string | null;
      maxVoltageKv: number | null;
      voltagesKv: number[];
      country: string;
    })
  | (Base & {
      kind: "pipeline";
      name: string | null;
      medium: Medium;
      diameterIn: number | null;
      lengthKm: number | null;
      commissioningYear: number | null;
      countries: string[];
    })
  | (Base & {
      kind: "charger";
      name: string | null;
      points: number | null;
      /** the highest charging power the station states with its unit, in kW; most state none */
      maxKw: number | null;
      sockets: ChargerSocket[];
      /** null: not stated */
      fee: boolean | null;
      alwaysOpen: boolean;
      /** set only where not everybody may charge */
      access: ChargerAccess | null;
      country: string;
      /** null: neither a power, a plug nor a source says so */
      fast: boolean | null;
      /** the published page the hand-kept list has the station, or its missing details, from */
      sourceUrl: string | null;
      /** the day somebody last read that page */
      sourceChecked: string | null;
    })
  | (Base & {
      kind: "extraction";
      name: string | null;
      extractionKind: ExtractionKind;
      substance: Substance;
      country: string;
    })
  | (Base & {
      kind: "datacenter";
      name: string | null;
      powerMw: number | null;
      commissioningYear: number | null;
      country: string;
      /** the published page a hand-kept record was taken from */
      sourceUrl: string | null;
    })
  | (Base & {
      kind: "plant";
      name: string | null;
      /** the name on the Croatian page when it differs from `name` (pipeline names.py); null otherwise */
      nameHr: string | null;
      technology: Technology;
      capacityMw: number | null;
      commissioningYear: number | null;
      country: string;
      /**
       * A planned or under-construction part of a plant that already runs at the same place (pipeline
       * conflate.py). The source names both alike, so the name is shown with a note (expansionNote).
       */
      expansion: boolean;
      /** the source knows only the area, not the place (pipeline schema.py, LocationAccuracy) */
      approximate: boolean;
      /** the municipality an approximate plant is shown in the centre of (pipeline gem/towns.py) */
      municipality: string | null;
      /** how far a planned plant has come; null where no source tells */
      plannedPhase: PlannedPhase | null;
      /** a plant added by hand (pipeline added_plants.py): the published page it was taken from */
      sourceUrl: string | null;
      /** the day somebody last read that page */
      sourceChecked: string | null;
    });

/** What to add to the name of a plant record that is an expansion of a running plant, or null. */
export function expansionNote(
  selection: { status: Status; expansion: boolean },
  t: (key: "expansion_planned" | "expansion_construction") => string,
): string | null {
  if (!selection.expansion) return null;
  return t(selection.status === "construction" ? "expansion_construction" : "expansion_planned");
}

type Props = Record<string, unknown>;

const str = (props: Props, key: string): string | null => {
  const value = props[key];
  return typeof value === "string" && value !== "" ? value : null;
};
const num = (props: Props, key: string): number | null => {
  const value = props[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};
const bool = (props: Props, key: string): boolean => props[key] === true;

/** "ccs:2,type2:" (tiles hold no lists; pipeline tiles._charger): two CCS plugs, and Type 2 without a number */
export function sockets(text: string | null): ChargerSocket[] {
  return (text ?? "").split(",").flatMap((part) => {
    const [kind, count = ""] = part.split(":");
    return isOneOf(SOCKET_KINDS, kind)
      ? [{ kind, count: /^[1-9]\d*$/.test(count) ? Number(count) : null }]
      : [];
  });
}
const voltages = (props: Props): number[] =>
  (str(props, "voltages") ?? "")
    .split(";")
    .map(Number)
    .filter((v) => Number.isFinite(v) && v > 0);

/** The tile carries sectors as one JSON string ({"public_lighting":{"e":6500,"t":6500}}, tiles.py). */
function parseSectors(raw: string | null): Partial<Record<Sector, SectorEnergy>> {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  const result: Partial<Record<Sector, SectorEnergy>> = {};
  if (typeof parsed !== "object" || parsed === null) return result;
  for (const [key, value] of Object.entries(parsed)) {
    if (!isOneOf(SECTORS, key) || typeof value !== "object" || value === null) continue;
    const { e, t } = value as { e?: unknown; t?: unknown };
    if (typeof e === "number" && typeof t === "number") result[key] = { electricityMwh: e, totalMwh: t };
  }
  return result;
}

/** The page a hand-kept record names; anything but https is no link. */
function httpsUrl(props: Props): string | null {
  const url = str(props, "sourceUrl");
  return url?.startsWith("https://") ? url : null;
}

/** A plain day, "2026-12-27"; anything else is left out. */
function day(props: Props, key: string): string | null {
  const value = str(props, key);
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function gas(props: Props): GasSelection | null {
  const id = str(props, "id");
  const country = props.country;
  const days = parseJson(str(props, "days"));
  const series = parseJson(str(props, "kwhPerDay"));
  const points = parseJson(str(props, "points"));
  if (!id || !isOneOf(SCOPE_COUNTRIES, country) || !isStringList(days) || !Array.isArray(series)) return null;
  const kwhPerDay = series.map((value: unknown) => (typeof value === "number" ? value : null));
  if (kwhPerDay.length !== days.length) return null;
  const named = Array.isArray(points)
    ? points.flatMap((point: unknown) => {
        if (typeof point !== "object" || point === null) return [];
        const { label, operator } = point as { label?: unknown; operator?: unknown };
        return typeof label === "string" && typeof operator === "string" ? [{ label, operator }] : [];
      })
    : [];
  return {
    kind: "gas",
    id,
    country,
    days,
    kwhPerDay,
    points: named,
    generatedAt: str(props, "generatedAt") ?? "",
    sources: ["entsog"],
  };
}

function city(props: Props): CitySelection | null {
  const id = str(props, "id");
  const name = str(props, "name");
  const inventoryYear = num(props, "inventoryYear");
  const electricityMwh = num(props, "electricityMwh");
  const totalMwh = num(props, "totalMwh");
  if (!id || !name || inventoryYear === null || electricityMwh === null || totalMwh === null) return null;
  return {
    kind: "city",
    id,
    name,
    country: str(props, "country") ?? "",
    population: num(props, "population"),
    inventoryYear,
    baseline: bool(props, "baseline"),
    electricityMwh,
    totalMwh,
    baselineYear: num(props, "baselineYear"),
    baselineElectricityMwh: num(props, "baselineElectricityMwh"),
    sectors: parseSectors(str(props, "sectors")),
    sources: ["com"],
  };
}

/** Build a selection from tile properties. `sourceLayer` is needed for features not from a styled layer. */
export function fromProperties(sourceLayer: string, props: Props): Selection | null {
  if (sourceLayer === "cities") return city(props);
  if (sourceLayer === "gas") return gas(props);
  const id = str(props, "id");
  const status = props.status;
  if (!id || !isOneOf(STATUSES, status)) return null;
  const operator = str(props, "operator");
  const listed = (str(props, "sources") ?? "")
    .split(",")
    .filter((s): s is DataSource => isOneOf(DATA_SOURCES, s));
  const gemUrl = str(props, "gemUrl");
  const common = {
    id,
    status,
    operator,
    sources: listed.length > 0 ? listed : (["openstreetmap"] satisfies DataSource[]),
    gemUrl: gemUrl?.startsWith("https://") ? gemUrl : null,
  };
  if (sourceLayer === "lines" || sourceLayer === "distribution_lines") {
    return {
      ...common,
      kind: props.kind === "cable" ? "cable" : "line",
      voltagesKv: voltages(props),
      maxVoltageKv: num(props, "maxVoltageKv"),
      circuits: num(props, "circuits"),
      isHvdc: bool(props, "isHvdc"),
      isInterconnector: bool(props, "isInterconnector"),
      countries: (str(props, "countries") ?? "").split(",").filter(Boolean),
    };
  }
  if (sourceLayer === "substations" || sourceLayer === "distribution_substations") {
    return {
      ...common,
      kind: "substation",
      name: str(props, "name"),
      maxVoltageKv: num(props, "maxVoltageKv"),
      voltagesKv: voltages(props),
      country: str(props, "country") ?? "",
    };
  }
  if (sourceLayer === "pipelines") {
    const medium = props.medium;
    return {
      ...common,
      kind: "pipeline",
      name: str(props, "name"),
      medium: isOneOf(MEDIA, medium) ? medium : "unknown",
      diameterIn: num(props, "diameterIn"),
      lengthKm: num(props, "lengthKm"),
      commissioningYear: num(props, "commissioningYear"),
      countries: (str(props, "countries") ?? "").split(",").filter(Boolean),
    };
  }
  if (sourceLayer === "chargers") {
    return {
      ...common,
      kind: "charger",
      name: str(props, "name"),
      points: num(props, "points"),
      maxKw: num(props, "maxKw"),
      sockets: sockets(str(props, "sockets")),
      fee: typeof props.fee === "boolean" ? props.fee : null,
      alwaysOpen: props.alwaysOpen === true,
      access: isOneOf(CHARGER_ACCESS, props.access) ? props.access : null,
      country: str(props, "country") ?? "",
      fast: typeof props.fast === "boolean" ? props.fast : null,
      sourceUrl: httpsUrl(props),
      sourceChecked: day(props, "sourceChecked"),
    };
  }
  if (sourceLayer === "extraction") {
    const kind = props.kind;
    const substance = props.substance;
    return {
      ...common,
      kind: "extraction",
      name: str(props, "name"),
      extractionKind: isOneOf(EXTRACTION_KINDS, kind) ? kind : "well",
      substance: isOneOf(SUBSTANCES, substance) ? substance : "unknown",
      country: str(props, "country") ?? "",
    };
  }
  if (sourceLayer === "datacenters") {
    return {
      ...common,
      kind: "datacenter",
      name: str(props, "name"),
      powerMw: num(props, "powerMw"),
      commissioningYear: num(props, "commissioningYear"),
      country: str(props, "country") ?? "",
      sourceUrl: httpsUrl(props),
    };
  }
  if (sourceLayer === "plants") {
    const technology = props.technology;
    const phase = str(props, "plannedPhase");
    return {
      ...common,
      kind: "plant",
      name: str(props, "name"),
      nameHr: str(props, "nameHr"),
      technology: isOneOf(TECHNOLOGIES, technology) ? technology : "other",
      capacityMw: num(props, "capacityMw"),
      commissioningYear: num(props, "commissioningYear"),
      country: str(props, "country") ?? "",
      expansion: str(props, "expansionOf") !== null,
      approximate: str(props, "locationAccuracy") === "approximate",
      municipality: str(props, "municipality"),
      plannedPhase: phase && isOneOf(PLANNED_PHASES, phase) ? phase : null,
      sourceUrl: httpsUrl(props),
      sourceChecked: day(props, "sourceChecked"),
    };
  }
  return null;
}

/** From a rendered feature (click): the styled layer tells which data layer it belongs to. */
export function toSelection(feature: MapGeoJSONFeature): Selection | null {
  const layer = INTERACTIVE_LAYERS[feature.layer.id] ?? feature.sourceLayer ?? "";
  return fromProperties(layer, feature.properties);
}
