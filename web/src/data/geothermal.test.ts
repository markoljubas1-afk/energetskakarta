import { describe, expect, it } from "vitest";

import { defined } from "../test/defined";
import { activeSteps, CASCADE, geothermalFeatures, heatAt, heatLevel, mapPlants, totals } from "./geothermal";
import { SAMPLE_GEOTHERMAL, SAMPLE_PLANT_STATS } from "./geothermal.fixture";

const DOC = SAMPLE_GEOTHERMAL;

describe("geothermal", () => {
  it("counts the map's geothermal plants by country, outside Croatia and only where there are any", () => {
    const rows = mapPlants(SAMPLE_PLANT_STATS);
    // Croatia's records are left to the curated sites; Austria has plants, but none geothermal
    expect(rows.map((row) => row.country)).toEqual(["IT", "HU", "SI"]);
    expect(rows[0]).toEqual({
      country: "IT",
      operating: 35,
      operatingMw: 914,
      operatingWithCapacity: 31,
      coming: 0,
      comingMw: 0,
      comingWithCapacity: 0,
    });
    expect(rows[1] && [rows[1].operatingMw, rows[1].coming, rows[1].comingMw]).toEqual([6.1, 1, 50]);
    // Slovenia's one plant has no capacity: it is there, and says so, rather than 0 MW
    expect(rows[2] && [rows[2].operating, rows[2].operatingWithCapacity]).toEqual([1, 0]);
    expect(mapPlants({ ...SAMPLE_PLANT_STATS, plants: { HR: SAMPLE_PLANT_STATS.plants.HR ?? {} } })).toEqual(
      [],
    );
  });

  it("adds up what runs today and what is coming", () => {
    expect(totals(DOC)).toEqual({
      operatingMw: 16.5,
      stoppedMw: 0,
      plannedMw: 98,
      heatSites: 1,
      confirmed: 1,
      developing: 1,
    });
  });

  it("turns cells into squares around their centre and sites into points", () => {
    const fc = geothermalFeatures(DOC);
    const cell = fc.features.find((f) => f.geometry.type === "Polygon");
    expect(cell?.properties).toEqual({ q: 92, n: 5 });
    expect(cell?.geometry.type === "Polygon" && cell.geometry.coordinates[0]?.[0]).toEqual([16, 45.8]);
    expect(fc.features.filter((f) => f.geometry.type === "Point").map((f) => f.id)).toEqual(
      DOC.sites.map((s) => s.id),
    );
  });

  it("finds the heat flow of the cell a place is in, and nothing outside the grid", () => {
    // the fixture's one cell is centred on 16.05, 45.85: anywhere inside it, its corner included
    expect(heatAt(DOC, 16.01, 45.81)).toEqual({ q: 92, points: 5 });
    expect(heatAt(DOC, 16.0999, 45.8999)).toEqual({ q: 92, points: 5 });
    expect(heatAt(DOC, 16.11, 45.85)).toBeNull();
    expect(heatAt({ ...DOC, heatFlow: null }, 16.05, 45.85)).toBeNull();
  });

  it("names a heat flow by the bounds of the map's colours", () => {
    expect([40, 60, 80, 92, 120].map(heatLevel)).toEqual(["low", "usual", "high", "high", "veryHigh"]);
  });

  it("no longer counts a stopped plant as today's electricity, but keeps its MW apart", () => {
    const stopped = {
      ...DOC,
      sites: DOC.sites.map((site) => ({ ...site, status: site.id === "velika-1" ? "stopped" : site.status })),
    } as typeof DOC;
    expect(totals(stopped)).toMatchObject({ operatingMw: 0, stoppedMw: 16.5, plannedMw: 98 });
  });

  it("works without a heat-flow grid", () => {
    expect(geothermalFeatures({ ...DOC, heatFlow: null }).features).toHaveLength(DOC.sites.length);
  });

  it("marks the cascade steps a site really uses", () => {
    const topusko = defined(DOC.sites[2]);
    expect([...activeSteps(topusko)].sort()).toEqual(["heating", "return", "spa", "well"]);
    expect(CASCADE.map((s) => s.use)).toEqual([
      "well",
      "electricity",
      "heating",
      "greenhouses",
      "spa",
      "return",
    ]);
  });
});
