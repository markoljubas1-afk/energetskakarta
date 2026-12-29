import { afterEach, describe, expect, it, vi } from "vitest";

import { SAMPLE_PLANNED_YEARS, SAMPLE_PROMISES } from "./promises.fixture";
import {
  isMoved,
  isStale,
  loadPromises,
  outcomeOf,
  PlannedYearsSchema,
  PromisesSchema,
  type PromisedProject,
} from "./promises";

const { projects } = PromisesSchema.parse(SAMPLE_PROMISES);
const project = (id: string): PromisedProject => {
  const found = projects.find((each) => each.id === id);
  if (!found) throw new Error(`no project ${id}`);
  return found;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the public dates of new plants", () => {
  it("are read as the pipeline writes them, and links other than https are refused", () => {
    expect(projects).toHaveLength(5);
    expect(PlannedYearsSchema.parse(SAMPLE_PLANNED_YEARS).since).toBe("2026-12-28");
    const [first] = SAMPLE_PROMISES.projects;
    const bad = { ...first, noteSources: ["javascript:alert(1)"] };
    expect(() => PromisesSchema.parse({ ...SAMPLE_PROMISES, projects: [bad] })).toThrow();
  });

  it("keep a year's promise until the last day of the year", () => {
    const ahead = project("gem:L1:planned");
    expect(outcomeOf(ahead, "2026-12-31")).toBe("ahead");
    expect(outcomeOf(ahead, "2027-01-01")).toBe("passed");
  });

  it("tell what runs, what only the media dated and what has no date", () => {
    const at = (id: string): string => outcomeOf(project(id), "2026-12-28");
    expect(at("gem:L2:construction")).toBe("passed");
    expect(at("gem:L3:planned")).toBe("passed_media");
    expect(at("gem:L4:operating")).toBe("running");
    expect(at("gem:L5:planned")).toBe("undated");
  });

  it("say which date moved and which check is older than 90 days", () => {
    expect(projects.filter(isMoved).map(({ id }) => id)).toEqual(["gem:L2:construction"]);
    expect(isStale(project("gem:L1:planned"), "2027-03-28")).toBe(false);
    expect(isStale(project("gem:L1:planned"), "2027-03-29")).toBe(true);
  });

  it("report a failed download", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 404 })));
    await expect(loadPromises("x", new AbortController().signal)).rejects.toThrow("404");
  });
});
