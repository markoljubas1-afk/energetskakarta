/**
 * The complete records behind the asset pages (Faza 17-11): the search index has a name, a place and one
 * figure; the NDJSON downloads (pipeline build.py, one GeoJSON feature per line) also have the status,
 * operator, commissioning year, every voltage, the sources with their licences and links to Wikidata and
 * Wikipedia. The assets that get a page are kept, and every plant of the search index, whose status tells
 * the static pages what runs and what is only planned (Faza V-2).
 */
import { isOneOf, PLANNED_PHASES, STATUSES, type PlannedPhase, type Status } from "../domain";

export interface AssetSource {
  source: string;
  /** the record's id at the source ("way/123", "L100000604070:operating"), when the download has it */
  sourceId?: string;
  license: string;
  url: string | null;
}

export interface AssetRecord {
  status: Status | null;
  operator: string | null;
  commissioningYear: number | null;
  voltagesKv: number[];
  wikidata: string | null;
  wikipedia: string | null;
  sources: AssetSource[];
  /** a planned or under-construction part of a plant that already runs: that plant's id (pipeline conflate.py) */
  expansionOf: string | null;
  /** the source knows only the area of the plant, not its place (pipeline schema.py, LocationAccuracy) */
  approximate: boolean;
  /** the municipality an approximate plant is shown in the centre of (pipeline gem/towns.py) */
  municipality: string | null;
  /** how far a planned plant has come; null where no source tells */
  plannedPhase: PlannedPhase | null;
}

/** More broken lines than this share means the file is not what the pipeline writes: the build stops. */
export const MAX_BROKEN_SHARE = 0.01;

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

function sourcesOf(value: unknown): AssetSource[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null) return [];
    const entry = item as Record<string, unknown>;
    const source = text(entry.source);
    const license = text(entry.license);
    const sourceId = text(entry.sourceId);
    if (!source || !license) return [];
    return [{ source, ...(sourceId ? { sourceId } : {}), license, url: text(entry.url) }];
  });
}

/** The records of `wanted` ids from one NDJSON layer; lines for other ids are skipped without parsing. */
export function parseRecords(ndjson: string, wanted: ReadonlySet<string>): Map<string, AssetRecord> {
  const records = new Map<string, AssetRecord>();
  let lines = 0;
  let broken = 0;
  for (const line of ndjson.split("\n")) {
    if (line.trim() === "") continue;
    lines += 1;
    let feature: unknown;
    try {
      feature = JSON.parse(line);
    } catch {
      broken += 1;
      continue;
    }
    const props =
      typeof feature === "object" && feature !== null
        ? (feature as { properties?: unknown }).properties
        : undefined;
    if (typeof props !== "object" || props === null) {
      broken += 1;
      continue;
    }
    const record = props as Record<string, unknown>;
    const id = text(record.id);
    if (!id || !wanted.has(id)) continue;
    const status = text(record.status);
    const year = record.commissioningYear;
    const phase = text(record.plannedPhase);
    const voltages = Array.isArray(record.voltagesKv)
      ? record.voltagesKv.filter((v): v is number => typeof v === "number" && Number.isFinite(v))
      : [];
    records.set(id, {
      status: status && isOneOf(STATUSES, status) ? status : null,
      operator: text(record.operator),
      commissioningYear: typeof year === "number" && Number.isInteger(year) ? year : null,
      voltagesKv: voltages,
      wikidata: text(record.wikidata),
      wikipedia: text(record.wikipedia),
      sources: sourcesOf(record.provenance),
      expansionOf: text(record.expansionOf),
      // absent from builds made before the field existed
      approximate: record.locationAccuracy === "approximate",
      municipality: text(record.municipality),
      plannedPhase: phase && isOneOf(PLANNED_PHASES, phase) ? phase : null,
    });
  }
  if (lines > 0 && broken > MAX_BROKEN_SHARE * lines) {
    throw new Error(`prerender: ${broken} of ${lines} NDJSON lines are not features; the download is broken`);
  }
  return records;
}

/**
 * Every plant of the search index must have its status in the downloads: the static pages tell what runs
 * from what is only planned by it (Faza V-2), and a plant without one would be silently left out of both.
 * The pipeline writes both files from the same records, so a gap means a broken build: stop it.
 */
export function checkPlantStatuses(
  plantIds: Iterable<string>,
  records: ReadonlyMap<string, AssetRecord>,
): void {
  const missing = [...plantIds].filter((id) => !records.get(id)?.status);
  if (missing.length > 0) {
    throw new Error(
      `prerender: ${String(missing.length)} plants of the search index have no status in the plants download ` +
        `(first: ${missing.slice(0, 5).join(", ")})`,
    );
  }
}

/** The status of a plant, or null when the release has no records (tests that bring the index alone). */
export function statusOf(records: ReadonlyMap<string, AssetRecord> | undefined, id: string): Status | null {
  return records?.get(id)?.status ?? null;
}

/** "hr:HE Zakučac" → its address on Wikipedia. */
export function wikipediaUrl(title: string): string | null {
  const match = /^([a-z][a-z-]{1,11}):(.+)$/.exec(title);
  if (!match?.[1] || !match[2]) return null;
  return `https://${match[1]}.wikipedia.org/wiki/${encodeURIComponent(match[2].trim().replaceAll(" ", "_"))}`;
}

export const wikidataUrl = (id: string): string => `https://www.wikidata.org/wiki/${id}`;
