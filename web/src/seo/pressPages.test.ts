/** "Za novinare i istraživače": the same figures as the pages it quotes, and nothing without its data. */
import { describe, expect, it } from "vitest";

import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { parsePatterns } from "../data/airPatterns";
import type { Periods } from "../data/energy";
import { SAMPLE_RENEWABLES } from "../data/eurostat.fixture";
import { MOTORWAYS } from "../data/motorwayChargers.fixture";
import { SAMPLE_PROMISES } from "../data/promises.fixture";
import { PromisesSchema } from "../data/promises";
import { LANGS } from "../state/url";
import { cardPictures } from "./cardPictures";
import { weakDescriptions } from "./descriptions.fixture";
import { inline, pageMarkdown } from "./markdown";
import { buildPages, PATHS, type SiteData, type StaticPage } from "./pages";
import { pageHash, staticFiles } from "./prerender";
import { pressFindings, pressPages } from "./pressPages";
import { cardLinks, shiftMonth } from "./report";
import { bareSite } from "./site.fixture";
import { llmsTxt } from "./sitemap";

/** Invented monthly totals up to `last`, every month in full: 65 % renewable. */
function energyTo(last: string): Periods {
  const months = Array.from({ length: 26 }, (_, index) => shiftMonth(last, index - 25));
  const block = (periods: string[]) => ({
    periods,
    generation: { hydro: periods.map(() => 650), gas: periods.map(() => 350) },
    consumption: {},
    load: periods.map(() => 1_200),
    coverage: { generation: periods.map(() => 1), load: periods.map(() => 1) },
  });
  return { version: 1, unit: "MWh", countries: { HR: { months: block(months), years: block(["2025"]) } } };
}

const plant = (id: string, name: string, country: string, mw: number) =>
  [id, name, "plants", country, 16, 45, `solar|${String(mw)}`] as [
    string,
    string,
    "plants",
    string,
    number,
    number,
    string,
  ];
const full = {
  energy: energyTo("2026-11"),
  energyUpdatedAt: "2026-12-28T06:00:00Z",
  promises: PromisesSchema.parse(SAMPLE_PROMISES),
  index: {
    version: 1 as const,
    fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
    rows: [
      plant("gem:L1:planned", "SE Buduća", "HR", 297),
      plant("gem:L3:planned", "SE Medijska", "BA", 125),
      plant("gem:L5:planned", "SE Bez roka", "HR", 20),
    ],
  },
  renewables: SAMPLE_RENEWABLES,
  air: { cities: [parsePatterns(AIR_PATTERNS_RAW, "zagreb")] },
  motorwayChargers: MOTORWAYS,
} satisfies Partial<SiteData>;
const site = bareSite(full);
const built = buildPages(site);
const html = (page: StaticPage): string =>
  page.lead + (page.figures ?? "") + page.sections.map((each) => each.html).join("");
const press = (from: SiteData, lang: "hr" | "en"): StaticPage => {
  const found = pressPages(from).find((page) => page.lang === lang);
  if (!found) throw new Error(`no press page in ${lang}`);
  return found;
};

