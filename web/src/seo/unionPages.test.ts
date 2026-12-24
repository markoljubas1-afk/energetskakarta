/** "Planirani projekti" (Faza U, U-3), against the real Union list the build publishes. */
import { describe, expect, it } from "vitest";

import { SAMPLE_UNION } from "../data/unionProjects.fixture";
import { UnionProjectsSchema, type UnionProjects } from "../data/unionProjects";
import { SCOPE_COUNTRIES } from "../domain";
import { parseState } from "../state/url";
import { weakDescriptions } from "./descriptions.fixture";
import { homeBody } from "./home";
import { pageMarkdown } from "./markdown";
import { buildPages, type StaticPage } from "./pages";
import { bareSite } from "./site.fixture";
import { llmsTxt, sitemapFiles } from "./sitemap";
import { projectView, unionLinks, unionPages } from "./unionPages";

const union = UnionProjectsSchema.parse(SAMPLE_UNION);
const site = bareSite({ union });
const pages = unionPages(site);
const page = (path: string): StaticPage => {
  const found = pages.find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const text = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const section = (each: StaticPage, heading: string): string => {
  const found = each.sections.find((one) => one.heading === heading);
  if (!found) throw new Error(`no section ${heading}`);
  return found.html;
};
const hr = page("/planirani-projekti/");
const en = page("/en/planned-projects/");

describe("the page of the Union list's projects", () => {
  it("exists in both languages, each the other's twin, with descriptions that fit a search result", () => {
    expect(pages).toHaveLength(2);
    expect(hr.alternatePath).toBe(en.path);
    expect(en.alternatePath).toBe(hr.path);
    expect(weakDescriptions(pages)).toEqual([]);
  });

  it("opens with the counts taken from the list", () => {
    expect(text(hr.lead)).toContain(
      "sadrži 30 projekata za struju u kojima sudjeluje barem jedna od deset zemalja na karti: 14 interkonekcija, 6 vodova unutar zemlje, 6 skladišta energije i 4 pametne mreže. Na karti ih je ucrtano 14.",
    );
    expect(text(hr.lead)).toContain("Nije potvrda da će se projekt izgraditi.");
    expect(text(en.lead)).toContain("holds 30 projects for electricity");
    expect(text(en.lead)).toContain(
      "6 energy storage projects, and 4 smart grids. The map draws 14 of them.",
    );
  });

  it("names every project once, in the page's language, drawn or not", () => {
    for (const each of pages) {
      const tables = each.sections
        .slice(2, 6) // the four tables by kind
        .map((one) => one.html)
        .join("");
      for (const project of union.projects) {
        const row = `<td>${project.list}\u00a0${project.code}</td>`;
        expect(tables.split(row), `${each.path} ${project.code}`).toHaveLength(2);
      }
    }
    const lines = text(section(hr, "Interkonekcije između zemalja"));
    expect(lines).toContain("Interkonekcijski vod između Subotice (RS) i Sándorfalve (HU), Panonski koridor");
    expect(lines).toContain("ne: akt navodi regiju Veneto, a ne trafostanicu");
    expect(lines).not.toContain("the act names");
    expect(text(section(en, "Interconnectors between countries"))).toContain(
      "no: the act names the Veneto region",
    );
  });

  it("links a drawn project to a map view that holds it, with the layer on", () => {
    const href = /href="([^"]+)">Interkonekcijski vod između Würmlacha/.exec(
      section(hr, "Interkonekcije između zemalja"),
    )?.[1];
    const state = parseState(
      new URL((href ?? "").replaceAll("&amp;", "&"), "https://karta.example").search,
      "hr",
    );
    expect([...state.layers].sort()).toEqual(["lines", "union"]);
    expect(state.view?.lat).toBeCloseTo(46.5, 0);
    expect(state.view?.lng).toBeCloseTo(13, 0);
    for (const project of union.projects) {
      const view = projectView(project);
      expect(view === null).toBe(project.geometry === null);
      if (view === null) continue;
      const zoom = Number(view.split(",")[2]);
      expect(zoom).toBeGreaterThan(4);
      expect(zoom).toBeLessThanOrEqual(9);
    }
  });

  it("counts a project in each of its countries, says who has none, and carries Kosovo's footnote", () => {
    const html = section(hr, "Koliko projekata ima koja zemlja?");
    const count = (name: string): string | undefined =>
      new RegExp(`${name}</a></th><td class="num">(\\d+)`).exec(html)?.[1];
    expect(
      ["Italija", "Austrija", "Mađarska", "Slovenija", "Srbija", "Hrvatska", "Crna Gora"].map(count),
    ).toEqual(["14", "9", "7", "3", "2", "1", "1"]);
    expect(["Albanija", "Kosovo"].map(count)).toEqual(["0", "0"]);
    expect(html.match(/<tr>/g)).toHaveLength(SCOPE_COUNTRIES.length + 1);
    expect(text(html)).toContain("RVSUN-om 1244/1999");
  });

  it("answers its questions with words the page itself shows", () => {
    expect(text(section(hr, "Koji projekti uključuju Hrvatsku?"))).toContain(
      "Hrvatska sudjeluje u 1 projektu s popisa: GreenSwitch (AT, HR, SI), PCI 12.5.",
    );
    for (const each of pages) {
      const shown = text(each.sections.map((one) => one.html).join(" "));
      const faq = each.jsonLd[1] as { mainEntity: { acceptedAnswer: { text: string } }[] };
      expect(faq.mainEntity).toHaveLength(3);
      for (const question of faq.mainEntity) {
        for (const sentence of question.acceptedAnswer.text.split(/(?<=\.) /))
          expect(shown).toContain(sentence);
      }
      expect(shown).not.toMatch(/\.\.|undefined|null/);
      expect(pageMarkdown(each, site)).toContain("eur-lex.europa.eu/eli/reg_del/2026/764/oj");
    }
  });

  it("is linked from the home page, the countries that have a project, the sitemap and llms.txt", () => {
    expect(homeBody(site, "hr")).toContain('href="/planirani-projekti/"');
    expect(unionLinks(site, "hr", "HR")[0]).toContain("Planirani projekti EU-a, Hrvatska: 1");
    expect(unionLinks(site, "hr", "AL")).toEqual([]);
    const built = buildPages(site);
    const country = built.find((each) => each.path === "/zemlja/hr/");
    expect(country?.sections.map((one) => one.html).join("")).toContain('href="/planirani-projekti/"');
    const xml = sitemapFiles("https://karta.example", built, site.current.createdAt)
      .map((file) => file.xml)
      .join("");
    for (const each of pages) expect(xml).toContain(`<loc>https://karta.example${each.path}</loc>`);
    expect(llmsTxt(site)).toContain("/en/planned-projects/");
  });

  it("does not exist without the list, or before the list carries the Croatian names", () => {
    const older: UnionProjects = {
      ...union,
      projects: UnionProjectsSchema.shape.projects.element
        .omit({ nameHr: true })
        .array()
        .parse(union.projects),
    };
    for (const without of [bareSite(), bareSite({ union: null }), bareSite({ union: older })]) {
      expect(unionPages(without)).toEqual([]);
      expect(unionLinks(without, "hr", null)).toEqual([]);
      expect(unionLinks(without, "en", "IT")).toEqual([]);
    }
  });

  it("says plainly that Croatia has none, should a later list have none", () => {
    const later = { ...union, projects: union.projects.filter((each) => !each.countries.includes("HR")) };
    const [first] = unionPages(bareSite({ union: later }));
    expect(text(first?.sections[1]?.html ?? "")).toContain("Hrvatska ne sudjeluje ni u jednom projektu");
  });
});
