/**
 * The N-1 rule on a made-up network (Edukacija, plan N-1 in tasks/todo.md). The network is invented on purpose:
 * no real geography and no real lines or substations, so nothing here says how vulnerable a real element is.
 *
 * Everything the page shows about it is counted on this graph when the page is built, not drawn by hand: which
 * places are still connected to a working power plant, and how many independent paths (paths that share no
 * line) lead to each city. That is topology only: no power flow, no capacity, no number of households.
 */
import { type Lang } from "../state/url";
import { counted, escapeHtml as e, type Forms } from "./markup";

/** A power plant feeds the network, a substation joins lines, a city is where the power is used. */
export type NodeKind = "plant" | "substation" | "city";

export interface GridNode {
  id: string;
  kind: NodeKind;
  /** what the drawing writes in the node: a letter for a plant, a number for a city, nothing for a substation */
  label: string;
  /** where the drawing puts it, in the units of its view box (240 wide, y from 16 to 134) */
  x: number;
  y: number;
}

export interface GridLine {
  id: string;
  from: string;
  to: string;
}

export interface Grid {
  nodes: readonly GridNode[];
  lines: readonly GridLine[];
}

/** What is out of service: lines by id, and nodes by id (a node takes all its lines with it). */
export interface Outage {
  lines: readonly string[];
  nodes: readonly string[];
}

export const NO_OUTAGE: Outage = { lines: [], nodes: [] };

/**
 * Two plants, four substations in a ring, two cities. Each plant feeds two substations, each city hangs on two
 * substations, so any one line or substation can fail and every city still has a way to a plant.
 */
export const GRID: Grid = {
  nodes: [
    { id: "A", kind: "plant", label: "A", x: 22, y: 75 },
    { id: "B", kind: "plant", label: "B", x: 218, y: 75 },
    { id: "S1", kind: "substation", label: "", x: 70, y: 30 },
    { id: "S2", kind: "substation", label: "", x: 70, y: 120 },
    { id: "S3", kind: "substation", label: "", x: 170, y: 120 },
    { id: "S4", kind: "substation", label: "", x: 170, y: 30 },
    { id: "C1", kind: "city", label: "1", x: 105, y: 75 },
    { id: "C2", kind: "city", label: "2", x: 135, y: 75 },
  ],
  lines: [
    { id: "A-S1", from: "A", to: "S1" },
    { id: "A-S2", from: "A", to: "S2" },
    { id: "B-S3", from: "B", to: "S3" },
    { id: "B-S4", from: "B", to: "S4" },
    { id: "S1-S2", from: "S1", to: "S2" },
    { id: "S2-S3", from: "S2", to: "S3" },
    { id: "S3-S4", from: "S3", to: "S4" },
    { id: "S4-S1", from: "S4", to: "S1" },
    { id: "C1-S1", from: "C1", to: "S1" },
    { id: "C1-S2", from: "C1", to: "S2" },
    { id: "C2-S3", from: "C2", to: "S3" },
    { id: "C2-S4", from: "C2", to: "S4" },
  ],
};

/** The lines still in service: not out themselves and with both ends in service. */
function workingLines(grid: Grid, outage: Outage): GridLine[] {
  const linesOut = new Set(outage.lines);
  const nodesOut = new Set(outage.nodes);
  return grid.lines.filter((l) => !linesOut.has(l.id) && !nodesOut.has(l.from) && !nodesOut.has(l.to));
}

function workingPlants(grid: Grid, outage: Outage): string[] {
  const nodesOut = new Set(outage.nodes);
  return grid.nodes.filter((n) => n.kind === "plant" && !nodesOut.has(n.id)).map((n) => n.id);
}

/** The nodes that a working plant can still reach over working lines, plants included. */
export function energised(grid: Grid, outage: Outage): Set<string> {
  const neighbours = new Map<string, string[]>();
  for (const l of workingLines(grid, outage)) {
    neighbours.set(l.from, [...(neighbours.get(l.from) ?? []), l.to]);
    neighbours.set(l.to, [...(neighbours.get(l.to) ?? []), l.from]);
  }
  const reached = new Set(workingPlants(grid, outage));
  const queue = [...reached];
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    for (const n of neighbours.get(next) ?? []) {
      if (!reached.has(n)) {
        reached.add(n);
        queue.push(n);
      }
    }
  }
  return reached;
}

