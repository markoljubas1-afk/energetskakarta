import { describe, expect, it } from "vitest";

import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { parsePatterns, type AirEpisode } from "../data/airPatterns";
import { isPartialWinter, partialWinters, winterLength, worstDay } from "./facts";

const episode = (pm25: (number | null)[]): AirEpisode => ({
  firstDay: "2015-12-30",
  peakFirstDay: "2016-01-06",
  peakMean: 198.9,
  pm25,
  temperatureMean: pm25.map(() => null),
  boundaryLayerMax: pm25.map(() => null),
  boundaryLayerMin: pm25.map(() => null),
  windMean: pm25.map(() => null),
});

describe("the worst day", () => {
  it("is the highest measured day, with its date", () => {
    // Slavonski Brod's worst week: 8 January 2016
    const worst = worstDay(episode([46.0, null, 57.9, 46.0, 63.1, 86.9, 44.7, 130.8, 188.7, 518.8, 242.9]));
    expect(worst).toEqual({ index: 9, value: 518.8, day: new Date("2016-01-08T00:00:00Z") });
  });

  it("is none when no day was measured", () => {
    expect(worstDay(episode([null, null]))).toBeNull();
  });
});

describe("whole and partial winters", () => {
  const winter = [12, 1, 2];

  it("counts a winter's calendar days, with February's leap day", () => {
    expect(winterLength("2014/15", winter)).toBe(90);
    expect(winterLength("2015/16", winter)).toBe(91);
    expect(winterLength("2023/24", winter)).toBe(91);
  });

  it("calls a winter partial below 85 % of its days, as Slavonski Brod's published winters are", () => {
    const basis = parsePatterns(AIR_PATTERNS_RAW, "zagreb").basis;
    // measured since 31 December 2014; a gap; only December validated so far
    expect(isPartialWinter({ season: "2014/15", days: 60 }, basis)).toBe(true);
    expect(isPartialWinter({ season: "2021/22", days: 68 }, basis)).toBe(true);
    expect(isPartialWinter({ season: "2025/26", days: 31 }, basis)).toBe(true);
    // 77 of 90 is 85.6 %: whole; 76 of 90 is not
    expect(isPartialWinter({ season: "2024/25", days: 77 }, basis)).toBe(false);
    expect(isPartialWinter({ season: "2024/25", days: 76 }, basis)).toBe(true);
    expect(isPartialWinter({ season: "2016/17", days: 89 }, basis)).toBe(false);
  });

  it("lists the partial winters of the cities shown, oldest first", () => {
    const zagreb = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
    const list = partialWinters([zagreb]);
    expect(list.map((entry) => entry.season)).toEqual(
      zagreb.winters.filter((entry) => entry.days < 0.85 * 90).map((entry) => entry.season),
    );
    expect(list[0]).toMatchObject({ city: "Zagreb", season: "2012/13", days: 60, length: 90 });
  });
});
