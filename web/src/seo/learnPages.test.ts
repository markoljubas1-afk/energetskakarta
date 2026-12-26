import { describe, expect, it } from "vitest";

import { askedGasPicture } from "../share/gasCard";
import { LANGS } from "../state/url";
import { parseState } from "../state/url";
import { STORIES, STORY_KEYS } from "../stories/stories";
import { weakDescriptions } from "./descriptions.fixture";
import { LEARN_COPY, learnPage } from "./learnPages";
import { renderPage } from "./html";
import { pageMarkdown } from "./markdown";
import { e } from "./markup";
import { buildPages } from "./pages";
import { PATHS } from "./site";
import { bareSite } from "./site.fixture";

describe("the learning corner", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(buildPages(bareSite()))).toEqual([]);
  });

  it("is a page in both languages, each pointing at the other", () => {
    const pages = buildPages(bareSite());
    const hr = pages.find((page) => page.path === "/edukacija/");
    const en = pages.find((page) => page.path === "/en/learn/");
    expect(hr?.alternatePath).toBe("/en/learn/");
    expect(en?.alternatePath).toBe("/edukacija/");
    expect(PATHS.hr.learn).toBe("/edukacija/");
  });

  it("explains the same terms, in the same order, in both languages", () => {
    expect(LEARN_COPY.en.terms).toHaveLength(LEARN_COPY.hr.terms.length);
    expect(LEARN_COPY.en.journey).toHaveLength(LEARN_COPY.hr.journey.length);
    expect(LEARN_COPY.en.tries.map(([, , params]) => params)).toEqual(
      LEARN_COPY.hr.tries.map(([, , params]) => params),
    );
  });

  it("answers its questions on the page and marks the same ones up as an FAQ", () => {
    for (const lang of LANGS) {
      const page = learnPage(bareSite(), lang);
      const copy = LEARN_COPY[lang];
      const section = page.sections.find((each) => each.heading === copy.faqHeading);
      const faq = page.jsonLd.find((doc) => doc["@type"] === "FAQPage") as
        { mainEntity: { name: string; acceptedAnswer: { text: string } }[] } | undefined;
      expect(faq?.mainEntity).toHaveLength(copy.faq.length);
      for (const entry of faq?.mainEntity ?? []) {
        // every marked-up question and answer is on the page itself
        expect(section?.html).toContain(`<summary>${e(entry.name)}</summary>`);
        expect(section?.html).toContain(`<p>${e(entry.acceptedAnswer.text)}</p>`);
      }
    }
    expect(LEARN_COPY.en.faq).toHaveLength(LEARN_COPY.hr.faq.length);
  });

  it("links only to views the map understands", () => {
    for (const lang of LANGS) {
      const page = learnPage(bareSite(), lang);
      const links = [
        ...page.sections
          .map((section) => section.html)
          .join("")
          .matchAll(/href="([^"]+)"/g),
      ].map((match) => match[1] ?? "");
      const stories = links.filter((link) => link.includes("story="));
      // the fixture release has no routes, so the story that needs one is not offered
      const playable = STORY_KEYS.filter((key) => STORIES[key].route === undefined);
      expect(playable).not.toContain("kilovatsat");
      expect(
        stories.map((link) => parseState(new URL(link, "https://karta.test").search, lang).story),
      ).toEqual(["kad-ispadne-vod", ...playable]); // the N-1 section's own door, then the stories' list
      // the solar section's own links open the solar layer: the calculator, and the house on a place
      const solar = links.filter((link) => link.includes("solar"));
      expect(
        solar.map((link) => [...parseState(new URL(link, "https://karta.test").search, lang).layers]),
      ).toEqual([
        ["lines", "solar"],
        ["lines", "solar"],
      ]);
      expect(solar.map((link) => link.includes("sun="))).toEqual([false, true]);
      // the section on negative prices opens the hourly prices; it comes before the "try it" list
      // links out of the site are the two Regulations behind the 50 hertz, the Regulation and the ENTSO-E report behind the N-1 section, the documents the gas, pumped storage
      // and battery sections' figures are from, and nothing else
      const external = links.filter((link) => link.startsWith("https://"));
      expect(external).toEqual([
        ...LEARN_COPY[lang].hertzSources.map(([, url]) => url),
        LEARN_COPY[lang].n1Source[1],
        LEARN_COPY[lang].n1Incident[1],
        ...[
          ...LEARN_COPY[lang].gasSources,
          ...LEARN_COPY[lang].gasPathSources,
          ...LEARN_COPY[lang].pumpedSources,
          ...LEARN_COPY[lang].batterySources,
        ].map(([, url]) => url),
      ]);
      // the path of gas opens the map on a place: the wells of Podravina, then the northern Adriatic
      const places = links.filter((link) => link.includes("extraction") && link.includes("v="));
      expect(
        places.map((link) => {
          const state = parseState(new URL(link.replaceAll("&amp;", "&"), "https://karta.test").search, lang);
          return [[...state.layers].sort(), state.view?.zoom];
        }),
      ).toEqual([
        [["extraction"], 11],
        [["extraction", "pipelines"], 9],
      ]);
      // the gas section's cards: the gas layer over the pipelines, and the picture of the storage
      const gas = links.filter((link) => !link.startsWith("https://") && link.includes("gas"));
      expect(gas).toHaveLength(2);
      const gasMap = parseState(new URL(gas[0] ?? "", "https://karta.test").search, lang);
      expect([...gasMap.layers]).toEqual(expect.arrayContaining(["lines", "pipelines", "gas"]));
      expect(askedGasPicture(new URL(gas[1] ?? "", "https://karta.test").search)).toBe("gas");
      const [price, ...views] = links.filter(
        (link) =>
          !link.includes("story=") &&
          !link.includes("solar") &&
          !link.includes("gas") &&
          !(link.includes("extraction") && link.includes("v=")) &&
          !link.includes("battery") &&
          !link.includes("kv=") &&
          !link.includes("pumped_storage") &&
          !link.startsWith("https://"),
      );
      expect(parseState(new URL(price ?? "", "https://karta.test").search, lang).live).toBe(true);
      expect(views).toHaveLength(LEARN_COPY[lang].tries.length);
      for (const [index, link] of views.entries()) {
        const asked = LEARN_COPY[lang].tries[index]?.[2] ?? {};
        const state = parseState(new URL(link.replaceAll("&amp;", "&"), "https://karta.test").search, lang);
        // every layer the link names is one the map has, and it ends up switched on
        for (const layer of (asked.l ?? "").split(",").filter(Boolean)) {
          expect([...state.layers], link).toContain(layer);
        }
        expect(state.live, link).toBe(asked.live === "1");
      }
    }
  });

  it("tells natural gas in six sentences, the same figures in both languages, each with its source", () => {
    const figures = (text: string): string[] =>
      (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((figure) => figure.replace(",", "."));
    expect(LEARN_COPY.hr.gas).toHaveLength(6);
    expect(LEARN_COPY.en.gas).toHaveLength(6);
    for (const [index, sentence] of LEARN_COPY.hr.gas.entries()) {
      expect(figures(LEARN_COPY.en.gas[index] ?? ""), sentence).toEqual(figures(sentence));
    }
    expect(LEARN_COPY.en.gasSources.map(([, url]) => url)).toEqual(
      LEARN_COPY.hr.gasSources.map(([, url]) => url),
    );
    const section = learnPage(bareSite(), "hr").sections.find(
      (each) => each.heading === "Prirodni plin u šest rečenica",
    );
    expect(section?.html).toContain("69 % s terminala");
    expect(section?.html).toMatch(
      /<p>Izvori: <a href="https:\/\/sabor\.hr\/[^"]+" rel="noopener">HERA, Godišnje izvješće za 2024\./,
    );
    expect(section?.html).toContain('<a href="/?l=lines%2Cpipelines%2Cgas">Plin na karti</a>');
    expect(section?.html).toContain('<a href="/?pic=gas">Slika za dijeljenje: zalihe plina</a>');
  });

  it("tells the path of gas in six stations, the same figures in both languages, each with its source", () => {
    const figures = (text: string): string[] =>
      (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((figure) => figure.replace(/[.,]/g, ""));
    expect(LEARN_COPY.hr.gasPath).toHaveLength(6);
    expect(LEARN_COPY.en.gasPath).toHaveLength(6);
    for (const [index, sentence] of LEARN_COPY.hr.gasPath.entries()) {
      expect(figures(LEARN_COPY.en.gasPath[index] ?? ""), sentence).toEqual(figures(sentence));
    }
    expect(LEARN_COPY.en.gasPathSources.map(([, url]) => url)).toEqual(
      LEARN_COPY.hr.gasPathSources.map(([, url]) => url),
    );
    const section = learnPage(bareSite(), "hr").sections.find(
      (each) => each.heading === "Put plina: od bušotine do štednjaka",
    );
    expect(section?.html).toContain("jedina kompresorska stanica u sustavu, u Velikoj Ludini");
    expect(section?.html).toContain('rel="noopener">Plinacro: kompresorska stanica</a>');
    expect(section?.html).toContain(">Bušotine u Podravini</a>");
  });

  it("tells pumped storage in five sentences, the same figures in both languages, and opens it on the map", () => {
    const figures = (text: string): string[] =>
      (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((figure) => figure.replace(/[.,]/g, ""));
    expect(LEARN_COPY.hr.pumped).toHaveLength(5);
    expect(LEARN_COPY.en.pumped).toHaveLength(5);
    for (const [index, sentence] of LEARN_COPY.hr.pumped.entries()) {
      expect(figures(LEARN_COPY.en.pumped[index] ?? ""), sentence).toEqual(figures(sentence));
    }
    // HEP's own figures for the plant (generating 276, pumping 240 MW, 430 GWh, 1984) and the EIA's 79 %
    // 1984 + 276 + 240 + 430 in the plant's sentence, 2019 + 79 in the losses
    expect(figures(LEARN_COPY.hr.pumped[4] ?? "")).toEqual(["10", "1984", "276", "240", "430"]);
    expect(figures(LEARN_COPY.hr.pumped[3] ?? "")).toEqual(["2019", "79"]);
    expect(LEARN_COPY.en.pumpedSources.map(([, url]) => url)).toEqual(
      LEARN_COPY.hr.pumpedSources.map(([, url]) => url),
    );
    for (const lang of LANGS) {
      const section = learnPage(bareSite(), lang).sections.find(
        (each) => each.heading === LEARN_COPY[lang].pumpedHeading,
      );
      const links = [...(section?.html ?? "").matchAll(/href="([^"]+)"/g)]
        .map((match) => match[1] ?? "")
        .filter((link) => !link.startsWith("https://"));
      const states = links.map((link) =>
        parseState(new URL(link.replaceAll("&amp;", "&"), "https://karta.test").search, lang),
      );
      // both cards show only pumped storage over the grid; the first one on Velebit, close enough to see it
      expect(states.map((state) => [...state.technologies])).toEqual([
        ["pumped_storage"],
        ["pumped_storage"],
      ]);
      expect(states.map((state) => [...state.layers].sort())).toEqual([
        ["lines", "plants"],
        ["lines", "plants"],
      ]);
      expect(states[0]?.view?.zoom).toBe(10);
      expect(states[1]?.view).toBeNull();
    }
  });

  it("puts every section in one of four chapters, in the page's order, each link to a section that is there", () => {
    for (const lang of LANGS) {
      const page = learnPage(bareSite(), lang);
      const chapters = page.chapters?.list ?? [];
      expect(chapters).toHaveLength(4);
      expect(chapters.flatMap((chapter) => chapter.headings)).toEqual(
        page.sections.map((section) => section.heading),
      );
      const html = renderPage(page, bareSite());
      const index = /<nav class="chapters"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? "";
      const links = [...index.matchAll(/href="#([^"]+)"/g)].map((match) => match[1] ?? "");
      expect(links).toHaveLength(page.sections.length);
      for (const id of links) expect(html).toContain(`<h2 id="${id}">`);
    }
    // the anchors that were there before the chapters still are
    const html = renderPage(learnPage(bareSite(), "hr"), bareSite());
    for (const heading of ["journeyHeading", "n1Heading", "gasPathHeading", "termsHeading"] as const)
      expect(html).toContain(`>${LEARN_COPY.hr[heading]}</a>`);
  });

  it("tells why 50 hertz with the Regulations' figures, the same in both languages", () => {
    const figures = (text: string): string[] =>
      (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((figure) => figure.replace(",", "."));
    const { hr, en } = LEARN_COPY;
    expect(en.hertz).toHaveLength(hr.hertz.length);
    for (const [index, sentence] of hr.hertz.entries())
      expect(figures(en.hertz[index] ?? ""), sentence).toEqual(figures(sentence));
    // Annex III of 2017/1485: ± 50, 200 and 800 mHz; the Annex of 2017/2196: 5 % at 49 Hz, 45 % at 48 Hz, 6 steps
    expect(figures(hr.hertz[2] ?? "")).toEqual(["49.95", "50.05", "0.2", "50", "0.8"]);
    expect(figures(hr.hertz[3] ?? "")).toEqual(["49", "5", "48", "45", "6"]);
  });

  it("carries its glossary as structured data", () => {
    const [terms] = learnPage(bareSite(), "hr").jsonLd;
    expect(terms?.["@type"]).toBe("DefinedTermSet");
    expect(terms?.hasDefinedTerm).toHaveLength(LEARN_COPY.hr.terms.length);
  });

  it("offers the story with the travelling light once the release has routes", () => {
    const site = bareSite();
    const withRoutes = { ...site, current: { ...site.current, routes: "builds/x/routes.json" } };
    const html = learnPage(withRoutes, "hr")
      .sections.map((section) => section.html)
      .join("");
    expect(html).toContain('href="/?story=kilovatsat"');
    expect(html).toContain("Put jednog kilovatsata");
  });

  it("offers the time machine, some decades back, once the release has a timeline", () => {
    const site = bareSite();
    const html = (current: typeof site.current) =>
      learnPage({ ...site, current }, "hr")
        .sections.map((section) => section.html)
        .join("");
    expect(html(site.current)).not.toContain("Vremeplov");
    const withTimeline = html({ ...site.current, timeline: "builds/x/timeline.json" });
    expect(withTimeline).toContain(">Vremeplov</a>");
    const link = /href="([^"]+)">Vremeplov/.exec(withTimeline)?.[1] ?? "";
    const state = parseState(new URL(link.replaceAll("&amp;", "&"), "https://karta.test").search, "hr");
    expect(state.year).toBe(1960);
    expect([...state.layers]).toContain("plants");
  });

  it("folds its glossary term by term, starts stories from cards, and sends a roof to the calculator", () => {
    const html = learnPage(bareSite(), "hr")
      .sections.map((section) => section.html)
      .join("");
    expect(html.match(/<details><summary>/g)).toHaveLength(
      LEARN_COPY.hr.terms.length + LEARN_COPY.hr.faq.length,
    );
    expect(html).toContain("<summary>Instalirana snaga</summary>");
    expect(html).not.toContain("<dl>");
    // a story card: an icon, the title as the link, what it is about, and what the card does
    expect(html).toMatch(
      /<li><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><a href="\/\?story=put-struje">[^<]+<\/a> <span>[^<]+<\/span> <em>Pokreni priču<\/em><\/li>/,
    );
    expect(html).toContain('class="callout"');
    expect(html).toContain('<a href="/?l=lines%2Csolar">Izračunaj na karti</a>');
    // and to the house with panels, opened on an example place
    expect(html).toMatch(
      /<a href="\/\?l=lines%2Csolar&amp;v=[^"]+&amp;sun=[^"]+">Kuća s panelima: kamo ide struja<\/a>/,
    );
  });

  it("folds the six long lessons after their first fact, with the map's cards in sight and nothing lost in Markdown", () => {
    for (const lang of LANGS) {
      const copy = LEARN_COPY[lang];
      const page = learnPage(bareSite(), lang);
      const markdown = pageMarkdown(page, bareSite());
      const folded = page.sections.filter((section) => section.html.includes('<details class="lesson">'));
      expect(folded.map((section) => section.heading)).toEqual([
        copy.n1Heading,
        copy.solarHeading,
        copy.gasHeading,
        copy.gasPathHeading,
        copy.pumpedHeading,
        copy.batteryHeading,
      ]);
      for (const { html } of folded) {
        expect(html).toMatch(/^<p>[^<]+<\/p><details class="lesson"><summary>[^<]+<\/summary>/);
        expect(html.split("</details>")[1]).toContain('<ul class="doors">');
      }
      for (const facts of [copy.solar, copy.gas, copy.gasPath, copy.pumped, copy.battery]) {
        for (const fact of facts) expect(markdown).toContain(fact);
      }
      for (const [question] of copy.n1Cards) expect(markdown).toContain(question);
      for (const [, url] of [...copy.gasSources, ...copy.gasPathSources, ...copy.batterySources])
        expect(markdown).toContain(url);
      // what the diagrams are not stays with the diagrams
      const n1 = folded[0]?.html ?? "";
      expect(n1.indexOf(e(copy.n1Note))).toBeLessThan(n1.indexOf("</details>"));
      expect(n1.indexOf(e(copy.n1Note))).toBeGreaterThan(0);
    }
  });

  it("tells battery storage in six sentences with the same figures in both languages", () => {
    const figures = (text: string): string[] => text.match(/\d+(?:[.,]\d+)?/g) ?? [];
    const { hr, en } = LEARN_COPY;
    expect(hr.battery).toHaveLength(6);
    expect(en.battery).toHaveLength(hr.battery.length);
    for (const [index, sentence] of hr.battery.entries()) {
      // the same figures, in the same order (a decimal comma in Croatian, a point in English)
      expect(figures(en.battery[index] ?? "").map((f) => f.replace(".", ","))).toEqual(figures(sentence));
    }
    expect(figures(hr.battery[3] ?? "")).toEqual(["2019", "82", "79"]);
    expect(figures(hr.battery[5] ?? "")).toEqual(["4", "2026", "60", "120", "110", "50"]);
    for (const lang of LANGS) {
      const copy = LEARN_COPY[lang];
      const page = learnPage(bareSite(), lang);
      const headings = page.sections.map((section) => section.heading);
      // water as a battery first, then the batteries themselves
      expect(headings.indexOf(copy.batteryHeading)).toBe(headings.indexOf(copy.pumpedHeading) + 1);
      const html = page.sections.find((section) => section.heading === copy.batteryHeading)?.html ?? "";
      // the one map card: batteries over the lines, nothing else, and no place picked
      const [link = ""] = [...html.matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1] ?? "");
      const state = parseState(new URL(link.replaceAll("&amp;", "&"), "https://karta.test").search, lang);
      expect([...state.technologies]).toEqual(["battery"]);
      expect([...state.layers].sort()).toEqual(["lines", "plants"]);
      expect(state.view).toBeNull();
    }
  });

  it("explains N-1 on the made-up network, after the journey, the same in both languages", () => {
    for (const lang of LANGS) {
      const copy = LEARN_COPY[lang];
      const page = learnPage(bareSite(), lang);
      const headings = page.sections.map((section) => section.heading);
      expect(headings.indexOf(copy.n1Heading)).toBe(headings.indexOf(copy.journeyHeading) + 1);
      const html = page.sections.find((section) => section.heading === copy.n1Heading)?.html ?? "";
      expect(html.match(/<figure /g)).toHaveLength(4);
      expect(html.match(/<li><b>/g)).toHaveLength(6);
      // the Regulation, in the page's language, read in the original (art. 3, 18, 33, 72)
      expect(copy.n1Source[1]).toBe(
        `https://eur-lex.europa.eu/legal-content/${lang.toUpperCase()}/TXT/?uri=CELEX:32017R1485`,
      );
      // the incident of 21 June 2024, from ENTSO-E's final report
      expect(copy.n1Incident[1]).toMatch(/^https:\/\/www\.entsoe\.eu\//);
      // two doors: the story told on the real grid, then the grid on the map
      const [story = "", link = ""] = [...html.matchAll(/href="(\/[^"]*)"/g)].map((match) => match[1] ?? "");
      expect(
        parseState(new URL(story.replaceAll("&amp;", "&"), "https://karta.test").search, lang).story,
      ).toBe("kad-ispadne-vod");
      // the map link: lines and substations of 220 kV and up, nothing else switched on
      const state = parseState(new URL(link.replaceAll("&amp;", "&"), "https://karta.test").search, lang);
      expect([...state.layers].sort()).toEqual(["lines", "substations"]);
      expect([...state.voltages].sort()).toEqual(["220-379", "380+"]);
    }
    expect(LEARN_COPY.en.n1Cards).toHaveLength(LEARN_COPY.hr.n1Cards.length);
  });

  it("counts the paths under each picture from the graph, in words of the page's language", () => {
    const captions = (lang: "hr" | "en"): string[] => {
      const copy = LEARN_COPY[lang];
      const html = learnPage(bareSite(), lang).sections.find((s) => s.heading === copy.n1Heading)?.html ?? "";
      return [...html.matchAll(/<figcaption><p>([\s\S]*?)<\/p><\/figcaption>/g)].map((m) =>
        (m[1] ?? "").replace(/<[^>]+>/g, ""),
      );
    };
    const hr = captions("hr");
    expect(hr[0]).toContain("Grad 1: 2 neovisna puta; Grad 2: 2 neovisna puta.");
    expect(hr[1]).toContain("Grad 1: 2 neovisna puta; Grad 2: 1 neovisni put.");
    expect(hr[2]).toContain("Grad 1: 2 neovisna puta; Grad 2: 1 neovisni put.");
    expect(hr[3]).toContain("Grad 1: 2 neovisna puta; Grad 2: nema puta, bez struje.");
    const en = captions("en");
    expect(en[1]).toContain("City 1: 2 independent paths; City 2: 1 independent path.");
    expect(en[3]).toContain("City 1: 2 independent paths; City 2: no path, no power.");
  });
});
