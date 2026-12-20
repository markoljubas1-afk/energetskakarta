import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  balance,
  balances,
  flowCountries,
  flowOverlay,
  GasFlowsSchema,
  type GasFlows,
} from "../data/gasFlows";
import { createI18n } from "../i18n";
import { gasFlowCardText, gasUseCardText } from "../share/gasFlowCard";
import { renderWithI18n } from "../test/render";
import { GasFlowBar } from "./GasFlowBar";
import { drawing, frame } from "./gasSankey";

type Point = GasFlows["countries"][string]["points"][number];

/** A point with its flow in GWh on each of three gas days; null: not reported. */
const point = (
  key: string,
  label: string,
  direction: "entry" | "exit",
  gwh: (number | null)[],
  neighbour: string | null = null,
): Point => ({
  key,
  label,
  kind: GasFlowsSchema.shape.countries.in.valueType.shape.points.element.shape.kind.parse(
    ["LNG", "PRD", "UGS", "ITP", "FNC", "DIS"].find((kind) => key.startsWith(kind)) ?? "OTHER",
  ),
  direction,
  neighbour,
  kwhPerDay: gwh.map((value) => (value === null ? null : value * 1e6)),
  status: gwh.map((value) => (value === null ? null : "P")),
});

/** Croatia's system as ENTSOG had it on 17 November 2026 (figures of the live answer, rounded). */
const FLOWS: GasFlows = {
  version: 1,
  generatedAt: "2026-11-19T10:00:00+00:00",
  source: "ENTSOG Transparency Platform",
  sourceUrl: "https://transparency.entsog.eu/",
  unit: "kWh/d",
  days: ["2026-11-16", "2026-11-17", "2026-11-18"],
  countries: {
    HR: {
      operatorKey: "HR-TSO-0001",
      operator: "Plinacro Ltd",
      points: [
        point("LNG-00032", "Croatia LNG", "entry", [98.7, 98.4, null]),
        point("PRD-00197", "Production (HR)", "entry", [19.4, 19.5, null]),
        point("UGS-00028", "UGS Croatia", "entry", [17.5, 3.3, null]),
        point("UGS-00028", "UGS Croatia", "exit", [0, 0, null]),
        point("ITP-00042", "Rogatec", "entry", [0, 0, null], "SI"),
        point("ITP-00042", "Rogatec", "exit", [24.9, 25.3, null], "SI"),
        point("ITP-00011", "Dravaszerdahely", "exit", [24.3, 26.3, null], "HU"),
        point("FNC-00018", "Final Consumers and Distribution (HR)", "exit", [83.1, 71.9, null]),
      ],
    },
  },
  missing: [],
  borders: [],
};

/** The same document with every point of Croatia's system passed through `change`. */
function changed(change: (each: Point) => Point): GasFlows {
  const system = FLOWS.countries.HR;
  if (!system) throw new Error("the fixture has no Croatia");
  return { ...FLOWS, countries: { HR: { ...system, points: system.points.map(change) } } };
}

const ready = (flows: GasFlows) => ({ status: "ready", value: { kind: "ready", flows } }) as const;

describe("a country's gas balance", () => {
  it("is of the last day every point reported, with both sides added up", () => {
    const day = balance(FLOWS, "HR");
    // the 18th is not reported yet
    expect(day?.day).toBe("2026-11-17");
    expect(day?.operator).toBe("Plinacro Ltd");
    expect(day?.provisional).toBe(true);
    expect((day?.enteredKwh ?? 0) / 1e6).toBeCloseTo(121.2, 6);
    expect((day?.leftKwh ?? 0) / 1e6).toBeCloseTo(123.5, 6);
    expect((day?.consumersKwh ?? 0) / 1e6).toBeCloseTo(71.9, 6);
    // largest first; the border point nothing came through is kept, with a zero
    expect(day?.entries.map((row) => row.key)).toEqual(["LNG-00032", "PRD-00197", "UGS-00028", "ITP-00042"]);
    expect(day?.entries[0]?.share).toBeCloseTo(98.4 / 121.2, 6);
    expect(day?.entries[3]).toMatchObject({ kwh: 0, share: 0, neighbour: "SI" });
    expect(day?.exits.map((row) => row.key)).toEqual(["FNC-00018", "ITP-00011", "ITP-00042", "UGS-00028"]);
  });

  it("skips a day one point did not report, and is nothing without a complete day", () => {
    const gap: GasFlows = changed((each) =>
      each.key === "PRD-00197" ? { ...each, kwhPerDay: [19.4e6, null, null] } : each,
    );
    expect(balance(gap, "HR")?.day).toBe("2026-11-16");
    const none: GasFlows = changed((each) => ({ ...each, kwhPerDay: [null, null, null] }));
    expect(balance(none, "HR")).toBeNull();
    expect(balance(FLOWS, "SI")).toBeNull();
    expect(flowCountries(FLOWS, ["SI", "HR", "HU"])).toEqual(["HR"]);
  });
});

