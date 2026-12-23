import { describe, expect, it } from "vitest";

import {
  normalize,
  placeOf,
  prepareIndex,
  search,
  SearchIndexSchema,
  toHit,
  type SearchIndex,
} from "./search";

const index: SearchIndex = SearchIndexSchema.parse({
  version: 1,
  fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
  rows: [
    ["osm:way/1", "HE Dubrovnik", "plants", "HR", 18.1, 42.6, "hydro|252"],
    ["osm:node/2", "TS Žerjavinec", "substations", "HR", 15.95, 45.55, "400"],
    ["osm:node/3", "Đurđenovac", "plants", "HR", 18, 45.5, "biomass|"],
    ["osm:node/4", "Stari Dubrovnik solar", "plants", "XX", 18, 42.6, "solar|0.5"],
    ["osm:node/5", "TS Nepoznata", "substations", "SI", 14, 46, ""],
    ["osm:node/6", "Elektrana Zagreb", "plants", "HR", 16, 45.8, "gas|100"],
    ["osm:node/7", "Zagreb TE-TO", "plants", "HR", 16, 45.8, "gas|440"],
  ],
});
const prepared = prepareIndex(index);

describe("normalize", () => {
  it("folds case and diacritics, including đ", () => {
    expect(normalize("  ŽERJAVINEC ")).toBe("zerjavinec");
    expect(normalize("Đurđenovac")).toBe("durdenovac");
  });

  it("reads Serbian Cyrillic as the Latin name the data has", () => {
    for (const [cyrillic, latin] of [
      ["ХЕ Бајина Башта", "HE Bajina Bašta"],
      ["Ђердап", "Đerdap"],
      ["абвгдђежзијклљмнњопрстћуфхцчџш", "abvgdđežzijklljmnnjoprstćufhcčdžš"],
    ] as const)
      expect(normalize(cyrillic)).toBe(normalize(latin));
  });
});

describe("search", () => {
  it("needs at least two characters", () => {
    expect(search(prepared, "d")).toEqual([]);
  });

  it("ranks prefix matches before substring matches, otherwise keeps index order", () => {
    expect(search(prepared, "zagreb").map((hit) => hit.id)).toEqual(["osm:node/7", "osm:node/6"]);
    expect(search(prepared, "dubrovnik").map((hit) => hit.id)).toEqual(["osm:way/1", "osm:node/4"]);
  });

  it("finds names without typing diacritics", () => {
    expect(search(prepared, "zerjav")[0]).toMatchObject({
      kind: "substation",
      name: "TS Žerjavinec",
      maxVoltageKv: 400,
    });
    expect(search(prepared, "durd")[0]).toMatchObject({
      kind: "plant",
      technology: "biomass",
      capacityMw: null,
    });
  });

  it("maps unknown countries to null and parses details", () => {
    const [hit] = search(prepared, "stari");
    expect(hit).toMatchObject({ kind: "plant", country: null, technology: "solar", capacityMw: 0.5 });
    expect(search(prepared, "nepoznata")[0]).toMatchObject({ kind: "substation", maxVoltageKv: null });
  });

  it("knows a result that is a new part of a running plant, which the source names alike", () => {
    expect(
      toHit(["gem:L1:planned", "NE Primjer", "plants", "SI", 15.5, 45.9, "nuclear|1100|planned"]),
    ).toMatchObject({
      kind: "plant",
      capacityMw: 1100,
      expansion: "planned",
    });
    expect(
      toHit(["gem:L2:construction", "TE Primjer", "plants", "HU", 19, 47, "gas|500|construction"]),
    ).toMatchObject({
      expansion: "construction",
    });
    // an ordinary plant, and an index from before the mark existed
    expect(toHit(["osm:way/1", "HE Dubrovnik", "plants", "HR", 18.1, 42.6, "hydro|252"])).toMatchObject({
      expansion: null,
    });
    expect(toHit(["osm:way/2", "X", "plants", "HR", 18, 42, "hydro|1|operating"])).toMatchObject({
      expansion: null,
    });
  });

  it("reads a project's status from the fourth field, and an expansion's from the third (Faza V-3)", () => {
    const shapes = [
      toHit(["osm:way/1", "HE Dubrovnik", "plants", "HR", 18.1, 42.6, "hydro|252"]),
      toHit(["gem:L1:planned", "NE Primjer", "plants", "SI", 15.5, 45.9, "nuclear|1100|planned"]),
      toHit(["gem:L3:planned", "VE Projekt", "plants", "HR", 16, 44, "wind|300||planned"]),
      toHit(["gem:L4:construction", "SE Gradnja", "plants", "HR", 16, 45, "solar|20||construction"]),
    ];
    expect(shapes.map((hit) => (hit.kind === "plant" ? [hit.expansion, hit.project] : null))).toEqual([
      [null, null],
      ["planned", "planned"],
      [null, "planned"],
      [null, "construction"],
    ]);
  });

  it("ranks the plant that runs above a project of the same name (Faza V-3: Krško, Paks)", () => {
    // the rows as the live index of 2026-12-09 has them; the index is sorted by name
    const live = prepareIndex(
      SearchIndexSchema.parse({
        version: 1,
        fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
        rows: [
          ["osm:way/89819245", "Jedrska elektrarna Krško", "plants", "SI", 15.52, 45.94, "nuclear|727"],
          [
            "gem:L100000500165:planned",
            "Krško nuclear power plant",
            "plants",
            "SI",
            15.52,
            45.94,
            "nuclear|1100|planned",
          ],
          [
            "gem:L100000102856:construction",
            "Paks nuclear power plant",
            "plants",
            "HU",
            18.85,
            46.57,
            "nuclear|2530|construction",
          ],
          ["osm:way/7", "Paksi Atomerőmű", "plants", "HU", 18.85, 46.57, "nuclear|2027"],
        ],
      }),
    );
    expect(search(live, "krsko").map((hit) => hit.id)).toEqual([
      "osm:way/89819245",
      "gem:L100000500165:planned",
    ]);
    expect(search(live, "paks").map((hit) => hit.id)).toEqual([
      "osm:way/7",
      "gem:L100000102856:construction",
    ]);
  });

  it("counts the start of any word as a start, puts an exact name first and the larger plant before the smaller", () => {
    const words = prepareIndex(
      SearchIndexSchema.parse({
        version: 1,
        fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
        rows: [
          ["c:1", "Zagreb", "cities", "HR", 16, 45.8, "2019|900000"],
          ["p:1", "EL-TO Zagreb", "plants", "HR", 16, 45.8, "gas|90"],
          ["p:2", "TE-TO Zagreb", "plants", "HR", 16, 45.8, "gas|440"],
          ["p:3", "Mozagrebina", "plants", "HR", 16, 45.8, "solar|1"],
          ["p:4", "VE Projekt Zagreb", "plants", "HR", 16, 45.8, "wind|900||planned"],
        ],
      }),
    );
    // the city by its exact name; then the plants whose word starts so, those that run first and larger first;
    // a name that only contains the query comes last
    expect(search(words, "zagreb").map((hit) => hit.id)).toEqual(["c:1", "p:2", "p:1", "p:4", "p:3"]);
    // a query of more than one word still starts at a word
    expect(search(words, "to zag").map((hit) => hit.id)).toEqual(["p:2", "p:1"]);
  });

  it("respects the limit", () => {
    expect(search(prepared, "ts", 1)).toHaveLength(1);
  });
});

