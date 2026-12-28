/** "Punionice na autocestama": the side of the road is never mixed up, and what is not known is always said. */
import { describe, expect, it } from "vitest";

import { MOTORWAYS } from "../data/motorwayChargers.fixture";
import type { Motorway, MotorwayChargers } from "../data/motorwayChargers";
import { parseState } from "../state/url";
import { weakDescriptions } from "./descriptions.fixture";
import { pageMarkdown } from "./markdown";
import { motorwayLinks, motorwayPages, motorwayTeaser, shortName } from "./motorwayPages";
import { buildPages, type StaticPage } from "./pages";
import { bareSite } from "./site.fixture";
import { llmsTxt, sitemapFiles } from "./sitemap";

const site = bareSite({ motorwayChargers: MOTORWAYS });
const pages = motorwayPages(site);
const text = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const [hr, en] = pages as [StaticPage, StaticPage];
const section = (each: StaticPage, heading: string): string => {
  const found = each.sections.find((one) => one.heading === heading);
  if (!found) throw new Error(`no section ${heading}`);
  return found.html;
};
/** The page's lead with some motorways only. */
const leadOf = (...motorways: (Motorway | undefined)[]): string => {
  const data: MotorwayChargers = { ...MOTORWAYS, motorways: motorways.filter((one) => one !== undefined) };
  return text(motorwayPages(bareSite({ motorwayChargers: data }))[0]?.lead ?? "");
};
const [a1, a2, , a5] = MOTORWAYS.motorways;

