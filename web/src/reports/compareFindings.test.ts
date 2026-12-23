import { describe, expect, it } from "vitest";

import { createI18n } from "../i18n";
import type { PeriodRow } from "../seo/energyPages";
import { yearAgainstYear, type CountryRow } from "./compare";
import { countriesFinding, monthFinding, monthPair, yearsFinding, type Finding } from "./compareFindings";

const hr = createI18n("hr");
const en = createI18n("en");

/** number formatting puts a non-breaking space before a unit (in "65 %"): the tests read it as a plain one */
const plain = (text: string | null | undefined): string => (text ?? "").replace(/[\u00a0\u202f]/g, " ");
const tilesOf = (finding: Finding | null) =>
  (finding?.tiles ?? []).map((tile) => ({
    ...tile,
    headline: plain(tile.headline),
    detail: plain(tile.detail),
  }));

function row(
  period: string,
  total: number,
  renewable: number,
  overrides: Partial<PeriodRow> = {},
): PeriodRow {
  return {
    period,
    total,
    renewable,
    share: renewable / total,
    load: 1_500_000,
    coverage: 1,
    loadCoverage: 1,
    complete: true,
    // hydro is renewable, gas is not: the mix decides the CO2 figure
    byTech: { hydro: renewable, gas: total - renewable },
    ...overrides,
  };
}

describe("monthFinding", () => {
  const rows = [
    row("2024-11", 1_000_000, 500_000),
    row("2025-11", 1_160_000, 672_800),
    row("2026-11", 1_360_000, 884_000),
  ];

  it("says the newest month against the same month a year earlier, in a sentence that stands alone", () => {
    expect(plain(monthFinding(rows, "Hrvatska", hr)?.sentence)).toBe(
      "Hrvatska, studeni 2026.: proizvodnja struje 1,36 TWh, 17,2 % više nego u istom mjesecu 2025. Udio obnovljivih izvora bio je 65 % (2025.: 58 %).",
    );
    expect(plain(monthFinding(rows, "Croatia", en)?.sentence)).toBe(
      "Croatia, November 2026: electricity generation 1.36 TWh, 17.2% more than in the same month of 2025. The renewable share was 65% (2025: 58%).",
    );
  });

  it("gives three tiles: generation, the renewable share in percentage points, and CO2 with its tone", () => {
    const tiles = tilesOf(monthFinding(rows, "Hrvatska", hr));
    expect(tiles.map((tile) => tile.label)).toEqual(["Proizvodnja", "Udio obnovljivih", "CO₂ (izračun)"]);
    expect(tiles[0]).toMatchObject({ headline: "+17,2 %", detail: "1,16 → 1,36 TWh", tone: "neutral" });
    // a share is compared in points, never as a percentage of a percentage
    expect(tiles[1]).toMatchObject({ headline: "+7,0 p. b.", detail: "58 → 65 %", tone: "good" });
    // more hydro in the mix: fewer grams, which is the good direction
    expect(tiles[2]?.headline).toMatch(/^−/);
    expect(tiles[2]?.detail).toMatch(/^\d+ → \d+ g\/kWh$/);
    expect(tiles[2]?.tone).toBe("good");
    expect(tilesOf(monthFinding(rows, "Croatia", en))[1]?.headline).toBe("+7.0 pp");
  });

  it("compares only with a month reported in full, and says the figure alone when there is none", () => {
    const partial = [
      row("2025-11", 1_160_000, 672_800, { complete: false }),
      row("2026-11", 1_360_000, 884_000),
    ];
    const finding = monthFinding(partial, "Hrvatska", hr);
    expect(plain(finding?.sentence)).toBe(
      "Hrvatska, studeni 2026.: proizvodnja struje 1,36 TWh. Udio obnovljivih izvora bio je 65 %.",
    );
    expect(tilesOf(finding)[0]).toMatchObject({ headline: "1,36 TWh", detail: "", tone: "neutral" });
    // the newest month itself must be complete: a month reported in part is not a finding
    expect(
      monthFinding([row("2026-11", 1_360_000, 884_000, { complete: false })], "Hrvatska", hr),
    ).toBeNull();
    expect(monthFinding([], "Hrvatska", hr)).toBeNull();
  });

  it("names the two rows it compares, for the chart to mark", () => {
    expect(monthPair(rows)).toEqual({ newest: rows[2], before: rows[1] });
    const partial = [
      row("2025-11", 1_160_000, 672_800, { complete: false }),
      row("2026-11", 1_360_000, 884_000),
    ];
    expect(monthPair(partial)).toEqual({ newest: partial[1], before: null });
    expect(monthPair([])).toBeNull();
  });

  it("calls a fall a fall, with less renewable as the bad direction", () => {
    const fell = [row("2025-11", 1_360_000, 884_000), row("2026-11", 1_160_000, 580_000)];
    const finding = monthFinding(fell, "Hrvatska", hr);
    expect(plain(finding?.sentence)).toContain("14,7 % manje nego u istom mjesecu 2025.");
    const tiles = tilesOf(finding);
    expect(tiles[0]?.headline).toBe("−14,7 %");
    expect(tiles[1]).toMatchObject({ headline: "−15,0 p. b.", tone: "bad" });
    expect(tiles[2]?.tone).toBe("bad");
  });

  it("gives a change that rounds to nothing no sign and no colour", () => {
    const same = [row("2025-11", 1_000_000, 500_000), row("2026-11", 1_000_100, 500_050)];
    const tiles = tilesOf(monthFinding(same, "Hrvatska", hr));
    expect(tiles[0]?.headline).toBe("0,0 %");
    expect(tiles[1]).toMatchObject({ headline: "0,0 p. b.", tone: "neutral" });
  });
});