describe("placeOf (Faza 56, 4.4a)", () => {
  it("finds where an object is by its id", () => {
    expect(placeOf(prepared, "osm:node/2")).toEqual({ lon: 15.95, lat: 45.55 });
  });

  it("is null for an id the index does not have (lines, pipelines, chargers)", () => {
    expect(placeOf(prepared, "osm:way/999")).toBeNull();
  });
});

describe("index versions", () => {
  it("reads version 2, whose eighth column carries the Croatian name, and finds by the name it has today", () => {
    const v2 = prepareIndex(
      SearchIndexSchema.parse({
        version: 2,
        fields: ["id", "name", "layer", "country", "lon", "lat", "detail", "nameHr"],
        rows: [
          [
            "g:1",
            "Apelovac solar farm",
            "plants",
            "HR",
            15.9,
            45.8,
            "solar|10",
            "Sunčana elektrana Apelovac",
          ],
          ["o:1", "TS Pehlin", "substations", "HR", 14.4, 45.4, "220", null],
        ],
      }),
    );
    expect(search(v2, "apelovac").map((hit) => hit.id)).toEqual(["g:1"]);
    expect(search(v2, "apelovac")[0]).toMatchObject({
      name: "Apelovac solar farm",
      nameHr: "Sunčana elektrana Apelovac",
    });
    expect(placeOf(v2, "o:1")).toEqual({ lon: 14.4, lat: 45.4 });
  });

  it("finds a plant by its Croatian name as well as its own, ranked by the better of the two", () => {
    const v2 = prepareIndex(
      SearchIndexSchema.parse({
        version: 2,
        fields: ["id", "name", "layer", "country", "lon", "lat", "detail", "nameHr"],
        rows: [
          [
            "g:1",
            "Istria County solar project III",
            "plants",
            "HR",
            13.8,
            45.2,
            "solar|5|planned",
            "Sunčana elektrana Istarska županija III",
          ],
          ["g:2", "Rudine solar farm", "plants", "HR", 16, 43.9, "solar|20", "Sunčana elektrana Rudine"],
        ],
      }),
    );
    expect(search(v2, "istria").map((hit) => hit.id)).toEqual(["g:1"]);
    expect(search(v2, "istarska").map((hit) => hit.id)).toEqual(["g:1"]);
    // "sunčana" starts a word of both Croatian names: the plant that runs first
    expect(search(v2, "suncana").map((hit) => hit.id)).toEqual(["g:2", "g:1"]);
    // the exact Croatian name is an exact match
    expect(search(v2, "Sunčana elektrana Rudine").map((hit) => hit.id)).toEqual(["g:2"]);
  });

  it("gives a plant of a version 1 index no Croatian name", () => {
    expect(search(prepared, "dubrovnik")[0]).toMatchObject({ kind: "plant", nameHr: null });
  });

  it("refuses a version 1 index with an eighth column and a version 2 index without one", () => {
    const fields = ["id", "name", "layer", "country", "lon", "lat", "detail"];
    const row = ["o:1", "TS Pehlin", "substations", "HR", 14.4, 45.4, "220"];
    expect(SearchIndexSchema.safeParse({ version: 1, fields, rows: [[...row, null]] }).success).toBe(false);
    expect(
      SearchIndexSchema.safeParse({ version: 2, fields: [...fields, "nameHr"], rows: [row] }).success,
    ).toBe(false);
  });
});
