/** The county pages: what they may and may not say about a county (tasks/todo.md, „dosje županije”). */
import { describe, expect, it } from "vitest";

import { SAMPLE_COUNTIES } from "../data/counties.fixture";
import { CountiesSchema } from "../data/counties";
import type { SearchIndex } from "../data/search";
import outlines from "./countyOutlines.json";
import { countiesLinks, countyLink, countyPages, placeName, viewOf } from "./countyPages";
import { weakDescriptions } from "./descriptions.fixture";
import { homeBody } from "./home";
import { pageMarkdown } from "./markdown";
import { buildPages, type SiteData, type StaticPage } from "./pages";
import { bareSite } from "./site.fixture";
import { llmsTxt } from "./sitemap";

type Row = [string, string, "plants", string, number, number, string];
const row = (id: string, name: string, detail: string): Row => [id, name, "plants", "HR", 15.6, 44.2, detail];
const index = {
  version: 1 as const,
  fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
  rows: [
    row("osm:way/1", "RHE Velebit", "pumped_storage|276"),
    row("osm:way/2", "VE Vjetar", "wind|24"),
    row("osm:way/4", "SE Mala", "solar|0.03"),
    row("gem:L1:planned", "SE Plan", "solar|150"),
    row("osm:way/9", "HE Preko", "hydro|40"),
    ["osm:way/10", "HE Slovenska", "plants", "SI", 15, 46, "hydro|40"],
  ],
} satisfies SearchIndex;
const RING: [number, number][] = [
  [13, 42],
  [19, 42],
  [19, 46],
  [13, 46],
  [13, 42],
];
const site = bareSite({
  index,
  counties: CountiesSchema.parse(SAMPLE_COUNTIES),
  outlines: {
    version: 1,
    source: "test",
    toleranceDeg: 0.01,
    bbox: [13, 42, 19, 47],
    scope: ["HR"],
    countries: { HR: [RING] },
  },
});
const pageOf = (path: string, from: SiteData = site): StaticPage => {
  const found = countyPages(from).find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const text = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const all = (page: StaticPage): string => page.sections.map(({ html }) => html).join("");
const zadar = pageOf("/zupanije/zadarska/");
const split = pageOf("/zupanije/splitsko-dalmatinska/");
const zagreb = pageOf("/zupanije/grad-zagreb/");

describe("the pages of the counties", () => {
  it("are a list and one per county, in both languages, each the other's twin", () => {
    const pages = countyPages(site);
    expect(pages).toHaveLength(2 * (SAMPLE_COUNTIES.counties.length + 1));
    const twins = new Map(pages.map((page) => [page.path, page.alternatePath]));
    for (const [path, twin] of twins) expect(twins.get(twin), path).toBe(path);
    expect(weakDescriptions(pages)).toEqual([]);
  });

  it("are not there, and nothing leads to them, while the build has no such file", () => {
    const without = bareSite({ index });
    expect(countyPages(without)).toEqual([]);
    expect(countiesLinks(without, "hr")).toEqual([]);
    expect(countyLink(without, "hr", "osm:way/1")).toEqual([]);
  });

  it("name every county the borders have, so none is left without an address", () => {
    const counties = CountiesSchema.parse({
      ...SAMPLE_COUNTIES,
      counties: Object.keys(outlines.counties).map((code) => ({ ...SAMPLE_COUNTIES.counties[1], code })),
    });
    const paths = countyPages(bareSite({ index, counties })).map(({ path }) => path);
    expect(paths).toHaveLength(44);
    expect(new Set(paths).size).toBe(44);
  });

  it("add up only known capacity and leave pumped storage out of the renewable share", () => {
    const lead = text(zadar.lead);
    expect(lead).toContain("U Zadarskoj županiji rade 4 elektrane ukupne poznate snage 300 MW");
    expect(lead).toContain("Obnovljivi izvori čine 8 % te snage");
    expect(text(all(zadar))).toContain("Bez poznate snage: 1.");
    expect(text(all(zadar))).toContain("Reverzibilne hidroelektrane nisu ubrojene");
  });

  it("claim a first or last place only for the county that has it", () => {
    expect(split.lead).toContain("više nego u ijednoj drugoj županiji");
    expect(zagreb.lead).toContain("manje nego u ijednoj drugoj županiji");
    expect(zadar.lead).not.toContain("nego u ijednoj drugoj");
  });

  it("do not round almost all to all", () => {
    const [first] = SAMPLE_COUNTIES.counties;
    const plants = [
      ["a", "A", null, "hydro", 99990, "operating", null, null, false],
      ["b", "B", null, "gas", 1, "operating", null, null, false],
    ];
    const counties = CountiesSchema.parse({ ...SAMPLE_COUNTIES, counties: [{ ...first, plants }] });
    const page = pageOf("/zupanije/zadarska/", bareSite({ index, counties }));
    expect(text(page.lead)).toContain("više od 99 %");
    expect(page.lead).not.toContain("Sva je ta snaga");
  });

  it("mark a rough place, link a large plant to its page and a small one to the map", () => {
    const html = all(zadar);
    expect(html).toContain('<a href="/objekt/osm-way-1/">RHE Velebit</a>');
    expect(html).toMatch(/href="\/\?sel=osm%3Away%2F4[^"]*">SE Mala/);
    expect(text(html)).toMatch(/VE Vjetar , približan položaj/);
    expect(text(html)).toContain("0,03 MW");
    expect(text(html)).toMatch(/SE Plan , približan položaj Sunčana 150 MW najavljeno 2027/);
    expect(text(html)).toContain("Bez upisanog imena i snage: 1.");
  });

  it("draw a project as a ring and say how many plants the picture lacks", () => {
    const html = all(zadar);
    expect(html).toMatch(/<circle class="t-solar plan"[^>]*><title>SE Plan, 150 MW, najavljeno/);
    expect(html).toMatch(/<circle class="t-pumped_storage" /);
    expect(text(html)).toContain("nisu na slici: 2.");
  });

  it("leave out what a county does not have and never speak of generation as known", () => {
    const headings = split.sections.map(({ heading }) => heading).join("|");
    expect(headings).not.toMatch(/Trafostanice|Punionice|planira/);
    expect(split.figures).not.toContain("U gradnji i u planu");
    expect(text(all(split))).toContain("podataka o proizvedenoj ni potrošenoj struji po županijama nemamo");
    expect(text(all(zagreb))).toContain("ubrojeni i baterijski spremnici");
    expect(text(all(split))).not.toContain("baterijski");
  });

  it("say so when nothing runs in a county or no capacity is known", () => {
    const [first] = SAMPLE_COUNTIES.counties;
    const lead = (plants: unknown[]): string => {
      const counties = CountiesSchema.parse({ ...SAMPLE_COUNTIES, counties: [{ ...first, plants }] });
      const pages = countyPages(bareSite({ index, counties }));
      expect(weakDescriptions(pages.filter(({ path }) => path.includes("zadar")))).toEqual([]);
      return pages.find(({ path }) => path === "/zupanije/zadarska/")?.lead ?? "";
    };
    expect(lead([])).toContain("nema elektrane u radu u Zadarskoj županiji");
    expect(lead([["a", null, null, "solar", null, "operating", null, null, false]])).toContain(
      "nije upisana",
    );
  });

  it("rank the counties and give the first one's share of them all", () => {
    const list = pageOf("/zupanije/");
    expect(text(list.lead)).toContain("u Splitsko-dalmatinskoj županiji: 500 MW od ukupno 1 GW");
    const html = all(list);
    const order = ["splitsko-dalmatinska", "zadarska", "grad-zagreb"].map((slug) => html.indexOf(slug));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(-1);
  });

  it("are reached from the home page, Croatia's page and the plants, and llms.txt has the list alone", () => {
    const pages = buildPages(site);
    const croatia = pages.find(({ path }) => path === "/zemlja/hr/");
    expect(croatia?.sections.map(({ html }) => html).join("")).toContain('href="/zupanije/"');
    const slovenia = pages.find(({ path }) => path === "/zemlja/si/");
    expect(slovenia?.sections.length).toBeGreaterThan(0);
    expect(slovenia?.sections.map(({ html }) => html).join("")).not.toContain('href="/zupanije/"');
    expect(homeBody(site, "hr")).toContain('href="/zupanije/"');
    expect(countyLink(site, "hr", "osm:way/1").join("")).toContain('href="/zupanije/zadarska/"');
    // across the border: no county is claimed
    expect(countyLink(site, "hr", "osm:way/9")).toEqual([]);
    const llms = llmsTxt(site);
    expect(llms).toContain("/en/counties/");
    expect(llms).not.toContain("/en/counties/zadar/");
  });

  it("have no empty heading in Markdown, where the picture is not", () => {
    const markdown = pageMarkdown(zadar, site);
    expect(markdown).not.toContain("Gdje su elektrane?");
    expect(markdown).toContain("## Popis elektrana u radu");
  });
});

describe("the names and the view", () => {
  it("puts a county's name after a preposition", () => {
    expect(placeName("Ličko-senjska županija", "hr")).toBe("Ličko-senjskoj županiji");
    expect(placeName("Grad Zagreb", "hr")).toBe("Gradu Zagrebu");
    expect(placeName("City of Zagreb", "en")).toBe("the City of Zagreb");
  });

  it("opens the map over the county, closer for a small one", () => {
    const [lat, lon, zoom] = viewOf("HR-21").split(",").map(Number);
    expect(lat).toBeCloseTo(45.8, 1);
    expect(lon).toBeCloseTo(16, 1);
    expect(zoom).toBeGreaterThan(Number(viewOf("HR-17").split(",")[2]));
  });
});
