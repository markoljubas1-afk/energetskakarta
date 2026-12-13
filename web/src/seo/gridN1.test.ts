import { describe, expect, it } from "vitest";

import {
  cityPaths,
  cutOff,
  energised,
  GRID,
  type Grid,
  independentPaths,
  n1Failures,
  n1Figures,
  type FiguresCopy,
  NO_OUTAGE,
  SCENARIOS,
  singleOutages,
} from "./gridN1";

function scenario(key: string) {
  const found = SCENARIOS.find((s) => s.key === key);
  if (found === undefined) throw new Error(`no scenario ${key}`);
  return found.outage;
}

describe("the made-up grid", () => {
  it("only joins nodes that exist, and has no line twice", () => {
    const ids = new Set(GRID.nodes.map((n) => n.id));
    for (const l of GRID.lines) {
      expect(ids.has(l.from), l.id).toBe(true);
      expect(ids.has(l.to), l.id).toBe(true);
    }
    const pairs = GRID.lines.map((l) => [l.from, l.to].sort().join("|"));
    expect(new Set(pairs).size).toBe(pairs.length);
    expect(new Set(GRID.lines.map((l) => l.id)).size).toBe(GRID.lines.length);
  });

  it("is N-1 secure for every line and plant, and survives losing any one substation too", () => {
    expect(singleOutages(GRID)).toHaveLength(GRID.lines.length + 6);
    expect(n1Failures(GRID)).toEqual([]);
  });

  it("gives every city two independent paths when everything is in service", () => {
    expect(cityPaths(GRID, NO_OUTAGE)).toEqual([
      { city: "C1", paths: 2 },
      { city: "C2", paths: 2 },
    ]);
    expect(cutOff(GRID, NO_OUTAGE)).toEqual([]);
  });
});

describe("the four scenarios", () => {
  it("come in the order of the section", () => {
    expect(SCENARIOS.map((s) => s.key)).toEqual(["n", "line", "substation", "beyond"]);
  });

  it("one line out: every city still connected, city 2 down to one path", () => {
    expect(cityPaths(GRID, scenario("line"))).toEqual([
      { city: "C1", paths: 2 },
      { city: "C2", paths: 1 },
    ]);
    expect(cutOff(GRID, scenario("line"))).toEqual([]);
  });

  it("one substation out: every city still connected, city 2 down to one path", () => {
    const outage = scenario("substation");
    expect(cityPaths(GRID, outage)).toEqual([
      { city: "C1", paths: 2 },
      { city: "C2", paths: 1 },
    ]);
    expect(cutOff(GRID, outage)).toEqual([]);
    expect(energised(GRID, outage).has("S3")).toBe(false);
  });

  it("two lines out at once: beyond N-1, city 2 is cut off and nothing else", () => {
    expect(cityPaths(GRID, scenario("beyond"))).toEqual([
      { city: "C1", paths: 2 },
      { city: "C2", paths: 0 },
    ]);
    expect(cutOff(GRID, scenario("beyond"))).toEqual(["C2"]);
  });
});

describe("independent paths", () => {
  it("counts paths that share no line, not just paths", () => {
    // Two plants, one bridge line to a city: two plants, but one line can cut the city off.
    const bridge: Grid = {
      nodes: [
        { id: "P", kind: "plant", label: "P", x: 0, y: 0 },
        { id: "Q", kind: "plant", label: "Q", x: 0, y: 0 },
        { id: "S", kind: "substation", label: "", x: 0, y: 0 },
        { id: "C", kind: "city", label: "C", x: 0, y: 0 },
      ],
      lines: [
        { id: "P-S", from: "P", to: "S" },
        { id: "Q-S", from: "Q", to: "S" },
        { id: "S-C", from: "S", to: "C" },
      ],
    };
    expect(independentPaths(bridge, NO_OUTAGE, "C")).toBe(1);
    expect(n1Failures(bridge)).toEqual([
      { lines: ["S-C"], nodes: [] },
      { lines: [], nodes: ["S"] },
    ]);
  });

  it("is zero for a city that is out itself, and when every plant is out", () => {
    expect(independentPaths(GRID, { lines: [], nodes: ["C1"] }, "C1")).toBe(0);
    expect(independentPaths(GRID, { lines: [], nodes: ["A", "B"] }, "C1")).toBe(0);
    expect(cutOff(GRID, { lines: [], nodes: ["A", "B"] })).toEqual(["S1", "S2", "S3", "S4", "C1", "C2"]);
  });
});

describe("the pictures", () => {
  const copy: FiguresCopy = {
    scenarios: {
      n: { title: "N.", text: "n" },
      line: { title: "Line.", text: "l" },
      substation: { title: "Substation.", text: "s" },
      beyond: { title: "Beyond.", text: "b" },
    },
    city: "City {n}",
    paths: ["path", "paths", "paths"],
    noPath: "none",
  };
  const figures = [...n1Figures(copy, "en").matchAll(/<figure class="n1-(\w+)">([\s\S]*?)<\/figure>/g)];
  const figure = (key: string): string => figures.find((f) => f[1] === key)?.[2] ?? "";

  it("draws the four scenarios, each with every line and every node", () => {
    expect(figures.map((f) => f[1])).toEqual(["n", "line", "substation", "beyond"]);
    for (const [, , html = ""] of figures) {
      expect(html.match(/<line /g)).toHaveLength(GRID.lines.length);
      expect(html.match(/<g class="nd /g)).toHaveLength(GRID.nodes.length);
      // the page's style rules: no style attribute, nothing the Markdown copy would read as a paragraph
      expect(html).not.toContain("style=");
      expect(html.replace(/<figcaption>[\s\S]*<\/figcaption>/, "")).not.toMatch(/<p/);
    }
  });

  it("dashes what is out and fades what lost power, as the graph says", () => {
    expect(figure("n")).not.toMatch(/ out| off/);
    expect(figure("line").match(/class="ln out"/g)).toHaveLength(1);
    // the substation takes its four lines with it
    expect(figure("substation").match(/class="ln out"/g)).toHaveLength(4);
    expect(figure("substation").match(/class="nd substation out"/g)).toHaveLength(1);
    expect(figure("beyond").match(/class="ln out"/g)).toHaveLength(2);
    expect(figure("beyond")).toContain('class="nd city off"');
    expect(figure("beyond").match(/ off"/g)).toHaveLength(1);
  });

  it("writes the counts under each picture", () => {
    expect(figure("n")).toContain("<p><b>N.</b> n City 1: 2 paths; City 2: 2 paths.</p>");
    expect(figure("beyond")).toContain("City 1: 2 paths; City 2: none.");
  });
});
