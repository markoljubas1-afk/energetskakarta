/**
 * What was publicly promised for new power plants, and what is there (pipeline promises.py): a hand-kept list
 * where every date and state names the page it was read on. Beside it, the years the map's sources give planned
 * plants, kept from build to build (planned_years.py), so a year that moves leaves a trace.
 *
 * What a promise means is decided here once, for the page, its CSV and the tests. The rules are the plan's: only
 * a date an investor or an authority named can have "passed"; a date only the media gave is said to be that.
 */
import { z } from "zod";

import { SCOPE_COUNTRIES } from "../domain";
import { DataError } from "./current";

/** shown as links, so only https is accepted */
const Link = z.url({ protocol: /^https$/ });
const Day = z.iso.date();

const PromiseSchema = z.object({
  /** "2026", "2028-08", "2026-Q2", "2026-H2" or "2027-summer" */
  due: z.string().regex(/^20\d\d(-(0[1-9]|1[0-2]|Q[1-4]|H[12]|summer))?$/),
  /** the day the page is dated; absent where it names an earlier plan without a date */
  said: Day.optional(),
  by: z.enum(["investor", "authority", "media"]),
  source: Link,
  /** the last day on which the promise is still kept */
  until: Day,
});

const ProjectSchema = z.object({
  /** the plant's id on the map */
  id: z.string().min(1),
  /** oldest first */
  promises: z.array(PromiseSchema),
  now: z.object({
    state: z.enum(["operating", "trial", "building", "preparing", "unknown"]),
    seen: Day.optional(),
    source: Link.optional(),
  }),
  noteHr: z.string().min(1).optional(),
  noteEn: z.string().min(1).optional(),
  noteSources: z.array(Link),
  checked: Day,
});

export const PromisesSchema = z.object({
  version: z.literal(1),
  license: z.string(),
  /** the day of the oldest check in the list: nothing in it was checked earlier */
  checked: Day,
  projects: z.array(ProjectSchema),
});

export const PlannedYearsSchema = z.object({
  version: z.literal(1),
  /** the day of the first build that kept the record; null before it */
  since: Day.nullable(),
  plants: z.record(
    z.string(),
    z.object({
      name: z.string().nullable(),
      country: z.enum(SCOPE_COUNTRIES),
      years: z.array(z.object({ year: z.number().int().nullable(), seen: Day })),
      /** the day the plant was no longer on the map */
      gone: Day.nullish(),
    }),
  ),
});

export type Promises = z.infer<typeof PromisesSchema>;
export type PlannedYears = z.infer<typeof PlannedYearsSchema>;
export type PromisedProject = Promises["projects"][number];
export type PlantPromise = PromisedProject["promises"][number];
export type ProjectState = PromisedProject["now"]["state"];

/**
 * running: the plant works, a trial run included. ahead: the latest date is still to come. passed: it has gone
 * by and no page says the plant works. passed_media: the same for a date that only the media gave. undated: no
 * public date was found.
 */
export const OUTCOMES = ["running", "ahead", "passed", "passed_media", "undated"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** `today` is a day ("2027-01-01"); the last day of a promise still keeps it. */
export function outcomeOf(project: PromisedProject, today: string): Outcome {
  if (project.now.state === "operating" || project.now.state === "trial") return "running";
  const latest = project.promises.at(-1);
  if (!latest) return "undated";
  if (latest.until >= today) return "ahead";
  return latest.by === "media" ? "passed_media" : "passed";
}

/** Whether a later date replaced the first one that was found. */
export function isMoved(project: PromisedProject): boolean {
  const [first] = project.promises;
  const latest = project.promises.at(-1);
  return first !== undefined && latest !== undefined && latest.until > first.until;
}

/** After this many days a check is old enough to say so beside the project. */
export const CHECK_DAYS = 90;

export const isStale = (project: PromisedProject, today: string): boolean =>
  Date.parse(today) - Date.parse(project.checked) > CHECK_DAYS * 86_400_000;

export async function loadPromises(url: string, signal: AbortSignal): Promise<Promises> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new DataError(`promised dates returned HTTP ${String(response.status)}`);
  return PromisesSchema.parse(await response.json());
}
