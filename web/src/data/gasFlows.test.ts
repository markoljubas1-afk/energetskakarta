import { describe, expect, it } from "vitest";

import {
  borderFlows,
  borderOverlay,
  crossingHistory,
  flowOverlay,
  GasFlowsSchema,
  latestBorderDay,
  type GasBorder,
  type GasFlows,
} from "./gasFlows";

const PLACE = {
  lon: 15.7516,
  lat: 46.209509,
  source: "openstreetmap",
  sourceId: "way/854206570",
  license: "ODbL-1.0",
  retrievedAt: "2026-11-27",
  what: "where the pipeline crosses the border",
};

const border = (id: string, net: (number | null)[], over: Partial<GasBorder> = {}): GasBorder => ({
  id,
  label: id,
  country: "HR",
  neighbour: "SI",
  operator: "Plinacro Ltd",
  points: ["ITP-00042"],
  place: PLACE,
  // due south of the crossing: Croatia's side of the pipeline
  inside: [15.7516, 46.1],
  netKwhPerDay: net,
  status: net.map((value) => (value === null ? null : "P")),
  ...over,
});

const FLOWS: GasFlows = GasFlowsSchema.parse({
  version: 1,
  generatedAt: "2026-11-27T02:00:00+00:00",
  source: "ENTSOG Transparency Platform",
  sourceUrl: "https://transparency.entsog.eu/",
  unit: "kWh/d",
  days: ["2026-11-24", "2026-11-25", "2026-11-26"],
  countries: {
    HR: {
      operatorKey: "HR-TSO-0001",
      operator: "Plinacro Ltd",
      points: [
        {
          key: "LNG-00032",
          label: "Croatia LNG",
          kind: "LNG",
          direction: "entry",
          neighbour: null,
          kwhPerDay: [1e8, 1e8, 1e8],
          status: ["P", "P", "P"],
          place: { ...PLACE, lon: 14.53, lat: 45.2 },
        },
        {
          key: "ITP-00042",
          label: "Rogatec",
          kind: "ITP",
          direction: "exit",
          neighbour: "SI",
          kwhPerDay: [25e6, 25e6, 25e6],
          status: ["P", "P", "P"],
          place: PLACE,
        },
      ],
    },
  },
  missing: [],
  borders: [
    border("rogatec", [-25e6, -24e6, null]),
    border("murfeld", [16e6, 0, null], { country: "SI", neighbour: "AT", status: ["C", "C", null] }),
  ],
});

describe("gas across the borders", () => {
  it("reads a document written before the borders were", () => {
    const older: Partial<GasFlows> = { ...FLOWS };
    delete older.borders;
    expect(GasFlowsSchema.parse(older).borders).toEqual([]);
  });

  it("turns the net figure into which way the gas went, largest first", () => {
    const flows = borderFlows(FLOWS, "2026-11-24");
    expect(flows.map((flow) => [flow.border.id, flow.from, flow.to, flow.kwh, flow.provisional])).toEqual([
      // out of Croatia: into Slovenia
      ["rogatec", "HR", "SI", 25e6, true],
      ["murfeld", "AT", "SI", 16e6, false],
    ]);
    // nothing went across: still shown, as zero, between the border's own two
    expect(borderFlows(FLOWS, "2026-11-25").find((flow) => flow.border.id === "murfeld")).toMatchObject({
      kwh: 0,
      from: "AT",
      to: "SI",
    });
    // a day without a figure is left out, not drawn as zero; a day not in the data has nothing
    expect(borderFlows(FLOWS, "2026-11-26")).toEqual([]);
    expect(borderFlows(FLOWS, "2026-01-01")).toEqual([]);
    expect(latestBorderDay(FLOWS)).toBe("2026-11-25");
    expect(latestBorderDay({ ...FLOWS, borders: [] })).toBeNull();
  });

  it("puts each crossing at the border, pointing along the pipeline the way the gas went", () => {
    const features = borderOverlay(FLOWS, "2026-11-24", (flow) => `${flow.from}→${flow.to}`).features;
    const rogatec = features.find((feature) => feature.properties.id === "rogatec");
    expect(rogatec?.geometry).toEqual({ type: "Point", coordinates: [PLACE.lon, PLACE.lat] });
    // Croatia's side is south: gas going out of Croatia goes north
    expect(rogatec?.properties).toEqual({
      id: "rogatec",
      kwh: 25e6,
      east: 0,
      north: 1,
      name: "rogatec",
      detail: "HR→SI",
    });
    // into Slovenia, that is south here: the direction turns round
    const murfeld = features.find((feature) => feature.properties.id === "murfeld");
    expect(murfeld?.properties.north).toBe(-1);
  });

  it("keeps a crossing with nothing across, pointing into the border's own country", () => {
    const murfeld = borderOverlay(FLOWS, "2026-11-25", () => "").features.find(
      (feature) => feature.properties.id === "murfeld",
    );
    // the border's own country (Slovenia) is south of the crossing here
    expect(murfeld?.properties).toMatchObject({ kwh: 0, north: -1 });
  });

  it("tells a crossing's days, and what went each way in all, leaving a day without a figure as such", () => {
    const rogatec = crossingHistory(FLOWS, "rogatec");
    expect(rogatec?.days).toEqual([
      { day: "2026-11-24", kwh: -25e6 },
      { day: "2026-11-25", kwh: -24e6 },
      { day: "2026-11-26", kwh: null },
    ]);
    expect(rogatec).toMatchObject({ intoCountry: 0, intoNeighbour: 49e6 });
    expect(crossingHistory(FLOWS, "murfeld")).toMatchObject({ intoCountry: 16e6, intoNeighbour: 0 });
    expect(crossingHistory(FLOWS, "nowhere")).toBeNull();
  });

  it("leaves the circle off a border point, which has its arrow", () => {
    const keys = flowOverlay(FLOWS, "HR", "2026-11-24", () => "").features.map((f) => f.properties.key);
    expect(keys).toEqual(["LNG-00032"]);
  });
});
