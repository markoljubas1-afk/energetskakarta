import { describe, expect, it } from "vitest";

import type { Current } from "../data/current";
import type { SearchIndex } from "../data/search";
import { NEARBY } from "./assetFacts";
import { weakDescriptions } from "./descriptions.fixture";
import { buildPages, type SiteData, type StaticPage } from "./pages";
import { parseSeoManifest, SEO_MANIFEST, staticFiles } from "./prerender";
import {
  checkPlantStatuses,
  MAX_BROKEN_SHARE,
  parseRecords,
  wikipediaUrl,
  type AssetRecord,
} from "./records";
import { SAMPLE_CURRENT } from "./site.fixture";

const feature = (properties: Record<string, unknown>): string =>
  JSON.stringify({ type: "Feature", geometry: { type: "Point", coordinates: [16, 45] }, properties });

const provenance = [
  {
    source: "openstreetmap",
    sourceId: "way/2",
    license: "ODbL-1.0",
    retrievedAt: "2026-11-08T00:00:00Z",
    url: null,
  },
  {
    source: "gem",
    sourceId: "L100000000002",
    license: "CC-BY-4.0",
    retrievedAt: "2026-11-08T00:00:00Z",
    url: "https://www.gem.wiki/HE_Velika",
  },
];

describe("parseRecords", () => {
  it("keeps the wanted assets with what the pages need and skips the rest", () => {
    const ndjson = [
      feature({
        id: "osm:way/2",
        status: "operating",
        operator: "HEP Proizvodnja",
        commissioningYear: 1962,
        wikidata: "Q12345",
        wikipedia: "hr:HE Velika",
        provenance,
      }),
      feature({ id: "osm:way/999", status: "operating", provenance }),
      "",
    ].join("\n");
    const records = parseRecords(ndjson, new Set(["osm:way/2"]));
    expect([...records.keys()]).toEqual(["osm:way/2"]);
    expect(records.get("osm:way/2")).toEqual({
      status: "operating",
      operator: "HEP Proizvodnja",
      commissioningYear: 1962,
      voltagesKv: [],
      wikidata: "Q12345",
      wikipedia: "hr:HE Velika",
      sources: [
        { source: "openstreetmap", sourceId: "way/2", license: "ODbL-1.0", url: null },
        {
          source: "gem",
          sourceId: "L100000000002",
          license: "CC-BY-4.0",
          url: "https://www.gem.wiki/HE_Velika",
        },
      ],
      expansionOf: null,
      approximate: false,
      municipality: null,
      plannedPhase: null,
    } satisfies AssetRecord);
  });

  it("tolerates the odd broken line but stops on a broken file", () => {
    const good = Array.from({ length: 200 }, (_, i) => feature({ id: `osm:node/${i}`, provenance }));
    expect(parseRecords([...good, "{not json"].join("\n"), new Set(["osm:node/1"])).size).toBe(1);
    const broken = Array.from({ length: Math.ceil(200 * MAX_BROKEN_SHARE) + 2 }, () => "<html>");
    expect(() => parseRecords([...good, ...broken].join("\n"), new Set())).toThrow("broken");
  });

  it("reads which running plant a planned part extends", () => {
    const ndjson = feature({ id: "gem:L1:planned", status: "planned", expansionOf: "osm:way/2", provenance });
    expect(parseRecords(ndjson, new Set(["gem:L1:planned"])).get("gem:L1:planned")?.expansionOf).toBe(
      "osm:way/2",
    );
  });

  it("stops the build when a plant of the search index has no status (Faza V-2)", () => {
    const records = new Map<string, AssetRecord>([
      ["osm:way/1", { ...bare, status: "operating" }],
      ["osm:way/2", bare],
    ]);
    expect(() => checkPlantStatuses(["osm:way/1"], records)).not.toThrow();
    expect(() => checkPlantStatuses(["osm:way/1", "osm:way/2", "osm:way/3"], records)).toThrow(
      "2 plants of the search index have no status in the plants download (first: osm:way/2, osm:way/3)",
    );
  });

  it("turns a Wikipedia title into its address", () => {
    expect(wikipediaUrl("hr:HE Zakučac")).toBe("https://hr.wikipedia.org/wiki/HE_Zaku%C4%8Dac");
    expect(wikipediaUrl("Zakučac")).toBeNull();
  });
});

