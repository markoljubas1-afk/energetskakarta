import { afterEach, describe, expect, it, vi } from "vitest";

import { AIR_NOW_LOADED, AIR_NOW_RAW } from "./air.fixture";
import {
  withWinters,
  AIR_NOW_KEY,
  airOverlay,
  cityNow,
  EAQI_BANDS,
  eaqiBand,
  hourStart,
  loadAirNow,
  parseAirNow,
  pointName,
  STALE_AFTER_HOURS,
} from "./air";
import { EAQI_ORDER } from "../map/layers";
import { DataError } from "./current";

const air = parseAirNow(AIR_NOW_RAW);
const [zagreb, brod] = air.cities;
const HOUR = 3_600_000;

describe("European Air Quality Index", () => {
  it("puts each value in its band at the edges EEA writes", () => {
    expect(eaqiBand("pm25", 5)).toBe("good");
    expect(eaqiBand("pm25", 6)).toBe("fair");
    expect(eaqiBand("pm25", 140)).toBe("veryPoor");
    expect(eaqiBand("pm25", 141)).toBe("extremelyPoor");
    expect(eaqiBand("pm10", 45)).toBe("fair");
    expect(eaqiBand("pm10", 46)).toBe("moderate");
    expect(eaqiBand("no2", 10)).toBe("good");
    expect(eaqiBand("no2", 25)).toBe("fair");
    expect(eaqiBand("no2", 60)).toBe("moderate");
    expect(eaqiBand("no2", 100)).toBe("poor");
    expect(eaqiBand("no2", 1000)).toBe("extremelyPoor");
  });

  it("rounds to whole µg/m³ before comparing, as the bands are written", () => {
    expect(eaqiBand("pm25", 5.4)).toBe("good");
    expect(eaqiBand("pm25", 5.5)).toBe("fair");
    // EEA reports values below the detection limit as they are measured, sometimes just under zero
    expect(eaqiBand("no2", -0.4)).toBe("good");
  });

  it("has six bands, best first, in the order the map colours them", () => {
    expect(EAQI_BANDS).toEqual(["good", "fair", "moderate", "poor", "veryPoor", "extremelyPoor"]);
    // map/layers.ts spells them out so that a build without the feature need not carry this module
    expect(EAQI_ORDER).toEqual(EAQI_BANDS);
  });
});

