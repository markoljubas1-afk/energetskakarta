/** An invented geothermal document for tests: figures are made up, the shape is the pipeline's. */
import type { Geothermal } from "./geothermal";
import type { Stats } from "./stats";

export const SAMPLE_GEOTHERMAL: Geothermal = {
  version: 1,
  generatedAt: "2026-11-15T09:00:00+00:00",
  sitesReviewed: "2026-11-15",
  sites: [
    {
      id: "velika-1",
      name: "Velika 1",
      place: "Velika Ciglena",
      lon: 16.88,
      lat: 45.87,
      kind: "power",
      status: "operating",
      electricMw: 16.5,
      uses: ["electricity"],
      sources: ["https://a"],
    },
    {
      id: "legrad-1",
      name: "Legrad 1",
      place: "Legrad",
      lon: 16.85,
      lat: 46.3,
      kind: "power",
      status: "project",
      electricMw: 98,
      uses: ["electricity"],
      sources: ["https://b"],
    },
    {
      id: "topusko",
      name: "Topusko",
      place: "Topusko",
      lon: 15.97,
      lat: 45.3,
      kind: "heat",
      status: "operating",
      temperatureC: 65,
      uses: ["heating", "spa"],
      sources: ["https://c"],
    },
    {
      id: "osijek",
      name: "Osijek",
      place: "Osijek",
      lon: 18.69,
      lat: 45.55,
      kind: "heat",
      status: "potential_confirmed",
      uses: ["heating"],
      sources: ["https://d"],
    },
    {
      id: "kutina",
      name: "Kutina",
      place: "Kutina",
      lon: 16.78,
      lat: 45.48,
      kind: "heat",
      status: "local_project",
      uses: ["heating"],
      sources: ["https://e"],
    },
  ],
  heatFlow: {
    source: "GHFDB",
    url: "https://doi.org/x",
    license: "CC-BY-4.0",
    cellDeg: 0.1,
    radiusKm: 75,
    minPoints: 3,
    points: 40,
    cells: [[16.05, 45.85, 92, 5]],
  },
};

/**
 * The build's totals with the geothermal plants of the live build of 2026-11-30 (real figures, OpenStreetMap
 * and GEM records), Austria's hydro as a country with plants but none geothermal, and Croatia's records,
 * which the curated sites stand for.
 */
export const SAMPLE_PLANT_STATS: Stats = {
  version: 1,
  voltageClasses: [],
  note: "",
  plants: {
    HR: {
      geothermal: {
        construction: { capacityMw: 20, count: 2, withCapacity: 1 },
        operating: { capacityMw: 36.1, count: 2, withCapacity: 2 },
        planned: { capacityMw: 118, count: 4, withCapacity: 3 },
      },
    },
    HU: {
      geothermal: {
        operating: { capacityMw: 6.1, count: 2, withCapacity: 2 },
        planned: { capacityMw: 50, count: 1, withCapacity: 1 },
      },
    },
    IT: { geothermal: { operating: { capacityMw: 914, count: 35, withCapacity: 31 } } },
    SI: { geothermal: { operating: { capacityMw: 0, count: 1, withCapacity: 0 } } },
    AT: { hydro: { operating: { capacityMw: 9000, count: 300, withCapacity: 290 } } },
  },
  substations: {},
  lineKm: {},
};
