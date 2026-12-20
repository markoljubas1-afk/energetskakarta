import { afterEach, describe, expect, it, vi } from "vitest";

import { AIR_PATTERNS_RAW, AIR_RECENT_RAW as RECENT } from "./airPatterns.fixture";
import { airPatternsKey, episodeDay, hasStats, loadAirPatterns, parsePatterns } from "./airPatterns";

const copy = (): Record<string, unknown> =>
  JSON.parse(JSON.stringify(AIR_PATTERNS_RAW)) as Record<string, unknown>;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("air patterns", () => {
  it("reads a real file: Zagreb's coldest, most stagnant winter days and its warmest, best mixed", () => {
    const patterns = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
    const [cold] = patterns.regimes;
    const coldLow = cold[0];
    const warmHigh = patterns.regimes[2][2];
    expect(coldLow).toEqual({ days: 81, median: 53.9, p90: 100.3 });
    expect(hasStats(warmHigh) && warmHigh.median).toBe(13);
    expect(patterns.basis).toMatchObject({
      samplingPoint: "HR/HR_DOC_TYPE_D_SPO_676",
      validatedThrough: "2025-12-31",
    });
    expect(patterns.months).toHaveLength(12);
    expect(patterns.episode?.peakFirstDay).toBe("2016-01-03");
  });

  it("says how the PM2.5 was measured: a file from before Z4a carries no kind and was daily", () => {
    expect(parsePatterns(AIR_PATTERNS_RAW, "zagreb").basis.kind).toBe("day");
    const hourly = copy() as { basis: Record<string, unknown> };
    hourly.basis.kind = "hourMean";
    expect(parsePatterns(hourly, "zagreb").basis.kind).toBe("hourMean");
    hourly.basis.kind = "week";
    expect(() => parsePatterns(hourly, "zagreb")).toThrow();
  });

  it("keeps a group of too few days as a count, without numbers", () => {
    const raw = copy() as { wind: unknown[] };
    raw.wind[2] = { days: 12 };
    const patterns = parsePatterns(raw, "zagreb");
    const windy = patterns.wind[2];
    expect(hasStats(windy)).toBe(false);
    expect(windy).toEqual({ days: 12 });
  });

  it("refuses a file that is not the asked city's, or not the agreed shape", () => {
    expect(() => parsePatterns(AIR_PATTERNS_RAW, "slavonski-brod")).toThrow(/asked for slavonski-brod/);
    const twoRows = copy() as { regimes: unknown[] };
    twoRows.regimes.pop();
    expect(() => parsePatterns(twoRows, "zagreb")).toThrow();
    const shortEpisode = copy() as { episode: { windMean: unknown[] } };
    shortEpisode.episode.windMean.pop();
    expect(() => parsePatterns(shortEpisode, "zagreb")).toThrow(/episode columns differ/);
  });

  it("reads the last twelve months when the file has them, and a file without them still", () => {
    const withRecent = copy();
    withRecent.recent = RECENT;
    const { recent } = parsePatterns(withRecent, "zagreb");
    expect(recent?.pollutant).toBe("pm10");
    expect(episodeDay(RECENT, 2).toISOString().slice(0, 10)).toBe("2025-12-21");
    expect(parsePatterns(AIR_PATTERNS_RAW, "zagreb").recent).toBeUndefined();
    const short = copy();
    short.recent = { ...RECENT, windMean: [1] };
    expect(() => parsePatterns(short, "zagreb")).toThrow(/last twelve months differ/);
  });

  it("counts the episode's days from its first day", () => {
    const { episode } = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
    if (!episode) throw new Error("the fixture has an episode");
    expect(episodeDay(episode, 7).toISOString().slice(0, 10)).toBe(episode.peakFirstDay);
  });

  it("loads a city's file, and says when there is none", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(AIR_PATTERNS_RAW)));
    vi.stubGlobal("fetch", fetchMock);
    const loaded = await loadAirPatterns(
      new URL("https://data.test/"),
      "zagreb",
      new AbortController().signal,
    );
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`https://data.test/${airPatternsKey("zagreb")}`);
    expect(loaded.kind).toBe("ready");

    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 404 }))),
    );
    await expect(
      loadAirPatterns(new URL("https://data.test/"), "zagreb", new AbortController().signal),
    ).resolves.toEqual({ kind: "none" });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 503 }))),
    );
    await expect(
      loadAirPatterns(new URL("https://data.test/"), "zagreb", new AbortController().signal),
    ).rejects.toThrow("HTTP 503");
  });
});