const current: Current = {
  ...SAMPLE_CURRENT,
  buildId: "20261108T060000Z",
  createdAt: "2026-11-08T06:00:00+00:00",
  counts: { lines: 1, substations: 1, plants: 3 },
};

const bare: AssetRecord = {
  status: null,
  operator: null,
  commissioningYear: null,
  voltagesKv: [],
  wikidata: null,
  wikipedia: null,
  sources: [],
  expansionOf: null,
  approximate: false,
  municipality: null,
  plannedPhase: null,
};

const index: SearchIndex = {
  version: 1,
  fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
  rows: [
    ["osm:way/1", "HE Najveća", "plants", "HR", 16.5, 45.5, "hydro|400"],
    ["osm:way/2", "HE Velika", "plants", "HR", 16.2, 45.2, "hydro|276"],
    ["osm:way/3", "HE Mala", "plants", "HR", 16.21, 45.21, "hydro|40"],
    ["osm:way/4", "Baterija", "plants", "HR", 15.0, 44.0, "battery|20"],
    ["osm:node/50", "TS Blizu", "substations", "HR", 16.25, 45.2, "400"],
    ["plant:rhe-primjer", "RHE Primjer", "plants", "HR", 14.66736, 45.22499, "pumped_storage|160"],
  ],
};

