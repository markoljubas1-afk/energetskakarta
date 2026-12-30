/** Two counties and the city that is one, as the pipeline writes them; made up for tests. */
export const SAMPLE_COUNTIES = {
  version: 1,
  license: "ODbL-1.0",
  bordersRetrievedAt: "2026-12-30T08:00:00Z",
  plantFields: [
    "id",
    "name",
    "nameHr",
    "technology",
    "capacityMw",
    "status",
    "plannedPhase",
    "year",
    "approximate",
  ],
  counties: [
    {
      code: "HR-13",
      name: "Zadarska županija",
      plants: [
        ["osm:way/1", "RHE Velebit", null, "pumped_storage", 276, "operating", null, 1984, false],
        ["osm:way/2", "VE Vjetar", null, "wind", 24, "operating", null, null, true],
        ["osm:way/3", null, null, "solar", null, "operating", null, null, false],
        ["osm:way/4", "SE Mala", null, "solar", 0.03, "operating", null, 2020, false],
        ["gem:L1:planned", "SE Plan", null, "solar", 150, "planned", "announced", 2027, true],
        ["gem:L2:construction", "SE Gradi", null, "solar", 10, "construction", null, null, false],
      ],
      substations: { "400": 1, "220": 0, "110": 4 },
      chargers: { fast: 1, slow: 2, unknown: 3 },
    },
    {
      code: "HR-17",
      name: "Splitsko-dalmatinska županija",
      plants: [["osm:way/5", "HE Velika", null, "hydro", 500, "operating", null, 1961, false]],
      substations: { "400": 0, "220": 0, "110": 0 },
      chargers: { fast: 0, slow: 0, unknown: 0 },
    },
    {
      code: "HR-21",
      name: "Grad Zagreb",
      plants: [
        ["osm:way/6", "EL-TO", null, "gas", 200, "operating", null, 1980, false],
        ["osm:way/7", "Spremnik", null, "battery", null, "operating", null, null, false],
      ],
      substations: { "400": 0, "220": 0, "110": 2 },
      chargers: { fast: 0, slow: 0, unknown: 1 },
    },
  ],
  outside: ["osm:way/9"],
};
