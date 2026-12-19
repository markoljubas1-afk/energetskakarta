import { describe, expect, it } from "vitest";

import { parsePatterns } from "../data/airPatterns";
import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { createI18n } from "../i18n";
import { cardSummary, presentable } from "../panels/DayCardDialog";
import { airWinterCard, airWinterCardText, airWinterSlug } from "./airWinterCard";

const hr = createI18n("hr");
const en = createI18n("en");
const zagreb = parsePatterns(AIR_PATTERNS_RAW, "zagreb");

/** Slavonski Brod's winters as published (air-update, 18 December 2026), in Zagreb's file under Brod's name */
const BROD_WINTERS = [
  { season: "2014/15", days: 60, median: 50.4, p90: 121.6, daysOver: 51 },
  { season: "2015/16", days: 90, median: 61.5, p90: 146.2, daysOver: 81 },
  { season: "2016/17", days: 89, median: 81.7, p90: 153.4, daysOver: 79 },
  { season: "2017/18", days: 90, median: 51.4, p90: 124.1, daysOver: 77 },
  { season: "2018/19", days: 90, median: 54.6, p90: 108.9, daysOver: 76 },
  { season: "2019/20", days: 91, median: 50.1, p90: 125.5, daysOver: 73 },
  { season: "2020/21", days: 90, median: 43.0, p90: 86.0, daysOver: 73 },
  { season: "2021/22", days: 68, median: 32.5, p90: 73.8, daysOver: 45 },
  { season: "2022/23", days: 90, median: 42.8, p90: 82.1, daysOver: 67 },
  { season: "2023/24", days: 91, median: 48.9, p90: 92.6, daysOver: 76 },
  { season: "2024/25", days: 90, median: 41.1, p90: 82.8, daysOver: 77 },
  { season: "2025/26", days: 31, median: 33.9, p90: 63.8, daysOver: 21 },
];

function brod(winters: unknown[] = BROD_WINTERS) {
  const raw = JSON.parse(JSON.stringify(AIR_PATTERNS_RAW)) as Record<string, unknown>;
  raw.city = { ...(raw.city as object), id: "slavonski-brod", name: "Slavonski Brod" };
  raw.winters = winters;
  return parsePatterns(raw, "slavonski-brod");
}

describe("the winter air picture (Z3b, step 5)", () => {
  it("says when its figures are daily means of an hourly monitor, and names Vienna in the reader's language", () => {
    const raw = JSON.parse(JSON.stringify(AIR_PATTERNS_RAW)) as Record<string, Record<string, unknown>>;
    raw.city = { ...raw.city, id: "wien", name: "Wien" };
    raw.basis = { ...raw.basis, kind: "hourMean" };
    const card = airWinterCard(parsePatterns(raw, "wien"));
    if (!card) throw new Error("no card");
    const words = airWinterCardText(card, hr);
    expect(words.subtitle).toBe("Beč · zima 2024/25 (prosinac–veljača)");
    expect(words.footer).toContain("satna mjerenja, validirano do 31. prosinca 2025.");
    expect(airWinterCardText(card, en).footer).toContain("hourly measurements, validated to");
    expect(airWinterCardText(card, en).subtitle).toMatch(/^Vienna · /);
    expect(airWinterCardText(airWinterCard(zagreb) ?? card, hr).footer).not.toContain("satnih");
  });

  it("shows Zagreb's last whole winter, 2024/25, not the partial 2025/26, against its first whole one", () => {
    const card = airWinterCard(zagreb);
    expect(card).toMatchObject({
      cityId: "zagreb",
      last: { season: "2024/25", days: 90, median: 20.4, daysOver: 35 },
      first: { season: "2013/14", median: 27.8, daysOver: 51 },
      limit: 25,
      validatedThrough: "2025-12-31",
    });
    if (!card) throw new Error("no card");
    const text = airWinterCardText(card, hr);
    expect(text.subtitle).toBe("Zagreb · zima 2024/25 (prosinac–veljača)");
    expect(text.figures.map((figure) => [figure.value, figure.unit, figure.label])).toEqual([
      ["20,4", "µg/m³", "medijan zime"],
      ["35", "dana", "iznad 25 µg/m³, dnevne granice EU od 2030."],
      ["−27", "%", "medijan prema zimi 2013/14"],
    ]);
    expect(text.figures[1]?.note).toBe("od 90 dana s mjerenjem; granica: Direktiva (EU) 2024/2881");
    expect(text.figures[2]?.note).toBe("tada 27,8 µg/m³ i 51 dan iznad 25");
    expect(text.footer).toContain("validirana mjerenja do 31. prosinca 2025.");
    expect(text.footer).toContain("nije prosjek grada");
    expect(presentable(cardSummary(text))).toBe(true);
    expect(airWinterSlug(card)).toBe("gridatlas-zrak-zima-zagreb-2024-25");
  });

  it("skips Brod's partial winters at both ends and in between: 2015/16 against 2024/25", () => {
    const card = airWinterCard(brod());
    expect(card?.first.season).toBe("2015/16");
    expect(card?.last).toMatchObject({ season: "2024/25", median: 41.1, daysOver: 77 });
    if (!card) throw new Error("no card");
    const text = airWinterCardText(card, en);
    expect(text.subtitle).toBe("Slavonski Brod · winter 2024/25 (December–February)");
    expect(text.figures.map((figure) => `${figure.value} ${figure.unit}`)).toEqual([
      "41.1 µg/m³",
      "77 days",
      "−33 %",
    ]);
    expect(text.figures[2]?.label).toBe("median against winter 2015/16");
  });

  it("draws no picture with fewer than two whole winters", () => {
    expect(
      airWinterCard(brod(BROD_WINTERS.filter((winter) => winter.season !== "2024/25").slice(0, 2))),
    ).toBeNull();
  });

  it("words a single day over the limit in the singular", () => {
    const winters = [
      { season: "2022/23", days: 90, median: 20, p90: 30, daysOver: 21 },
      { season: "2023/24", days: 91, median: 10, p90: 20, daysOver: 1 },
    ];
    const card = airWinterCard(brod(winters));
    if (!card) throw new Error("no card");
    const text = airWinterCardText(card, hr);
    expect(text.figures[1]?.unit).toBe("dan");
    expect(text.figures[2]?.note).toBe("tada 20 µg/m³ i 21 dan iznad 25");
  });
});