const site: SiteData = {
  siteUrl: "https://karta.example",
  dataBaseUrl: "https://podaci.example/",
  current,
  stats: {
    version: 1,
    voltageClasses: [],
    note: "",
    plants: { HR: { hydro: { operating: { count: 3, capacityMw: 716, withCapacity: 3 } } } },
    substations: {},
    lineKm: {},
  },
  index,
  cities: null,
  diff: null,
  records: new Map<string, AssetRecord>([
    [
      "osm:way/2",
      {
        status: "operating",
        operator: "HEP Proizvodnja",
        commissioningYear: 1962,
        voltagesKv: [],
        wikidata: "Q12345",
        wikipedia: "hr:HE Velika",
        sources: [
          { source: "openstreetmap", sourceId: "way/2", license: "ODbL-1.0", url: null },
          {
            source: "gem",
            sourceId: "L100000000002",
            license: "CC-BY-4.0",
            url: "https://www.gem.wiki/HE_Velika",
          },
        ],
        expansionOf: null,
        approximate: false,
        municipality: null,
        plannedPhase: null,
      },
    ],
    [
      "osm:node/50",
      {
        status: "operating",
        operator: null,
        commissioningYear: null,
        voltagesKv: [400, 220, 110],
        wikidata: null,
        wikipedia: null,
        sources: [],
        expansionOf: null,
        approximate: false,
        municipality: null,
        plannedPhase: null,
      },
    ],
    // HE Najveća (400 MW) is only planned; HE Mala and the battery run (Faza 31: rankings count those only)
    ["osm:way/1", { ...bare, status: "planned" }],
    ["osm:way/3", { ...bare, status: "operating" }],
    ["osm:way/4", { ...bare, status: "operating" }],
    [
      "plant:rhe-primjer",
      {
        ...bare,
        status: "planned",
        approximate: true,
        sources: [
          {
            source: "manual",
            sourceId: "rhe-primjer",
            license: "manual-sourced",
            url: "https://example.org/obavijest.pdf",
          },
        ],
      },
    ],
  ]),
};
const pages = buildPages(site);
const page = (path: string): StaticPage => {
  const found = pages.find((p) => p.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const facts = (path: string): string => page(path).sections[0]?.html ?? "";

describe("asset pages with the complete record", () => {
  it("show status, operator, year, voltages and sources with their licences", () => {
    const plant = facts("/objekt/osm-way-2/");
    expect(plant).toContain("<dt>Status</dt><dd>U pogonu</dd>");
    expect(plant).toContain("<dt>Operator</dt><dd>HEP Proizvodnja</dd>");
    expect(plant).toContain("<dt>Godina puštanja u pogon</dt><dd>1962</dd>");
    expect(plant).toContain(
      '<dt>Izvori i licence</dt><dd>OpenStreetMap (ODbL-1.0), <a href="https://www.gem.wiki/HE_Velika" rel="noopener">Global Energy Monitor</a> (CC-BY-4.0)</dd>',
    );
    expect(facts("/objekt/osm-node-50/")).toContain("<dt>Naponi</dt><dd>400 / 220 / 110 kV</dd>");
  });

  it("link the source of a plant added by hand and say that its point shows the area", () => {
    const plant = facts("/objekt/plant-rhe-primjer/");
    expect(plant).toContain('<a href="https://example.org/obavijest.pdf" rel="noopener">ručni popis</a>');
    expect(plant).toContain(
      "približno 45.2, 14.7; izvor ne navodi točno mjesto, točka pokazuje područje projekta",
    );
    expect(plant).not.toContain("desetke kilometara");
    expect(facts("/en/asset/plant-rhe-primjer/")).toContain("the point shows the area of the project");
  });

  it("say where the plant ranks and what share of the country it is", () => {
    // 400 (planned), 276 and 40 MW of hydro in Croatia: among the operating ones HE Velika is the largest;
    // 276 / 716 MW operating = 38.5 %
    expect(page("/objekt/osm-way-2/").lead).toContain(
      "<p>Najveća hidroelektrana u pogonu u Hrvatskoj po upisanoj snazi (od 2 u pogonu s upisanom snagom).</p>",
    );
    expect(page("/objekt/osm-way-3/").lead).toContain(
      "<p>2. najveća hidroelektrana u pogonu u Hrvatskoj po upisanoj snazi (od 2 u pogonu s upisanom snagom).</p>",
    );
    // a planned plant is not ranked against the ones that run
    expect(page("/objekt/osm-way-1/").lead).not.toContain("najveća");
    expect(page("/objekt/osm-way-2/").lead).toMatch(
      /To je 38,5\s%\ssnage u pogonu zabilježene u Hrvatskoj\./,
    );
    expect(page("/en/asset/osm-way-3/").lead).toContain(
      "The 2nd largest operating hydropower plant in Croatia by recorded capacity (of 2 operating with a recorded capacity).",
    );
    // the adjective agrees in Croatian; the only one of its kind is simply "the largest"
    expect(page("/objekt/osm-way-4/").lead).toContain(
      "Najveći baterijski spremnik u pogonu u Hrvatskoj po upisanoj snazi.",
    );
    // without a record (status unknown) there is no share sentence
    expect(page("/objekt/osm-way-1/").lead).not.toContain("snage u pogonu");
  });

  it("link Wikidata and Wikipedia and name them as the same thing", () => {
    const plant = page("/objekt/osm-way-2/");
    const links = plant.sections.find((s) => s.heading === "Karta")?.html ?? "";
    expect(links).toContain(
      '<a href="https://www.wikidata.org/wiki/Q12345" rel="noopener">Wikidata: Q12345</a>',
    );
    expect(links).toContain(
      '<a href="https://hr.wikipedia.org/wiki/HE_Velika" rel="noopener">Wikipedia (hr)</a>',
    );
    expect(plant.jsonLd[0]).toMatchObject({
      sameAs: [
        "https://www.openstreetmap.org/way/2",
        "https://www.wikidata.org/wiki/Q12345",
        "https://hr.wikipedia.org/wiki/HE_Velika",
      ],
    });
  });

  it("tell what the record knows in the description, the rank first", () => {
    expect(weakDescriptions(pages)).toEqual([]);
    expect(page("/objekt/osm-way-2/").description).toBe(
      "Elektrana HE Velika (Hidro, 276 MW), Hrvatska. Najveća hidroelektrana u pogonu u Hrvatskoj po upisanoj snazi. U pogonu od 1962. Operator: HEP Proizvodnja.",
    );
    expect(page("/en/asset/osm-way-3/").description).toContain(
      "The 2nd largest operating hydropower plant in Croatia by recorded capacity.",
    );
    expect(page("/objekt/osm-node-50/").description).toBe(
      "Trafostanica TS Blizu (400 kV), Hrvatska. Naponi: 400 / 220 / 110 kV. Podaci, izvori i položaj na GridAtlasu.",
    );
    // the only battery is not "the largest" of anything
    expect(page("/objekt/osm-way-4/").description).not.toContain("Najveći");
  });

  it("never call the largest plant of an unknown technology the country's largest (L-156)", () => {
    const rows: SearchIndex["rows"] = [
      ...index.rows,
      ["osm:way/8", "Tvornica", "plants", "HR", 15.1, 44.1, "other|240"],
      ["osm:way/9", "Toplana", "plants", "HR", 15.2, 44.2, "other|30"],
    ];
    const running: AssetRecord = { ...bare, status: "operating" };
    const found = buildPages({
      ...site,
      index: { ...index, rows },
      records: new Map([...(site.records ?? []), ["osm:way/8", running], ["osm:way/9", running]]),
    }).filter((each) => each.path.endsWith("osm-way-8/"));
    expect(found).toHaveLength(2);
    for (const each of found) expect(each.description + each.lead).not.toMatch(/najveć|largest/i);
  });

  it("never give a planned plant's expected year as the year it started", () => {
    const planned = buildPages({
      ...site,
      records: new Map([
        ...(site.records ?? []),
        ["osm:way/1", { ...bare, status: "planned", commissioningYear: 2031 }],
      ]),
    }).find((each) => each.path === "/objekt/osm-way-1/");
    expect(planned?.description).toMatch(/^Planirano: /);
    expect(planned?.description).not.toContain("2031");
  });

  it("say in the title and the description when a plant does not run yet (Faza V-2)", () => {
    const planned = page("/objekt/osm-way-1/");
    expect(planned.title).toBe("HE Najveća (planirano): hidroelektrana 400 MW, Hrvatska");
    expect(planned.description.startsWith("Planirano: ")).toBe(true);
    expect(page("/en/asset/osm-way-1/").title.startsWith("HE Najveća (planned): ")).toBe(true);
    expect(planned.jsonLd[0]).toMatchObject({ description: planned.description });
    expect(JSON.stringify(planned.jsonLd[0])).toContain(
      '{"@type":"PropertyValue","name":"status","value":"planned"}',
    );
    // a plant that runs keeps its plain title
    expect(page("/objekt/osm-way-2/").title).toBe("HE Velika: hidroelektrana 276 MW, Hrvatska");
    expect(page("/objekt/osm-way-2/").description.startsWith("Planirano")).toBe(false);
  });

  it("link a running plant and its planned part to each other (Faza V-2)", () => {
    const linked: SiteData = {
      ...site,
      records: new Map([
        ...(site.records ?? []),
        ["osm:way/1", { ...bare, status: "planned", expansionOf: "osm:way/2" }],
      ]),
    };
    const linkedPages = buildPages(linked);
    const linksOf = (path: string): string =>
      linkedPages.find((p) => p.path === path)?.sections.find((s) => s.heading === "Karta")?.html ?? "";
    expect(linksOf("/objekt/osm-way-1/")).toContain(
      'Elektrana u pogonu: <a href="/objekt/osm-way-2/">HE Velika</a>',
    );
    expect(linksOf("/objekt/osm-way-2/")).toContain(
      'Proširenja u izgradnji i planirana: <a href="/objekt/osm-way-1/">HE Najveća</a>',
    );
    expect(linksOf("/objekt/osm-way-3/")).not.toContain("Proširenja");
  });

  it("list the nearest assets with a page, nearest first", () => {
    const near = page("/objekt/osm-way-2/").sections.find((s) => s.heading === "U blizini")?.html ?? "";
    // HE Mala ~1.4 km, TS Blizu ~3.9 km, HE Najveća ~41 km; the battery is beyond 50 km
    expect(near.indexOf("HE Mala")).toBeLessThan(near.indexOf("TS Blizu"));
    expect(near).toContain('<a href="/objekt/osm-way-3/">HE Mala</a> (elektrana, 1,4 km)');
    expect(near).not.toContain("Baterija");
    expect((near.match(/<li>/g) ?? []).length).toBeLessThanOrEqual(NEARBY);
  });
});

describe("a GEM record merged into an OSM plant (provjera spajanja)", () => {
  // HE Velika (osm:way/2) carries GEM's L100000000002, which had a page of its own before the merge
  const previous = {
    version: 1 as const,
    buildId: "before",
    pages: {
      "/objekt/gem-L100000000002/": { hash: "h", lastmod: "2026-11-23" },
      "/en/asset/gem-L100000000002/": { hash: "h", lastmod: "2026-11-23" },
    },
  };

  it("sends the old page on to the plant's and remembers it for the next release", () => {
    const files = staticFiles(site, undefined, { previous });
    expect(files.get("_redirects")).toBe(
      [
        "/en/asset/gem-L100000000002/ /en/asset/osm-way-2/ 301",
        "/objekt/gem-L100000000002/ /objekt/osm-way-2/ 301",
        "",
      ].join("\n"),
    );
    const manifest = parseSeoManifest(JSON.parse(files.get(SEO_MANIFEST) ?? "null"));
    expect(manifest?.moved?.["/objekt/gem-L100000000002/"]).toBe("/objekt/osm-way-2/");
    // a later release still redirects, from the manifest alone
    const later = staticFiles(site, undefined, { previous: manifest });
    expect(later.get("_redirects")).toContain("/objekt/gem-L100000000002/ /objekt/osm-way-2/ 301");
  });

  it("writes no _redirects when nothing moved", () => {
    expect(staticFiles(site).has("_redirects")).toBe(false);
  });
});

describe("a plant whose place is approximate", () => {
  const records = new Map(site.records);
  records.set("osm:way/2", { ...bare, status: "operating", approximate: true });
  const vague = buildPages({ ...site, records });
  const at = (path: string): StaticPage => {
    const found = vague.find((p) => p.path === path);
    if (!found) throw new Error(`no page ${path}`);
    return found;
  };

  it("says so instead of giving exact coordinates, in both languages", () => {
    const html = at("/objekt/osm-way-2/").sections[0]?.html ?? "";
    expect(html).toContain("<dt>Položaj</dt><dd>približno 45.2, 16.2; izvor ne navodi točno mjesto");
    expect(html).not.toContain("45.20000");
    expect(at("/en/asset/osm-way-2/").sections[0]?.html).toContain("approximately 45.2, 16.2");
    expect(facts("/objekt/osm-way-2/")).toContain("45.20000, 16.20000");
  });

  it("names the municipality it is shown in", () => {
    const town = new Map(records);
    town.set("osm:way/2", { ...bare, status: "operating", approximate: true, municipality: "Canino" });
    const found = buildPages({ ...site, records: town }).find((p) => p.path === "/objekt/osm-way-2/");
    expect(found?.sections[0]?.html).toContain("u općini Canino (približno 45.2, 16.2)");
  });

  it("gives search engines no coordinates", () => {
    expect(JSON.stringify(at("/objekt/osm-way-2/").jsonLd)).not.toContain("GeoCoordinates");
    expect(JSON.stringify(page("/objekt/osm-way-2/").jsonLd)).toContain("GeoCoordinates");
  });

  it("is told no distance, on its own page or on a neighbour's", () => {
    const all = (p: StaticPage): string => p.sections.map((section) => section.html).join("");
    expect(all(page("/objekt/osm-way-3/"))).toContain("/objekt/osm-way-2/");
    expect(all(at("/objekt/osm-way-3/"))).not.toContain("/objekt/osm-way-2/");
    expect(all(at("/objekt/osm-way-2/"))).not.toContain("/objekt/osm-way-3/");
  });
});
