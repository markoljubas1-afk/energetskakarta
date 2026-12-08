/**
 * Geothermal statistics in the shape `energymap eurostat geothermal-fetch` writes, with Eurostat's real figures
 * of 2026-12-08 for 2023 and 2024 (pipeline/tests/test_eurostat_geothermal.py).
 */
import type { GeothermalStats } from "./geothermalStats";

type Row = [year: number, gwh: number, mw: number, heatTj: number];

const years = (rows: Row[]): GeothermalStats["countries"][string] =>
  rows.map(([year, gwh, mw, heatTj]) => ({
    year,
    gwh,
    mw,
    heatTj,
    generationFlag: null,
    capacityFlag: null,
    heatFlag: null,
  }));

export const SAMPLE_GEOTHERMAL_STATS: GeothermalStats = {
  version: 1,
  source: "Eurostat",
  license: "CC-BY-4.0",
  generation: {
    dataset: "nrg_bal_peh",
    url: "https://ec.europa.eu/eurostat/databrowser/view/nrg_bal_peh/default/table",
    updated: "2026-06-02T23:00:00+02:00",
  },
  capacity: {
    dataset: "nrg_inf_epcrw",
    url: "https://ec.europa.eu/eurostat/databrowser/view/nrg_inf_epcrw/default/table",
    updated: "2026-10-09T23:00:00+02:00",
  },
  heat: {
    dataset: "nrg_bal_c",
    url: "https://ec.europa.eu/eurostat/databrowser/view/nrg_bal_c/default/table",
    updated: "2026-08-27T11:00:00+02:00",
  },
  retrievedAt: "2026-12-08T18:00:00+00:00",
  year: 2024,
  countries: {
    HR: years([
      [2023, 20.6, 10.0, 174.4],
      [2024, 0.0, 10.0, 172.8],
    ]),
    SI: years([
      [2023, 0.0, 0.0, 545.31],
      [2024, 0.0, 0.0, 563.86],
    ]),
    HU: years([
      [2023, 16.0, 3.0, 3575.0],
      [2024, 12.0, 3.0, 3764.0],
    ]),
    RS: years([
      [2023, 0.0, 0.0, 61.13],
      [2024, 0.0, 0.0, 66.534],
    ]),
    BA: years([
      [2023, 0.0, 0.0, 0.0],
      [2024, 0.0, 0.0, 0.0],
    ]),
    ME: years([
      [2023, 0.0, 0.0, 0.0],
      [2024, 0.0, 0.0, 0.0],
    ]),
    IT: years([
      [2023, 5692.194, 771.79, 4515.383],
      [2024, 5674.966, 771.79, 4452.032],
    ]),
    AT: years([
      [2023, 0.005, 0.25, 465.312],
      [2024, 0.0, 0.25, 559.299],
    ]),
    AL: years([
      [2023, 0.0, 0.0, 0.0],
      [2024, 0.0, 0.0, 0.0],
    ]),
    XK: years([
      [2023, 0.0, 0.0, 0.0],
      [2024, 0.0, 0.0, 0.0],
    ]),
  },
  behind: [],
  flagLabels: {},
};