describe("the picture of where the gas came in", () => {
  it("shows the three largest entries as parts of what entered, and what went to customers", () => {
    const day = balance(FLOWS, "HR");
    if (!day) throw new Error("no balance");
    const text = gasFlowCardText(day, createI18n("hr"));
    expect(text.title).toBe("GridAtlas: odakle je plin ušao");
    expect(text.subtitle).toBe("Hrvatska · plinski dan 17. studenoga 2026. · privremeni podaci");
    expect(text.figures).toEqual([
      {
        value: "81",
        unit: "%",
        label: "LNG terminal",
        note: "98,4 GWh od 121,2 GWh ušlih u transportni sustav",
      },
      { value: "16", unit: "%", label: "domaća polja", note: "19,5 GWh" },
      { value: "3", unit: "%", label: "iz skladišta", note: "3,3 GWh" },
    ]);
    expect(text.footer).toBe(
      "Kupcima u zemlji isporučeno 71,9 GWh · Izvor: ENTSOG Transparency Platform · gridatlas.eu",
    );
    const english = gasFlowCardText(day, createI18n("en"));
    expect(english.figures.map((figure) => figure.label)).toEqual([
      "LNG terminal",
      "the country's own fields",
      "from storage",
    ]);
    expect(english.footer).toContain("ENTSOG Transparency Platform");
  });

  it("names a border point with the country across the border, and leaves out what did not flow", () => {
    const imported: GasFlows = changed((each) =>
      each.key === "ITP-00042" && each.direction === "entry"
        ? { ...each, kwhPerDay: [0, 30e6, null], status: [null, "C", null] }
        : each.key === "UGS-00028" && each.direction === "entry"
          ? { ...each, kwhPerDay: [0, 0, null] }
          : each,
    );
    const day = balance(imported, "HR");
    if (!day) throw new Error("no balance");
    const labels = gasFlowCardText(day, createI18n("hr")).figures.map((figure) => figure.label);
    expect(labels).toEqual(["LNG terminal", "Rogatec (Slovenija)", "domaća polja"]);
  });
});