/** The nodes in service that no working plant reaches any more, in the order of the grid. */
export function cutOff(grid: Grid, outage: Outage): string[] {
  const reached = energised(grid, outage);
  const nodesOut = new Set(outage.nodes);
  return grid.nodes.filter((n) => !nodesOut.has(n.id) && !reached.has(n.id)).map((n) => n.id);
}

/**
 * How many paths from the working plants to `city` share no line: the number of lines that must fail before the
 * city is cut off. A maximum flow with every line carrying one unit either way (Menger's theorem), found with
 * shortest augmenting paths; the graph is a dozen lines, so the simple form is enough.
 */
export function independentPaths(grid: Grid, outage: Outage, city: string): number {
  if (outage.nodes.includes(city)) return 0;
  const source = "\u0000source";
  // residual[u][v]: how much more can go from u to v. An undirected line is an arc each way with capacity 1.
  const residual = new Map<string, Map<string, number>>();
  const add = (u: string, v: string, capacity: number): void => {
    const row = residual.get(u) ?? new Map<string, number>();
    row.set(v, (row.get(v) ?? 0) + capacity);
    residual.set(u, row);
    const back = residual.get(v) ?? new Map<string, number>();
    if (!back.has(u)) back.set(u, 0);
    residual.set(v, back);
  };
  for (const l of workingLines(grid, outage)) {
    add(l.from, l.to, 1);
    add(l.to, l.from, 1);
  }
  // Every working plant hangs on one source with room for more than the city could ever take.
  for (const p of workingPlants(grid, outage)) add(source, p, grid.lines.length);

  let flow = 0;
  for (;;) {
    const cameFrom = new Map<string, string>([[source, source]]);
    const queue = [source];
    for (let u = queue.shift(); u !== undefined && !cameFrom.has(city); u = queue.shift()) {
      for (const [v, room] of residual.get(u) ?? []) {
        if (room > 0 && !cameFrom.has(v)) {
          cameFrom.set(v, u);
          queue.push(v);
        }
      }
    }
    if (!cameFrom.has(city)) return flow;
    // Every arc has room of at least 1, so each augmenting path carries exactly one unit.
    for (let v = city; v !== source;) {
      const u = cameFrom.get(v);
      if (u === undefined) throw new Error(`independentPaths: the path to ${city} broke at ${v}`);
      const forward = residual.get(u);
      const backward = residual.get(v);
      if (forward === undefined || backward === undefined) {
        throw new Error(`independentPaths: no residual arc between ${u} and ${v}`);
      }
      forward.set(v, (forward.get(v) ?? 0) - 1);
      backward.set(u, (backward.get(u) ?? 0) + 1);
      v = u;
    }
    flow += 1;
  }
}

/** Every city, with how many independent paths it has under the outage (0: cut off). */
export function cityPaths(grid: Grid, outage: Outage): { city: string; paths: number }[] {
  return grid.nodes
    .filter((n) => n.kind === "city")
    .map((n) => ({ city: n.id, paths: independentPaths(grid, outage, n.id) }));
}

/**
 * Each element out on its own: every line and every plant (ordinary contingencies, a single branch or injection:
 * SO GL art. 3(54), what N-1 is about) and every substation (all its lines at once, a common cause: an exceptional
 * contingency under art. 3(39), which this network survives too). A city going out is the city itself, not
 * something the network could ride through.
 */
export function singleOutages(grid: Grid): Outage[] {
  return [
    ...grid.lines.map((l) => ({ lines: [l.id], nodes: [] })),
    ...grid.nodes.filter((n) => n.kind !== "city").map((n) => ({ lines: [], nodes: [n.id] })),
  ];
}

/** The single outages after which some city has no way to a working plant; empty means the grid is N-1 secure. */
export function n1Failures(grid: Grid): Outage[] {
  return singleOutages(grid).filter((o) => cityPaths(grid, o).some((c) => c.paths === 0));
}

export type ScenarioKey = "n" | "line" | "substation" | "beyond";

export interface Scenario {
  key: ScenarioKey;
  outage: Outage;
}

/**
 * The four pictures of the section, in order: everything in service; one line out; one substation out; and two
 * lines out at once (ice or a storm can take both), which is beyond what N-1 promises and cuts a city off.
 */