describe("the page for journalists and researchers", () => {
  it("exists in both languages, each the other's twin, with descriptions that fit a search result", () => {
    const [hr, en] = [press(site, "hr"), press(site, "en")];
    expect([hr.path, en.path]).toEqual(["/za-novinare/", "/en/press/"]);
    expect([hr.alternatePath, en.alternatePath]).toEqual([en.path, hr.path]);
    expect(weakDescriptions([hr, en])).toEqual([]);
  });

  it.each(LANGS)("quotes what the target pages say, word for word (%s)", (lang) => {
    const findings = pressFindings(site, lang);
    expect(findings.map(({ key }) => key)).toEqual(["month", "promises", "official", "air", "motorways"]);
    for (const { key, html: said, href } of findings) {
      const target = built.find((page) => page.path === href);
      if (!target) throw new Error(`${key} leads to ${href}, which is not built`);
      if (key === "promises") continue; // counts, compared below
      const there = inline(`${target.description} ${html(target)}`, null);
      for (const [, paragraph = ""] of said.matchAll(/<p>(.*?)<\/p>/g))
        expect(there, key).toContain(inline(paragraph, null));
    }
    // the month's share stands in the report's own figures too, not only in its description
    const report = built.find((page) => page.path === PATHS[lang].report("2026-11"));
    expect(report && inline(html(report), null)).toContain("65");
  });

  it("counts Croatia's projects as the first table of their page does", () => {
    const said = pressFindings(site, "hr").find(({ key }) => key === "promises")?.html;
    expect(said).toBe(
      "<p>Hrvatski projekti koje pratimo: 2. Od toga radi: 0; rok prošao: 0; rok još traje: 1; bez javnog roka: 1.</p>",
    );
    const target = built.find((page) => page.path === PATHS.hr.promises);
    if (!target) throw new Error("no page of promises");
    expect(pageMarkdown(target, site)).toMatch(/\| Hrvatska \| – \| 1 \(297 MW\) \| 1 \(20 MW\) \| 2 \(/);
    // New Year's Day turns a promise that named the year, on both pages
    const later = pressFindings(bareSite({ ...full, builtAt: "2027-01-01T05:00:00Z" }), "hr");
    expect(later.find(({ key }) => key === "promises")?.html).toContain("rok prošao: 1; bez javnog roka: 1.");
  });

  it("leaves out a finding without its data, and stands without any", () => {
    const without = (key: keyof typeof full): string[] =>
      pressFindings(bareSite({ ...full, [key]: null }), "hr").map((each) => each.key);
    expect(without("energy")).not.toContain("month");
    expect(without("promises")).not.toContain("promises");
    expect(without("renewables")).not.toContain("official");
    expect(without("air")).not.toContain("air");
    expect(without("motorwayChargers")).not.toContain("motorways");
    const bare = press(bareSite(), "hr");
    expect(bare.sections[0]?.heading).toBe("Gdje je brojka za vašu temu?");
    expect(html(bare)).not.toContain("kartica.png");
    expect(html(bare)).not.toContain(PATHS.hr.promises);
  });

  it("says with every finding what it does not mean, and whose data it is", () => {
    const [findings] = press(site, "hr").sections;
    expect(findings?.html.match(/Što ovo ne znači:/g)).toHaveLength(5);
    expect(findings?.html.match(/Izvor: /g)).toHaveLength(5);
  });

  it("leads only to pages and files that are built", () => {
    for (const from of [site, bareSite()]) {
      const files = new Set([...staticFiles(from).keys(), ...cardPictures(from).keys()]);
      for (const lang of LANGS) {
        for (const [, href = ""] of html(press(from, lang)).matchAll(/href="(\/[^"]*)"/g)) {
          const file = href.slice(1) + (href.endsWith("/") ? "index.html" : "");
          expect(files.has(file), href).toBe(true);
        }
      }
    }
  });

  it("offers the latest month's card and the latest year's, and one card when they are the same", () => {
    expect(cardLinks(site, "hr").join("")).toMatch(/2026-11\/kartica\.png.*2025-12\/kartica\.png/);
    expect(cardLinks(bareSite({ ...full, energy: energyTo("2026-12") }), "hr")).toHaveLength(1);
  });

  it("does not look changed when only the day of the data moves", () => {
    const next = bareSite({
      ...full,
      energyUpdatedAt: "2026-12-29T06:00:00Z",
      builtAt: "2026-12-29T07:00:00Z",
    });
    for (const lang of LANGS) expect(pageHash(press(next, lang))).toBe(pageHash(press(site, lang)));
  });

  it("gives no permission in a source's name and does not mention support for the project", () => {
    for (const lang of LANGS) {
      const text = inline(html(press(site, lang)), null);
      expect(text).not.toMatch(/sponzor|donat|donaci|sponsor|KEKS/i);
      expect(text).not.toMatch(/slobodno objavite|smijete objaviti|free to publish|you may publish/i);
    }
  });

  it("keeps its findings and terms in the text copy, which asks nobody to cite this page itself", () => {
    const copy = pageMarkdown(press(site, "hr"), site);
    expect(copy).toContain("### Zimski zrak u Zagrebu");
    expect(copy).toContain("| Tokovi plina | [ENTSOG: uvjeti korištenja](https://transparency.entsog.eu/");
    expect(copy).not.toMatch(/<[a-z]/);
    expect(copy).not.toContain("Kako citirati (APA)");
  });

  it("is linked from the footer's neighbours: about, API, the list of reports, the promises and llms.txt", () => {
    for (const path of [PATHS.hr.about, PATHS.hr.api, PATHS.hr.reports, PATHS.hr.promises]) {
      const page = built.find((each) => each.path === path);
      expect(page && html(page), path).toContain('href="/za-novinare/"');
    }
    // a monthly report keeps its content, and so its date
    const report = built.find((page) => page.path === PATHS.hr.report("2026-11"));
    expect(report && html(report)).not.toContain("/za-novinare/");
    expect(staticFiles(site).get("zemlja/hr/index.html")).toContain('<a href="/za-novinare/">');
    expect(llmsTxt(site)).toContain("/en/press/");
  });
});