describe("the gas flow bar", () => {
  it("lists what entered and what left, each with its part, and says what the figures are not", () => {
    renderWithI18n(<GasFlowBar data={ready(FLOWS)} onClose={vi.fn()} />);
    const bar = screen.getByRole("region", {
      name: "Plin, Hrvatska: što je ušlo u sustav i kamo je otišlo",
    });
    expect(bar).toHaveTextContent(
      "Plinski dan 17. studenoga 2026., privremeni podaci operatora (Plinacro Ltd).",
    );
    const entered = within(bar).getByRole("list", { name: "Ušlo u transportni sustav: 121,2 GWh" });
    expect(
      within(entered)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "LNG terminal98,4 GWh · 81 %",
      "domaća polja19,5 GWh · 16 %",
      "iz skladišta3,3 GWh · 3 %",
      "Rogatec (Slovenija)0 GWh · 0 %",
    ]);
    const left = within(bar).getByRole("list", { name: "Izašlo iz transportnog sustava: 123,5 GWh" });
    expect(
      within(left)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "kupci i distribucija u zemlji71,9 GWh · 58 %",
      "Dravaszerdahely (Mađarska)26,3 GWh · 21 %",
      "Rogatec (Slovenija)25,3 GWh · 20 %",
      "u skladište0 GWh · 0 %",
    ]);
    expect(bar).toHaveTextContent("Ulaz nije potrošnja");
    expect(within(bar).getByRole("link", { name: "ENTSOG Transparency Platform" })).toHaveAttribute(
      "href",
      "https://transparency.entsog.eu/",
    );
  });

  it("lets a border crossing's row light its arrow on the map and open its card", () => {
    const onCrossing = vi.fn();
    const onPickCrossing = vi.fn();
    const withBorder: GasFlows = {
      ...FLOWS,
      borders: [
        {
          id: "rogatec",
          label: "Rogatec",
          country: "HR",
          neighbour: "SI",
          operator: "Plinacro Ltd",
          points: ["ITP-00042"],
          place: {
            lon: 15.75,
            lat: 46.21,
            source: "openstreetmap",
            sourceId: "way/1",
            license: "ODbL-1.0",
            retrievedAt: "2026-11-27",
            what: "where the pipeline crosses the border",
          },
          inside: [15.75, 46.1],
          netKwhPerDay: [-24.9e6, -25.3e6, null],
          status: ["P", "P", null],
        },
      ],
    };
    renderWithI18n(
      <GasFlowBar
        data={ready(withBorder)}
        onClose={vi.fn()}
        onCrossing={onCrossing}
        onPickCrossing={onPickCrossing}
      />,
    );
    // both of Rogatec's rows are the crossing; Dravaszerdahely is not drawn on the map here, so stays text
    const rows = screen.getAllByRole("button", { name: /Rogatec \(Slovenija\)/ });
    expect(rows).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Dravaszerdahely/ })).toBeNull();
    const [row] = rows;
    if (!row) throw new Error("no row");
    fireEvent.mouseEnter(row);
    expect(onCrossing).toHaveBeenLastCalledWith("rogatec");
    fireEvent.mouseLeave(row);
    expect(onCrossing).toHaveBeenLastCalledWith(null);
    fireEvent.click(row);
    expect(onPickCrossing).toHaveBeenCalledWith("rogatec");
  });

  it("shows nothing while there is nothing to show", () => {
    const { container } = renderWithI18n(<GasFlowBar data={null} onClose={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
    renderWithI18n(<GasFlowBar data={{ status: "ready", value: { kind: "none" } }} onClose={vi.fn()} />);
    expect(screen.queryByRole("region")).toBeNull();
  });
});

describe("the diagram between the two lists", () => {
  it("is drawn to one scale for the whole period, with a band for every point that flowed", () => {
    const days = balances(FLOWS, "HR");
    expect(days.map((day) => day.day)).toEqual(["2026-11-16", "2026-11-17"]);
    const shape = frame(days);
    if (!shape) throw new Error("no frame");
    // the largest side of the period is what entered on the 16th: 135.6 GWh is the trunk at its full height
    expect(shape.scale * 135.6e6).toBeCloseTo(110, 6);
    expect(shape.entries.map((slot) => slot.id)).toEqual([
      "LNG-00032-entry",
      "PRD-00197-entry",
      "UGS-00028-entry",
      "ITP-00042-entry",
    ]);
    // the LNG terminal's band is thicker than a label, so its room is as high as its largest day
    expect(shape.entries[0]?.height).toBeCloseTo(98.7e6 * shape.scale + 8, 6);
    expect(shape.entries[3]?.height).toBe(46);
    const [first, second] = days;
    if (!first || !second) throw new Error("no days");
    const picture = drawing(second, shape);
    // nothing came in at Rogatec and nothing went into storage: no band for either
    expect(picture.entries.map((band) => band.id)).toEqual([
      "LNG-00032-entry",
      "PRD-00197-entry",
      "UGS-00028-entry",
    ]);
    expect(picture.exits.map((band) => band.id)).toEqual([
      "FNC-00018-exit",
      "ITP-00011-exit",
      "ITP-00042-exit",
    ]);
    // the trunk is as high as the larger side of the day: 123.5 GWh left
    expect(picture.trunk.height).toBeCloseTo(123.5e6 * shape.scale, 0);
    // and smaller than the day before, when more entered
    expect(drawing(first, shape).trunk.height).toBeGreaterThan(picture.trunk.height);
    expect(frame([])).toBeNull();
  });
});

