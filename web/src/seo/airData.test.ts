import { describe, expect, it } from "vitest";

import { AIR_NOW_KEY } from "../data/air";
import { AIR_NOW_RAW } from "../data/air.fixture";
import { airPatternsKey } from "../data/airPatterns";
import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { loadAirSite } from "./airData";

const ids = AIR_NOW_RAW.cities.map((city) => city.id);
const files = (extra: Record<string, unknown>) => (key: string) =>
  Promise.resolve(key in extra ? extra[key] : null);

describe("loadAirSite", () => {
  it("has nothing to give when the bucket has no air data", async () => {
    expect(await loadAirSite(files({}))).toEqual({ air: null, missing: [] });
  });

  it("reads the patterns of every city the air data lists, and names the cities without any", async () => {
    expect(ids[0]).toBe("zagreb");
    expect(ids.length).toBeGreaterThan(1);
    const loaded = await loadAirSite(
      files({ [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW }),
    );
    expect(loaded.air?.cities.map((patterns) => patterns.city.id)).toEqual(["zagreb"]);
    expect(loaded.missing).toEqual(ids.slice(1));
  });

  it("asks for no patterns of a town with hourly data only, and does not call them missing", async () => {
    const zadar = { ...AIR_NOW_RAW.cities[0], id: "zadar", name: "Zadar", winters: false };
    const asked: string[] = [];
    const get = files({
      [AIR_NOW_KEY]: { ...AIR_NOW_RAW, cities: [...AIR_NOW_RAW.cities, zadar] },
      [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW,
    });
    const loaded = await loadAirSite((key) => {
      asked.push(key);
      return get(key);
    });
    expect(asked).not.toContain(airPatternsKey("zadar"));
    expect(loaded.missing).toEqual(ids.slice(1));
  });

  it("stops the build on a broken file or a file of another city, rather than skip it quietly", async () => {
    await expect(loadAirSite(files({ [AIR_NOW_KEY]: { version: 1 } }))).rejects.toThrow();
    const other = ids[1] ?? "";
    await expect(
      loadAirSite(files({ [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey(other)]: AIR_PATTERNS_RAW })),
    ).rejects.toThrow(/asked for .*, the file is zagreb/);
  });
});