describe("yearsFinding", () => {
  const months = [
    ...[1, 2, 3].map((m) => row(`2025-0${String(m)}`, 1_000_000, 500_000)),
    ...[1, 2, 3].map((m) => row(`2026-0${String(m)}`, 1_100_000, 660_000)),
  ];

  it("compares the later year with the earlier over the months both have, and says which months", () => {
    const pair = yearAgainstYear(months, "2025", "2026");
    if (!pair) throw new Error("the years share three months");
    const finding = yearsFinding(pair, "Hrvatska", "siječanj–ožujak", hr);
    expect(plain(finding.sentence)).toBe(
      "Hrvatska, 2026. prema 2025. (siječanj–ožujak): proizvodnja struje 3,3 TWh, 10,0 % više. Udio obnovljivih izvora bio je 60 % (2025.: 50 %).",
    );
    expect(tilesOf(finding).map((tile) => tile.headline)).toEqual([
      "+10,0 %",
      "+10,0 p. b.",
      expect.stringMatching(/^−/),
    ]);
  });

  it("names no span when the comparison covers every month of both years", () => {
    const pair = yearAgainstYear(months, "2025", "2026");
    if (!pair) throw new Error("the years share three months");
    expect(plain(yearsFinding(pair, "Hrvatska", "", hr).sentence)).toContain(
      "Hrvatska, 2026. prema 2025.: proizvodnja struje 3,3 TWh, 10,0 % više.",
    );
  });

  it("is about the later year whichever way round the two were picked", () => {
    const pair = yearAgainstYear(months, "2026", "2025");
    if (!pair) throw new Error("the years share three months");
    expect(plain(yearsFinding(pair, "Hrvatska", "siječanj–ožujak", hr).sentence)).toContain(
      "Hrvatska, 2026. prema 2025. (siječanj–ožujak): proizvodnja struje 3,3 TWh, 10,0 % više.",
    );
  });
});

describe("countriesFinding", () => {
  const country = (code: CountryRow["code"], share: number): CountryRow => ({
    code,
    row: row("2026-11", 1_000_000, share * 1_000_000),
    intensity: 100,
    price: null,
  });

  it("names the highest and the lowest renewable share, and Croatia's when it is neither", () => {
    const rows = [country("AL", 0.98), country("HR", 0.65), country("XK", 0.05)];
    expect(plain(countriesFinding(rows, "studeni 2026.", hr))).toBe(
      "Udio obnovljivih izvora u proizvodnji struje, studeni 2026.: najveći Albanija (98 %), najmanji Kosovo (5 %). Hrvatska: 65 %.",
    );
    expect(plain(countriesFinding([country("HR", 0.65), country("SI", 0.4)], "studeni 2026.", hr))).toBe(
      "Udio obnovljivih izvora u proizvodnji struje, studeni 2026.: najveći Hrvatska (65 %), najmanji Slovenija (40 %).",
    );
  });

  it("has nothing to say about fewer than two countries", () => {
    expect(countriesFinding([country("HR", 0.65)], "studeni 2026.", hr)).toBeNull();
  });
});