describe("the system's points on the map", () => {
  const place = (lon: number, lat: number, way: number) => ({
    lon,
    lat,
    source: "openstreetmap",
    sourceId: `way/${String(way)}`,
    license: "ODbL-1.0",
    retrievedAt: "2026-11-18",
    what: "the end of the pipeline",
  });
  const placed = changed((each) =>
    each.key === "LNG-00032"
      ? { ...each, place: place(14.534393, 45.199449, 1042656312) }
      : each.key === "ITP-00042"
        ? { ...each, place: place(15.7516, 46.209509, 854206570) }
        : each,
  );
  const name = (row: { key: string; direction: string }) => `${row.key} ${row.direction}`;

  it("are the points with a place, each with the larger of its two directions on the chosen day", () => {
    expect(GasFlowsSchema.safeParse(placed).success).toBe(true);
    const points = flowOverlay(placed, "HR", "2026-11-17", name).features;
    expect(points.map((each) => each.properties)).toEqual([
      { key: "LNG-00032", kwh: 98.4 * 1e6, direction: "entry", text: "LNG-00032 entry" },
      // nothing came in at Rogatec that day and 25.3 GWh left: the exit is the one shown
      { key: "ITP-00042", kwh: 25.3 * 1e6, direction: "exit", text: "ITP-00042 exit" },
    ]);
    expect(points[0]?.geometry.coordinates).toEqual([14.534393, 45.199449]);
    // the day before, the terminal sent more
    expect(flowOverlay(placed, "HR", "2026-11-16", name).features[0]?.properties.kwh).toBe(98.7 * 1e6);
  });

  it("are none on a day without a balance, and none without a place", () => {
    expect(flowOverlay(placed, "HR", "2026-11-18", name).features).toEqual([]);
    expect(flowOverlay(placed, "HR", "2026-01-01", name).features).toEqual([]);
    expect(flowOverlay(FLOWS, "HR", "2026-11-17", name).features).toEqual([]);
    expect(flowOverlay(placed, "SI", "2026-11-17", name).features).toEqual([]);
  });

  it("follow the day the bar shows", () => {
    const onDay = vi.fn();
    renderWithI18n(<GasFlowBar data={ready(FLOWS)} onClose={vi.fn()} onDay={onDay} />);
    expect(onDay).toHaveBeenLastCalledWith("2026-11-17", "HR");
    fireEvent.change(screen.getByRole("slider", { name: "Plinski dan" }), { target: { value: "0" } });
    expect(onDay).toHaveBeenLastCalledWith("2026-11-16", "HR");
  });
});

describe("the days of the gas flow bar", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("lets the reader go back a day, and the whole bar follows", () => {
    renderWithI18n(<GasFlowBar data={ready(FLOWS)} onClose={vi.fn()} />);
    const bar = screen.getByRole("region");
    const slider = within(bar).getByRole("slider", { name: "Plinski dan" });
    expect(slider).toHaveValue("1");
    fireEvent.change(slider, { target: { value: "0" } });
    expect(bar).toHaveTextContent("Plinski dan 16. studenoga 2026.");
    const entered = within(bar).getByRole("list", { name: "Ušlo u transportni sustav: 135,6 GWh" });
    expect(within(entered).getAllByRole("listitem")[2]).toHaveTextContent("iz skladišta17,5 GWh · 13 %");
  });

  it("plays the days from the first to the last and stops there", () => {
    vi.useFakeTimers();
    renderWithI18n(<GasFlowBar data={ready(FLOWS)} onClose={vi.fn()} />);
    const bar = screen.getByRole("region");
    fireEvent.click(within(bar).getByRole("button", { name: "Pusti sve dane redom (2)" }));
    expect(bar).toHaveTextContent("Plinski dan 16. studenoga 2026.");
    expect(within(bar).getByRole("button", { name: "Zaustavi" })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(bar).toHaveTextContent("Plinski dan 17. studenoga 2026.");
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(within(bar).getByRole("button", { name: "Pusti sve dane redom (2)" })).toBeInTheDocument();
  });

  it("has no slider when the data has one day only", () => {
    const one: GasFlows = {
      ...changed((each) => ({ ...each, kwhPerDay: each.kwhPerDay.slice(1), status: each.status.slice(1) })),
      days: FLOWS.days.slice(1),
    };
    renderWithI18n(<GasFlowBar data={ready(one)} onClose={vi.fn()} />);
    expect(screen.getByRole("region")).toHaveTextContent("Plinski dan 17. studenoga 2026.");
    expect(screen.queryByRole("slider")).toBeNull();
  });
});

