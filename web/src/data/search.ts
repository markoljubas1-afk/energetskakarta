/** Client-side name search over `search.json` (pipeline/src/energymap/products.py). */
import { z } from "zod";

import {
  EXTRACTION_KINDS,
  isOneOf,
  SCOPE_COUNTRIES,
  SUBSTANCES,
  TECHNOLOGIES,
  type CountryCode,
  type ExtractionKind,
  type Substance,
  type Technology,
} from "../domain";
import { fetchJson } from "./current";

const BASE_ROW = [
  z.string(),
  z.string(),
  z.enum(["plants", "substations", "datacenters", "cities", "extraction"]),
  z.string(),
  z.number(),
  z.number(),
  z.string(),
] as const;
const BASE_FIELDS = [
  z.literal("id"),
  z.literal("name"),
  z.literal("layer"),
  z.literal("country"),
  z.literal("lon"),
  z.literal("lat"),
  z.literal("detail"),
] as const;

/**
 * Version 2 adds an eighth column, `nameHr`: a plant's name on the Croatian pages when it differs from its own
 * (pipeline names.py), null otherwise. Both versions are read, so the page keeps working whichever build is
 * live; the column is not used yet.
 */
export const SearchIndexSchema = z.union([
  z.object({
    version: z.literal(1),
    fields: z.tuple([...BASE_FIELDS]),
    rows: z.array(z.tuple([...BASE_ROW])),
  }),
  z.object({
    version: z.literal(2),
    fields: z.tuple([...BASE_FIELDS, z.literal("nameHr")]),
    rows: z.array(z.tuple([...BASE_ROW, z.string().nullable()])),
  }),
]);
export type SearchIndex = z.infer<typeof SearchIndexSchema>;

export type SearchHit =
  | {
      kind: "plant";
      id: string;
      name: string;
      country: CountryCode | null;
      lon: number;
      lat: number;
      technology: Technology;
      capacityMw: number | null;
      /**
       * Set when the record is a new part of a plant that already runs (pipeline conflate.py): the source
       * names both alike, so the result says which one this is. Null for an ordinary plant.
       */
      expansion: "planned" | "construction" | null;
      /**
       * A plant that does not run yet: under construction or planned, whether an expansion or a project of its
       * own (the fourth field, Faza V-3). Null for a plant that runs, and in an index that does not say.
       */
      project: "planned" | "construction" | null;
    }
  | {
      kind: "substation";
      id: string;
      name: string;
      country: CountryCode | null;
      lon: number;
      lat: number;
      maxVoltageKv: number | null;
    }
  | {
      kind: "datacenter";
      id: string;
      name: string;
      country: CountryCode | null;
      lon: number;
      lat: number;
      powerMw: number | null;
    }
  | {
      kind: "city";
      id: string;
      name: string;
      country: CountryCode | null;
      lon: number;
      lat: number;
      inventoryYear: number;
      electricityMwh: number;
    }
  | {
      kind: "extraction";
      id: string;
      name: string;
      country: CountryCode | null;
      lon: number;
      lat: number;
      extractionKind: ExtractionKind;
      substance: Substance;
    };

/** Lower-case and strip diacritics so "zerjav" finds "Žerjavinec". Đ/đ has no decomposition. */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase().trim();
}

export function toHit(row: SearchIndex["rows"][number]): SearchHit {
  const [id, name, layer, rawCountry, lon, lat, detail] = row;
  const country = isOneOf(SCOPE_COUNTRIES, rawCountry) ? rawCountry : null;
  if (layer === "plants") {
    const [tech = "", capacity = "", status = "", own = ""] = detail.split("|");
    const expansion = isProject(status) ? status : null;
    return {
      kind: "plant",
      id,
      name,
      country,
      lon,
      lat,
      technology: isOneOf(TECHNOLOGIES, tech) ? tech : "other",
      capacityMw: capacity === "" ? null : Number(capacity),
      expansion,
      project: isProject(own) ? own : expansion,
    };
  }
  if (layer === "cities") {
    const [year = "", electricity = ""] = detail.split("|");
    return {
      kind: "city",
      id,
      name,
      country,
      lon,
      lat,
      inventoryYear: Number(year),
      electricityMwh: Number(electricity),
    };
  }
  if (layer === "extraction") {
    const [kind = "", substance = ""] = detail.split("|");
    return {
      kind: "extraction",
      id,
      name,
      country,
      lon,
      lat,
      extractionKind: isOneOf(EXTRACTION_KINDS, kind) ? kind : "well",
      substance: isOneOf(SUBSTANCES, substance) ? substance : "unknown",
    };
  }
  if (layer === "datacenters") {
    return {
      kind: "datacenter",
      id,
      name,
      country,
      lon,
      lat,
      powerMw: detail === "" ? null : Number(detail),
    };
  }
  return {
    kind: "substation",
    id,
    name,
    country,
    lon,
    lat,
    maxVoltageKv: detail === "" ? null : Number(detail),
  };
}