export const SCENARIOS: readonly Scenario[] = [
  { key: "n", outage: NO_OUTAGE },
  { key: "line", outage: { lines: ["C2-S4"], nodes: [] } },
  { key: "substation", outage: { lines: [], nodes: ["S3"] } },
  { key: "beyond", outage: { lines: ["C2-S3", "C2-S4"], nodes: [] } },
];

// ---------------------------------------------------------------- drawing

/** The words of one picture: its title and what happened in it; the counts under it come from the graph. */
export interface ScenarioCopy {
  title: string;
  text: string;
}

export interface FiguresCopy {
  scenarios: Record<ScenarioKey, ScenarioCopy>;
  /** "Grad {n}": `{n}` is the city's label */
  city: string;
  /** the noun after the count of paths: "1 put", "2 puta", "5 putova" */
  paths: Forms;
  /** what a city with no path left has */
  noPath: string;
}

const HALF = 9;

/** One line of a picture: in service, out (dashed), or in service but with no power at either end (faded). */
function drawLine(
  line: GridLine,
  nodes: Map<string, GridNode>,
  outage: Outage,
  reached: Set<string>,
): string {
  const from = nodes.get(line.from);
  const to = nodes.get(line.to);
  if (from === undefined || to === undefined) throw new Error(`gridN1: line ${line.id} has an unknown end`);
  const out =
    outage.lines.includes(line.id) || outage.nodes.includes(line.from) || outage.nodes.includes(line.to);
  const state = out ? " out" : reached.has(line.from) && reached.has(line.to) ? "" : " off";
  return `<line class="ln${state}" x1="${String(from.x)}" y1="${String(from.y)}" x2="${String(to.x)}" y2="${String(to.y)}"/>`;
}

/** One node: a square for a plant, a small circle for a substation, a diamond for a city. */
function drawNode(node: GridNode, outage: Outage, reached: Set<string>): string {
  const state = outage.nodes.includes(node.id) ? " out" : reached.has(node.id) ? "" : " off";
  const [x, y] = [String(node.x), String(node.y)];
  const shape =
    node.kind === "substation"
      ? `<circle cx="${x}" cy="${y}" r="6"/>`
      : `<rect x="${String(node.x - HALF)}" y="${String(node.y - HALF)}" width="${String(2 * HALF)}" height="${String(2 * HALF)}"${node.kind === "city" ? ` transform="rotate(45 ${x} ${y})"` : ""}/>`;
  const label = node.label === "" ? "" : `<text x="${x}" y="${y}">${e(node.label)}</text>`;
  return `<g class="nd ${node.kind}${state}">${shape}${label}</g>`;
}

/** The counts under a picture: "Grad 1: 2 puta; Grad 2: 1 put." */
function countsLine(grid: Grid, outage: Outage, copy: FiguresCopy, lang: Lang): string {
  const labels = new Map(grid.nodes.map((n) => [n.id, n.label]));
  return `${cityPaths(grid, outage)
    .map(
      ({ city, paths }) =>
        `${copy.city.replace("{n}", labels.get(city) ?? city)}: ${paths === 0 ? copy.noPath : counted(lang, paths, copy.paths)}`,
    )
    .join("; ")}.`;
}

/**
 * The four pictures of the section, side by side (two by two on a phone). Each SVG is hidden from assistive
 * technology: its caption says the same in words, and only its paragraph reaches the page's Markdown copy.
 * Only line, rect, circle, text and g, and no `style` attribute (see charts.ts).
 */
export function n1Figures(copy: FiguresCopy, lang: Lang, grid: Grid = GRID): string {
  const nodes = new Map(grid.nodes.map((n) => [n.id, n]));
  const figures = SCENARIOS.map(({ key, outage }) => {
    const reached = energised(grid, outage);
    const { title, text } = copy.scenarios[key];
    const svg =
      `<svg viewBox="0 16 240 118" aria-hidden="true" focusable="false">` +
      grid.lines.map((l) => drawLine(l, nodes, outage, reached)).join("") +
      grid.nodes.map((n) => drawNode(n, outage, reached)).join("") +
      `</svg>`;
    const caption = `<p><b>${e(title)}</b> ${e(text)} ${e(countsLine(grid, outage, copy, lang))}</p>`;
    return `<figure class="n1-${key}">${svg}<figcaption>${caption}</figcaption></figure>`;
  });
  return `<div class="n1">${figures.join("")}</div>`;
}