/** Nine gas days of deliveries to consumers: 80 GWh on each of the first eight, then `last`. */
function deliveries(last: number): GasFlows {
  const days = Array.from({ length: 9 }, (_, at) => `2026-11-${String(9 + at).padStart(2, "0")}`);
  const series = (gwh: number[]): Point["kwhPerDay"] => gwh.map((value) => value * 1e6);
  return {
    ...FLOWS,
    days,
    countries: {
      HR: {
        operatorKey: "HR-TSO-0001",
        operator: "Plinacro Ltd",
        points: [
          {
            ...point("LNG-00032", "Croatia LNG", "entry", []),
            kwhPerDay: series(days.map(() => 100)),
            status: days.map(() => "C"),
          },
          {
            ...point("FNC-00018", "Final Consumers and Distribution (HR)", "exit", []),
            kwhPerDay: series([...days.slice(1).map(() => 80), last]),
            status: days.map(() => "C"),
          },
        ],
      },
    },
  };
}

describe("the day's deliveries against the seven days before", () => {
  it("is said in the bar and drawn on its own picture", () => {
    const flows = deliveries(100);
    const day = balance(flows, "HR");
    if (!day) throw new Error("no balance");
    expect((day.usualConsumersKwh ?? 0) / 1e6).toBeCloseTo(80, 6);
    renderWithI18n(<GasFlowBar data={ready(flows)} onClose={vi.fn()} />);
    expect(screen.getByRole("region")).toHaveTextContent(
      "Kupcima i distribuciji u zemlji isporučeno je 100 GWh: 25 % više od prosjeka prethodnih sedam plinskih dana (80 GWh).",
    );
    const text = gasUseCardText(day, createI18n("hr"));
    expect(text?.title).toBe("GridAtlas: plin isporučen kupcima");
    expect(text?.subtitle).toBe("Hrvatska · plinski dan 17. studenoga 2026.");
    expect(text?.figures).toEqual([
      {
        // on the picture the decimal stays, as in every figure beside it
        value: "100,0",
        unit: "GWh",
        label: "isporučeno kupcima i distribuciji u zemlji",
        note: "izlaz iz transportnog sustava (Plinacro Ltd)",
      },
      {
        value: "+25",
        unit: "%",
        label: "prema prosjeku prethodnih sedam dana",
        note: "prosjek tih dana: 80,0 GWh na dan",
      },
    ]);
    expect(text?.footer).toBe("Izvor: ENTSOG Transparency Platform · gridatlas.eu");
  });

  it("says less when less was delivered, and the same when nothing changed", () => {
    const { unmount } = renderWithI18n(<GasFlowBar data={ready(deliveries(60))} onClose={vi.fn()} />);
    expect(screen.getByRole("region")).toHaveTextContent("60 GWh: 25 % manje od prosjeka");
    unmount();
    renderWithI18n(<GasFlowBar data={ready(deliveries(80))} onClose={vi.fn()} />);
    expect(screen.getByRole("region")).toHaveTextContent(
      "isporučeno je 80 GWh, koliko i u prosjeku prethodnih sedam plinskih dana.",
    );
  });

  it("is left out when the seven days before are not all in the data", () => {
    // the first fixture has three days only
    const day = balance(FLOWS, "HR");
    if (!day) throw new Error("no balance");
    expect(day.usualConsumersKwh).toBeNull();
    expect(gasUseCardText(day, createI18n("hr"))?.figures).toHaveLength(1);
    renderWithI18n(<GasFlowBar data={ready(FLOWS)} onClose={vi.fn()} />);
    expect(screen.getByRole("region")).not.toHaveTextContent("prosjeka prethodnih sedam");
    // and a day in between without a figure breaks the comparison too
    const holed = deliveries(100);
    const consumers = holed.countries.HR?.points[1];
    if (!consumers) throw new Error("no consumers");
    consumers.kwhPerDay[4] = null;
    expect(balance(holed, "HR")?.usualConsumersKwh ?? null).toBeNull();
  });
});

