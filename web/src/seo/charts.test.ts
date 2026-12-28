import { describe, expect, it } from "vitest";

import { createI18n } from "../i18n";

import {
  keyFigures,
  mixBar,
  monthLine,
  rankBars,
  roundUp,
  shareColumns,
  sourceBars,
  splitUnit,
  tableBehind,
  targetColumns,
  valueColumns,
} from "./charts";
import { blocks } from "./markdown";

describe("key figures", () => {
  it("colours a change by whether a rise is good news, and leaves a neutral one uncoloured", () => {
    const html = keyFigures(
      [
        {
          label: "Udio obnovljivih",
          value: "65,7",
          unit: "%",
          change: { value: 3.4, text: "3,4 p. b.", against: "prema istom mjesecu 2025.", rise: "good" },
        },
        {
          label: "CO₂",
          value: "198",
          unit: "g/kWh",
          change: { value: -0.23, text: "23,3 %", against: "x", rise: "bad" },
        },
        {
          label: "Proizvodnja",
          value: "879",
          unit: "GWh",
          change: { value: -0.147, text: "14,7 %", against: "x", rise: "neutral" },
        },
      ],
      "Ključne brojke",
    );
    expect(html).toContain('<section class="kpis" aria-label="Ključne brojke">');
    expect(html).toContain('<p class="big">65,7<small>%</small></p>');
    // more renewables: good; less CO₂: good; less generation: neither
    expect(html).toMatch(
      /delta good"><b aria-hidden="true">▲<\/b> 3,4 p\. b\.<\/span> prema istom mjesecu 2025\./,
    );
    expect(html).toMatch(/delta good"><b aria-hidden="true">▼<\/b> 23,3 %/);
    expect(html).toMatch(/delta neutral"><b aria-hidden="true">▼<\/b> 14,7 %/);
    expect(keyFigures([], "x")).toBe("");
  });

  it("splits a figure from its unit", () => {
    expect(splitUnit("879 GWh")).toEqual(["879", "GWh"]);
    expect(splitUnit("1,43 TWh")).toEqual(["1,43", "TWh"]);
    expect(splitUnit("12")).toEqual(["12", ""]);
  });
});

describe("the way to a target", () => {
  const words = { target: "T", latest: "L", gap: "G" };

  it("keeps an empty place for a year without a value, and marks the latest measured one", () => {
    const measured = [2022, 2023, 2024].map((year, i) => ({ year, value: [20, null, 25][i] ?? null }));
    const svg = targetColumns(measured, { year: 2026, value: 40 }, words);
    // five places of 20 %: 2022 starts at 0.12 of its own, 2024 at 2.12, the gap from the fourth place
    expect([...svg.matchAll(/<rect class="([^"]+)" x="([^"]+)"/g)].map((m) => [m[1], m[2]])).toEqual([
      ["col", "2.40%"],
      ["col cur", "42.40%"],
      ["gap", "60.00%"],
    ]);
    expect(svg.match(/<span/g)).toHaveLength(5);
  });

  it("draws nothing without a value, and no gap in or after the target's year or above the target", () => {
    expect(targetColumns([], { year: 2030, value: 40 }, words)).toBe("");
    expect(targetColumns([{ year: 2024, value: null }], { year: 2030, value: 40 }, words)).toBe("");
    for (const [year, value] of [
      [2030, 20],
      [2031, 20],
      [2028, 41],
    ] as const)
      expect(targetColumns([{ year, value }], { year: 2030, value: 40 }, words)).not.toContain('class="gap"');
  });
});

describe("charts", () => {
  const sources = sourceBars(
    [
      {
        tech: "wind",
        name: "Vjetar",
        amount: "313 GWh",
        share: "35,6 %",
        value: 313,
        before: 329,
        change: "▼ 4,9 %",
      },
      {
        tech: "battery",
        name: "Baterije",
        amount: "4,7 GWh",
        share: "0,5 %",
        value: 4.7,
        before: 0,
        change: "novo",
      },
    ],
    { now: "listopad 2026.", before: "listopad 2025." },
  );

  it("draws bars to scale, the largest value full width, and a sliver for a small one", () => {
    // 329 (a year earlier) is the largest: full width; 313 is 951 of 1000
    expect(sources).toContain('<rect class="was" x="0" y="16" width="1000"');
    expect(sources).toContain('<rect class="t-wind" x="0" y="0" width="951"');
    // 4.7 of 329 would be 14; a source that had none a year earlier has no thin bar
    expect(sources).toContain('class="t-battery" x="0" y="0" width="14"');
    expect(sources).toContain('<rect class="was" x="0" y="16" width="0"');
    expect(sources).toContain("listopad 2025.");
  });

  it("splits the mix by share and leaves a month without generation out", () => {
    const mix = mixBar([
      { tech: "wind", value: 3 },
      { tech: "gas", value: 1 },
    ]);
    expect(mix).toContain('class="t-wind" x="0.0" y="0" width="747.0"');
    expect(mix).toContain('class="t-gas" x="750.0"');
    expect(mixBar([{ tech: "wind", value: 0 }])).toBe("");
  });

  it("leaves a month without data as a gap, not a zero, and names the marked month", () => {
    const html = shareColumns(
      [
        { label: "ruj 25", value: 0.5 },
        { label: "", value: null },
        { label: "lis 26", value: 0.657, mark: "now" },
      ],
      "",
      createI18n("hr"),
    );
    expect(html.match(/<rect class="col/g)).toHaveLength(2);
    expect(html).toContain('class="col cur"');
    expect(html).toContain('<span class="cur">lis 26</span>');
  });

  it("tops an axis at a round number, and draws an amount that is no news in neutral colours", () => {
    expect(roundUp(73.4)).toBe(100);
    expect(roundUp(121.2)).toBe(200);
    expect(roundUp(304)).toBe(500);
    expect(roundUp(0.42)).toBe(0.5);
    expect(roundUp(0)).toBe(1);
    expect(roundUp(3112.3, "fine")).toBe(4000);
    expect(roundUp(1020, "fine")).toBe(1500);
    expect(roundUp(2190, "fine")).toBe(3000);
    expect(roundUp(0.14, "fine")).toBe(0.15);
    expect(roundUp(7.2, "fine")).toBe(8);
    const html = valueColumns(
      [
        { label: "a", value: 50 },
        { label: "b", value: 100, mark: "now" },
      ],
      200,
      ["200 GWh", "100", "0"],
      "",
      "neutral",
    );
    expect(html).toContain('<div class="columns neutral" aria-hidden="true">');
    expect(html).toContain("<span>200 GWh</span>");
    // 100 of 200 is half the height of 200 units
    expect(html).toContain('y="100.0" width="360.0" height="100.0"');
    expect(valueColumns([], 1, ["", "", ""])).toBe("");
  });

  it("marks the page's own row of a ranking", () => {
    const html = rankBars([
      {
        name: '<a href="/zemlja/at/">Austrija</a>',
        value: 0.659,
        text: "65,9 %",
        detail: "173 g/kWh · Hidro",
      },
      {
        name: '<a href="/zemlja/hr/">Hrvatska</a>',
        value: 0.657,
        text: "65,7 %",
        detail: "198 g/kWh",
        own: true,
      },
    ]);
    expect(html).toContain('<div class="rrow own">');
    expect(html).toContain('class="fill" x="0" y="0" width="659"');
  });

  it("never uses a style attribute (the pages' CSP allows none) nor tags Markdown would read as a paragraph", () => {
    const all = [
      sources,
      mixBar([{ tech: "hydro", value: 1 }]),
      shareColumns([{ label: "a", value: 0.3 }], "", createI18n("hr")),
      rankBars([{ name: "x", value: 0.2, text: "20 %", detail: "" }]),
      keyFigures([{ label: "a", value: "1", unit: "%" }], "x"),
    ].join("");
    expect(all).not.toMatch(/\sstyle=/);
    expect(all).not.toMatch(/<(path|polyline|polygon|pattern)\b/);
    // a chart beside its table: the Markdown copy keeps the table and drops the drawing
    const md = blocks(
      sources + tableBehind("Tablica", "<table><tr><th>A</th></tr><tr><td>1</td></tr></table>"),
      null,
    );
    expect(md).toBe("| A |\n| --- |\n| 1 |");
  });
});

describe("a line over the months", () => {
  const scale = { top: 120, step: 30, reference: 90 };
  const draw = (values: (number | null)[], every?: number): string =>
    monthLine("2024-11", values, scale, every);

  it("breaks at a month without a value and ends with a dot at the latest one", () => {
    const html = draw([60, 120, null, 30, null]);
    expect(html).toContain('d="M437.5 100.0L479.2 0.0M562.5 150.0"');
    expect(html).toContain('<line class="dot" x1="562.5" x2="562.5" y1="150.0" y2="150.0"/>');
    expect(html).toContain('<g class="ref"><line x1="0" x2="1000" y1="50.0" y2="50.0"/></g>');
    expect(html).toContain('<span>120</span><span class="cur">90</span><span>60</span>');
  });

  it("covers whole years, names every nth from the last, and draws nothing without a value", () => {
    expect(draw([60, 60, 60])).toMatch(/class="minor">2024<\/span><span>2025<\/span>/);
    expect(draw([60, 60, 60], 2)).toContain("<span></span><span>2025</span>");
    expect(draw([null, null])).toBe("");
  });

  it("is not taken for a paragraph by the Markdown twin", () => {
    expect(blocks(`${draw([60, 70])}<p>One.</p>`, null)).toBe("One.");
  });
});