describe("air quality now", () => {
  it("reads the published file", () => {
    expect(air.cities.map((city) => city.id)).toEqual(["zagreb", "slavonski-brod"]);
    expect(hourStart(air, 3).toISOString()).toBe("2026-12-17T19:00:00.000Z");
  });

  it("reads where each series comes from; a file from before the second source is EEA's throughout", () => {
    expect(air.cities.flatMap((city) => city.series.map((series) => series.source))).toEqual([
      "eea",
      "eea",
      "eea",
      "eea",
    ]);
    const raw = structuredClone(AIR_NOW_RAW) as { cities: { series: Record<string, unknown>[] }[] };
    const first = raw.cities[0]?.series[0];
    if (!first) throw new Error("fixture");
    Object.assign(first, { samplingPoint: "iszz:ZAGREB-3", source: "iszz", station: "ZAGREB-3" });
    const mixed = parseAirNow(raw);
    const [series] = mixed.cities[0]?.series ?? [];
    expect([series?.source, series?.station]).toEqual(["iszz", "ZAGREB-3"]);
    // a station's own name where the source gives one, EEA's sampling point number otherwise
    expect(series && pointName(series)).toBe("ZAGREB-3");
    expect(pointName({ samplingPoint: "HR/HR_DOC_TYPE_D_SPO_402" })).toBe("SPO 402");
    const zagrebNow = mixed.cities[0] && cityNow(mixed, mixed.cities[0], AIR_NOW_LOADED);
    expect(zagrebNow?.readings[0]).toMatchObject({ source: "iszz", station: "ZAGREB-3" });
    // Sarajevo's monitor comes through OpenAQ: a source the map knows too
    Object.assign(first, { source: "openaq", station: "Sarajevo (AirNow)" });
    expect(parseAirNow(raw).cities[0]?.series[0]?.source).toBe("openaq");
    // a town with hours only says so; a file from before that field has winters for every city
    expect(parseAirNow(raw).cities.every((city) => city.winters)).toBe(true);
    Object.assign(raw.cities[0] ?? {}, { winters: false });
    expect(withWinters(parseAirNow(raw).cities).map((city) => city.id)).not.toContain("zagreb");
    expect(parseAirNow(raw).cities[0]?.winters).toBe(false);
    // a source the map does not know is a broken file, not a silent EEA
    Object.assign(first, { source: "elsewhere" });
    expect(() => parseAirNow(raw)).toThrow(/source/);
  });

  it("refuses a file whose columns do not match its hours", () => {
    const broken = structuredClone(AIR_NOW_RAW);
    broken.cities[0]?.weather.wind.pop();
    expect(() => parseAirNow(broken)).toThrow(DataError);
    expect(() => parseAirNow({ ...AIR_NOW_RAW, firstHour: "2026-12-17T16:30:00Z" })).toThrow();
  });

  it("colours a city by its worst newest hour", () => {
    if (!zagreb) throw new Error("fixture");
    const now = cityNow(air, zagreb, AIR_NOW_LOADED);
    // 19:00-20:00 UTC: PM10 14.9 (good), NO2 63.8 (poor) and 59.7 (moderate)
    expect(now.readings.map((r) => [r.pollutant, r.value, r.band])).toEqual([
      ["pm10", 14.9, "good"],
      ["no2", 63.8, "poor"],
      ["no2", 59.7, "moderate"],
    ]);
    expect(now.band).toBe("poor");
    expect(now.latest?.toISOString()).toBe("2026-12-17T20:00:00.000Z");
    // the colour is NO2's here: cities measure different things, so the bar says which one coloured each
    expect(now.by).toBe("no2");
    expect(now.hourly).toBe(true);
  });

  it("tells a city that has no hourly measurements at all from one whose measurements are late", () => {
    if (!zagreb || !brod) throw new Error("fixture");
    // EEA's up-to-date flow carries nothing for it (Split, Rijeka, Osijek, the western Balkans)
    const silent = cityNow(air, { ...zagreb, series: [] }, AIR_NOW_LOADED);
    expect([silent.hourly, silent.band, silent.by, silent.latest]).toEqual([false, null, null, null]);
    const late = cityNow(
      air,
      brod,
      new Date(Date.parse("2026-12-17T20:00:00Z") + (STALE_AFTER_HOURS + 1) * HOUR),
    );
    expect([late.hourly, late.band, late.by]).toEqual([true, null, null]);
    const points = airOverlay({
      air: { ...air, cities: [{ ...zagreb, series: [] }, brod] },
      loadedAt: AIR_NOW_LOADED,
    });
    expect(points.features.map((feature) => feature.properties.hourly)).toEqual([false, true]);
  });

  it("stops colouring a city once its newest hour is too old", () => {
    if (!brod) throw new Error("fixture");
    const end = Date.parse("2026-12-17T20:00:00Z");
    const edge = cityNow(air, brod, new Date(end + STALE_AFTER_HOURS * HOUR));
    expect(edge.band).toBe("moderate");
    const later = cityNow(air, brod, new Date(end + STALE_AFTER_HOURS * HOUR + 60_000));
    expect(later.band).toBeNull();
    // the value is still there to read, marked as old; only the colour goes
    expect(later.readings[0]?.fresh).toBe(false);
  });

  it("leaves a station that is late out of the colour, not the city", () => {
    const raw = structuredClone(AIR_NOW_RAW);
    const series = raw.cities[0]?.series[1];
    if (!series) throw new Error("fixture");
    // NO2 at SPO 402 last reported a day earlier than the others: its 63.8 must not colour the city now
    series.values = [63.8, null, null, null, null, null];
    const late = parseAirNow({ ...raw, hours: 6 });
    const city = late.cities[0];
    if (!city) throw new Error("fixture");
    const now = cityNow(late, city, new Date(Date.parse("2026-12-17T17:00:00Z") + 9 * HOUR));
    expect(now.readings.find((r) => r.samplingPoint.endsWith("402"))?.fresh).toBe(false);
    expect(now.band).toBe("moderate");
  });

  it("gives a city with nothing measured no colour and no hour", () => {
    if (!zagreb) throw new Error("fixture");
    const empty = cityNow(air, { ...zagreb, series: [] }, AIR_NOW_LOADED);
    expect(empty).toMatchObject({ readings: [], band: null, latest: null });
  });

  it("draws one point per city at its centre", () => {
    const overlay = airOverlay({ air, loadedAt: AIR_NOW_LOADED });
    expect(overlay.features.map((f) => [f.properties.id, f.properties.band, f.geometry.coordinates])).toEqual(
      [
        ["zagreb", "poor", [15.977, 45.813]],
        ["slavonski-brod", "moderate", [18.016, 45.16]],
      ],
    );
    const days = airOverlay({ air, loadedAt: new Date(Date.parse("2026-12-19T00:00:00Z")) });
    expect(days.features.map((f) => f.properties.band)).toEqual(["none", "none"]);
  });
});

describe("loading", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks for the file under air/ and keeps the moment it was loaded", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(AIR_NOW_RAW)));
    vi.stubGlobal("fetch", fetchMock);
    const loaded = await loadAirNow(
      new URL("https://data.test/"),
      new AbortController().signal,
      AIR_NOW_LOADED,
    );
    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(
      new RegExp(`^https://data\\.test/${AIR_NOW_KEY}\\?t=\\d+$`),
    );
    expect(loaded).toMatchObject({ kind: "ready", loadedAt: AIR_NOW_LOADED });
  });

  it("treats a file not published yet as no layer, and other failures as errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 404 }))),
    );
    await expect(loadAirNow(new URL("https://data.test/"), new AbortController().signal)).resolves.toEqual({
      kind: "none",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 503 }))),
    );
    await expect(loadAirNow(new URL("https://data.test/"), new AbortController().signal)).rejects.toThrow(
      "HTTP 503",
    );
  });
});