describe("the page about charging along the motorways", () => {
  it("exists in both languages, each the other's twin, with descriptions that fit a search result", () => {
    expect(pages.map((page) => page.path)).toEqual(["/punionice-na-autocestama/", "/en/motorway-charging/"]);
    expect(hr.alternatePath).toBe(en.path);
    expect(en.alternatePath).toBe(hr.path);
    expect(weakDescriptions(pages)).toEqual([]);
    expect(JSON.stringify(pages)).not.toMatch(/undefined|NaN/);
  });

  it("opens with the longest stretch, once for both directions, and the unknown ones along it", () => {
    expect(text(hr.lead)).toContain(
      "bez punionice za koju znamo da je brza duga je oko 154 km: na A3, između odmorišta Gradna i Dragalić, u oba smjera. Na njoj ima punionica kojima brzina nije poznata, na odmorištima: Novoselec.",
    );
    expect(text(hr.lead)).toMatch(/preuzet 27\. ?(12\.|prosinca|pro) ?2026\. /);
    expect(text(en.lead)).toContain(
      "about 154 km: on the A3, between the rest areas Gradna and Dragalić, in both directions.",
    );
    for (const each of pages) expect(text(each.lead)).not.toMatch(/\.\./);
  });

  it("names one direction when only that one is the longest, and an end of the motorway as an end", () => {
    expect(leadOf(a1)).toContain(
      "146 km: na A1, smjer Ploče, od odmorišta Janjče do odmorišta Prokljan jug.",
    );
    expect(leadOf(a2)).toContain("61 km: na A2, smjer Zagreb, cijela autocesta");
    expect(leadOf(a5)).toContain("89 km: na A5, smjer Svilaj, cijela autocesta");
  });

  it("never says that there is no fast station, only that none is known", () => {
    for (const each of pages) {
      const all = text([each.lead, ...each.sections.map((one) => one.html)].join(" "));
      expect(all).not.toMatch(/bez brze|nema brze|without a fast|no fast/i);
    }
  });

  it("describes each direction in the order it is driven", () => {
    const html = section(hr, "A1 Zagreb – Ploče");
    const shown = text(html);
    expect(shown).toContain("smjer Ploče : oko 146 km, od odmorišta Janjče do odmorišta Prokljan jug");
    expect(shown).toContain(
      "smjer Zagreb : oko 140 km, od početka vožnje autocestom (Ploče) do odmorišta Vukova Gorica; na njoj su s nepoznatom brzinom: bez upisanog imena (442 km)",
    );
    const [, there = "", back = ""] = html.split("<table>").map(text);
    expect(there).toContain("A1, smjer Ploče Km");
    expect(there.indexOf("Vukova Gorica 57")).toBeLessThan(there.indexOf("Janjče 162"));
    expect(back).toContain("A1, smjer Zagreb Km");
    expect(back.indexOf("Sokolac istok 121")).toBeLessThan(back.indexOf("Vukova Gorica 57"));
    expect(back).not.toContain("Janjče");
    expect(there).toContain("brza, do 175 kW ELEN");
    expect(back).toContain("121 sporija, do 22 kW nije upisan");
    expect(back).toContain("nije poznata");
    expect(html).toContain("Tesla &lt;b&gt;");
  });

  it("says when a direction has no stop, and shows no empty table for it", () => {
    const html = section(hr, "A2 Macelj – Zagreb");
    expect(text(html)).toContain(
      "smjer Zagreb : cijela autocesta, oko 61 km; u ovom smjeru nije upisano nijedno odmorište s punionicom",
    );
    expect(html.match(/<table>/g)).toHaveLength(1);
    expect(text(html)).toContain("brza, snaga nije upisana");
  });

  it("draws the way to the end on the lower lane, as traffic keeps right", () => {
    const html = section(hr, "A2 Macelj – Zagreb");
    expect(html).toContain('<path class="fast" d="M65.6 12h0"/>');
    // the open stretch runs from the Zagreb end back to Lepa Bukva
    expect(html).toContain('<path class="gap" d="M1000.0 12H65.6"/>');
    expect(html).toContain('<path class="gap" d="M0.0 40H1000.0"/>');
    expect(html).not.toContain("style=");
    // the key names only what is drawn
    expect(html).not.toContain('<i class="unknown">');
    expect(section(hr, "A3 Bregana – Lipovac")).toContain('<i class="unknown">');
  });

  it("compares the directions, each linked to its motorway, and names the motorways without a stop", () => {
    const html = section(hr, "Gdje je najduža dionica bez poznate brze punionice?");
    expect(html.match(/<tr>/g)).toHaveLength(1 + 3 * 2);
    expect(text(html)).toContain("A1, smjer Zagreb 140 km 3 1");
    expect(html).toContain('href="#a1-zagreb-ploce"');
    const none = "Na kojim autocestama nije upisana nijedna punionica?";
    expect(text(section(hr, none))).toContain("Na autocesti A5 nije upisano");
    expect(text(section(hr, none))).toContain("To ne znači da je ondje nema");
    const all = motorwayPages(
      bareSite({ motorwayChargers: { ...MOTORWAYS, motorways: MOTORWAYS.motorways.slice(0, 3) } }),
    );
    expect(all[0]?.sections.map((one) => one.heading)).not.toContain(none);
  });

  it("opens each stop's station on the map", () => {
    const [link] = /href="([^"#]+)"/.exec(section(hr, "A1 Zagreb – Ploče"))?.slice(1) ?? [];
    const state = parseState(
      new URL((link ?? "").replaceAll("&amp;", "&"), "https://karta.example").search,
      "hr",
    );
    expect(state.selected).toBe("osm:node/57");
    expect(state.layers.has("chargers")).toBe(true);
    expect(state.view).toMatchObject({ lat: 45.25, lng: 15.5 });
  });

  it("shortens names without losing the side", () => {
    expect(shortName("Odmorište Sokolac - zapad")).toBe("Sokolac zapad");
    expect(shortName("Krka istok")).toBe("Krka istok");
  });

  it("answers its questions with words the page itself shows, and names its sources", () => {
    for (const each of pages) {
      const shown = text([each.lead, ...each.sections.map((one) => one.html)].join(" "));
      const faq = each.jsonLd[1] as { mainEntity: { acceptedAnswer: { text: string } }[] };
      expect(faq.mainEntity).toHaveLength(3);
      for (const question of faq.mainEntity)
        for (const sentence of question.acceptedAnswer.text.split(/(?<=\.) (?=[A-ZČŠŽ])/))
          expect(shown).toContain(sentence);
      const twin = pageMarkdown(each, site);
      expect(twin).toContain("openstreetmap.org/copyright");
      expect(twin).toContain("hac.hr");
      expect(twin).toContain("koncar.hr");
      // the drawing's labels stay out of it, and the only tag is the invented operator's name
      expect(twin).not.toMatch(/[←→]/);
      expect(twin.replaceAll("Tesla <b>", "")).not.toMatch(/<[a-z]/);
    }
  });

  it("mentions the hand-kept list only when a stop comes from it", () => {
    expect(text(hr.lead)).toContain("ručnog popisa");
    expect(leadOf(a2)).not.toContain("ručnog popisa");
  });

  it("is linked from Croatia's page alone among the countries, the sitemap and llms.txt", () => {
    const built = buildPages(site);
    const linking = (path: string): boolean =>
      (built.find((each) => each.path === path)?.sections ?? []).some((one) =>
        one.html.includes('href="/punionice-na-autocestama/"'),
      );
    expect(linking("/zemlja/hr/")).toBe(true);
    expect(linking("/zemlja/si/")).toBe(false);
    const xml = sitemapFiles("https://karta.example", built, site.current.createdAt)
      .map((file) => file.xml)
      .join("");
    for (const each of pages) expect(xml).toContain(`<loc>https://karta.example${each.path}</loc>`);
    expect(llmsTxt(site)).toContain("/en/motorway-charging/");
    // the page about all stations is not in this build, so nothing leads there
    expect((hr.doors ?? []).map((door) => door.href)).not.toContain("/punionice/");
  });

  it("does not exist, and nothing links to it, while the build lacks the file", () => {
    expect(motorwayPages(bareSite())).toEqual([]);
    expect(motorwayLinks(bareSite(), "hr")).toEqual([]);
    expect(motorwayTeaser(bareSite(), "hr")).toEqual([]);
  });
});