const isProject = (status: string): status is "planned" | "construction" =>
  status === "planned" || status === "construction";

export interface PreparedIndex {
  rows: SearchIndex["rows"];
  keys: string[];
  /** where each name's words start in its key, computed once rather than on every keystroke */
  wordStarts: number[][];
}

/** A word starts at the key's start and after anything that is not a letter or digit ("el-to zagreb"). */
function wordStartsOf(key: string): number[] {
  const starts: number[] = [];
  for (let i = 0; i < key.length; i++) {
    if (/[\p{L}\p{N}]/u.test(key.charAt(i)) && (i === 0 || !/[\p{L}\p{N}]/u.test(key.charAt(i - 1))))
      starts.push(i);
  }
  return starts;
}

export function prepareIndex(index: SearchIndex): PreparedIndex {
  const keys = index.rows.map((row) => normalize(row[1]));
  return { rows: index.rows, keys, wordStarts: keys.map(wordStartsOf) };
}

/** Where an object of the index is; null for anything the index does not hold. */
export function placeOf(index: PreparedIndex, id: string): { lon: number; lat: number } | null {
  const row = index.rows.find(([rowId]) => rowId === id);
  return row ? { lon: row[4], lat: row[5] } : null;
}

// One download per index address, shared by the search box and the map's look-up of a linked object
// (Faza 56, 4.4a); a failed download is forgotten so the next use tries again.
const indexes = new Map<string, Promise<PreparedIndex>>();

/** The prepared search index at `url`, downloaded once. */
export function loadSearchIndex(url: string): Promise<PreparedIndex> {
  let loading = indexes.get(url);
  if (!loading) {
    loading = fetchJson(url, SearchIndexSchema).then(prepareIndex);
    loading.catch(() => indexes.delete(url));
    indexes.set(url, loading);
  }
  return loading;
}

/** How large a result is, to put the larger of two alike first: a plant's capacity, a data centre's power. */
function sizeOf(hit: SearchHit): number {
  if (hit.kind === "plant") return hit.capacityMw ?? 0;
  if (hit.kind === "datacenter") return hit.powerMw ?? 0;
  return 0;
}

/**
 * The exact name first; then names with a word that starts with the query ("Jedrska elektrarna Krško" for
 * "krško"); then names that only contain it. Within each, what runs comes before what is built or planned
 * (Faza V-3: the planned "Krško nuclear power plant" used to come before the plant itself), then the larger
 * first, then index order.
 */
export function search(index: PreparedIndex, query: string, limit = 8): SearchHit[] {
  const needle = normalize(query);
  if (needle.length < 2) return [];
  const found: { hit: SearchHit; tier: number; order: number }[] = [];
  index.keys.forEach((key, i) => {
    const row = index.rows[i];
    if (!row) return;
    let tier: number;
    if (key === needle) tier = 0;
    else if ((index.wordStarts[i] ?? []).some((at) => key.startsWith(needle, at))) tier = 1;
    else if (key.includes(needle)) tier = 2;
    else return;
    found.push({ hit: toHit(row), tier, order: i });
  });
  const project = (hit: SearchHit): number => (hit.kind === "plant" && hit.project ? 1 : 0);
  return found
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        project(a.hit) - project(b.hit) ||
        sizeOf(b.hit) - sizeOf(a.hit) ||
        a.order - b.order,
    )
    .slice(0, limit)
    .map((entry) => entry.hit);
}