describe("a second country in the gas flow bar", () => {
  /** Hungary as FGSZ reports it: two storage points, distribution and direct customers apart, blending. */
  const TWO: GasFlows = {
    ...FLOWS,
    countries: {
      ...FLOWS.countries,
      HU: {
        operatorKey: "HU-TSO-0001",
        operator: "FGSZ",
        points: [
          point("ITP-10013", "Kiskundorozsma-2 (HU) / Horgos (RS)", "entry", [240, 246.3, null], "RS"),
          point("UGS-00020", "UGS-1-Aggregated Storage (HU)", "entry", [30, 32, null]),
          point("UGS-00021", "UGS-2-SZOREG (HU)", "entry", [0, 0, null]),
          point("DIS-00196", "Aggregated Distribution (HU)", "exit", [230, 235.3, null]),
          point("FNC-00200", "Aggregated Final Consumers (HU)", "exit", [50, 49.8, null]),
          point("PRD-00235", "Exit for Blending (HU)", "exit", [40, 43.7, null]),
        ],
      },
    },
  };

  it("lets the reader pick the country, and names twin points by the platform's own names", () => {
    const onDay = vi.fn();
    renderWithI18n(<GasFlowBar data={ready(TWO)} onClose={vi.fn()} onDay={onDay} />);
    // Croatia first: it is the country the bar opens on
    expect(screen.getByRole("region")).toHaveAccessibleName(
      "Plin, Hrvatska: što je ušlo u sustav i kamo je otišlo",
    );
    expect(onDay).toHaveBeenLastCalledWith("2026-11-17", "HR");
    fireEvent.change(screen.getByRole("combobox", { name: "Zemlja" }), { target: { value: "HU" } });
    const bar = screen.getByRole("region", { name: "Plin, Mađarska: što je ušlo u sustav i kamo je otišlo" });
    expect(onDay).toHaveBeenLastCalledWith("2026-11-17", "HU");
    const entered = within(bar).getByRole("list", { name: "Ušlo u transportni sustav: 278,3 GWh" });
    expect(within(entered).getAllByRole("listitem")[1]).toHaveTextContent(
      "iz skladišta (UGS-1-Aggregated Storage (HU))32 GWh · 11 %",
    );
    const left = within(bar).getByRole("list", { name: "Izašlo iz transportnog sustava: 328,8 GWh" });
    const names = within(left)
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(names[0]).toContain("kupci i distribucija u zemlji (Aggregated Distribution (HU))");
    expect(names[1]).toContain("kupci i distribucija u zemlji (Aggregated Final Consumers (HU))");
    // gas that leaves at a production point is not "the country's own fields"
    expect(names[2]).toContain("Exit for Blending (HU)");
    // distribution and direct customers together are what was delivered: 235.3 + 49.8
    expect(balance(TWO, "HU")?.consumersKwh).toBeCloseTo(285.1e6, 0);
  });

  it("has no country choice when one operator is all the data has", () => {
    renderWithI18n(<GasFlowBar data={ready(FLOWS)} onClose={vi.fn()} />);
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});

describe("GasFlowBar inside the gas card", () => {
  it("gives its title as a sub-heading and leaves closing to the card", () => {
    renderWithI18n(<GasFlowBar data={ready(FLOWS)} onClose={vi.fn()} embedded />);
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "Plin, Hrvatska: što je ušlo u sustav i kamo je otišlo",
      }),
    ).toBeVisible();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zatvori sloj plina" })).toBeNull();
  });
});
