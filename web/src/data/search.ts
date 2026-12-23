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
 * (pipeline names.py), null otherwise. Version 1 is still read, as an index without Croatian names.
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
      /** the name on the Croatian pages when it differs from `name` (pipeline names.py); null otherwise */
      nameHr: string | null;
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

/**
 * Serbian Cyrillic as the plain letters `normalize` compares: the data's names are in Latin letters
 * (pipeline names.py), and a reader may still type "Ђердап".
 */
const FROM_CYRILLIC: ReadonlyMap<string, string> = new Map(
  Object.entries({
    ...{ а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "d", е: "e", ж: "z", з: "z", и: "i" },
    ...{ ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r" },
    ...{ с: "s", т: "t", ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s" },
  }),
);

/**
 * Lower-case and strip diacritics so "zerjav" finds "Žerjavinec", and read Serbian Cyrillic as Latin.
 * Đ/đ has no decomposition.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[\u0400-\u04ff]/g, (letter) => FROM_CYRILLIC.get(letter) ?? letter)
    .trim();
}

export function toHit(row: SearchIndex["rows"][number]): SearchHit {
  const [id, name, layer, rawCountry, lon, lat, detail, nameHr = null] = row;
  const country = isOneOf(SCOPE_COUNTRIES, rawCountry) ? rawCountry : null;
  if (layer === "plants") {
    const [tech = "", capacity = "", status = "", own = ""] = detail.split("|");
    const expansion = isProject(status) ? status : null;
    return {
      kind: "plant",
      id,
      name,
      nameHr,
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

/** One name of a row as the search compares it. */
interface Key {
  key: string;
  /** where the name's words start in its key, computed once rather than on every keystroke */
  wordStarts: number[];
}

export interface PreparedIndex {
  rows: SearchIndex["rows"];
  /** each row's names: its own and, for a plant GEM names in English, the Croatian one, so either finds it */
  keys: Key[][];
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

function keyOf(name: string): Key {
  const key = normalize(name);
  return { key, wordStarts: wordStartsOf(key) };
}

export function prepareIndex(index: SearchIndex): PreparedIndex {
  const keys = index.rows.map((row) => {
    const nameHr = row[7] ?? null;
    return nameHr === null ? [keyOf(row[1])] : [keyOf(row[1]), keyOf(nameHr)];
  });
  return { rows: index.rows, keys };
}

/** How well one name matches: 0 exact, 1 a word starts so, 2 it only contains the query; null no match. */
function tierOf({ key, wordStarts }: Key, needle: string): number | null {
  if (key === needle) return 0;
  if (wordStarts.some((at) => key.startsWith(needle, at))) return 1;
  if (key.includes(needle)) return 2;
  return null;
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
 * first, then index order. A plant with a Croatian name is found by either name, as well as the better of
 * the two matches.
 */
export function search(index: PreparedIndex, query: string, limit = 8): SearchHit[] {
  const needle = normalize(query);
  if (needle.length < 2) return [];
  const found: { hit: SearchHit; tier: number; order: number }[] = [];
  index.keys.forEach((names, i) => {
    const row = index.rows[i];
    if (!row) return;
    const tiers = names.map((name) => tierOf(name, needle)).filter((tier): tier is number => tier !== null);
    if (tiers.length === 0) return;
    found.push({ hit: toHit(row), tier: Math.min(...tiers), order: i });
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
