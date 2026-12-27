import { weakDescriptions } from "./descriptions.fixture";
import { SOURCE_TERMS } from "./license";
import { describe, expect, it } from "vitest";

import type { GeoSite } from "../data/geothermal";
import { SAMPLE_GEOTHERMAL, SAMPLE_PLANT_STATS } from "../data/geothermal.fixture";
import { SAMPLE_GEOTHERMAL_STATS } from "../data/geothermalStats.fixture";
import { SAMPLE_SPRINGS } from "../data/springs.fixture";
import { SAMPLE_TIMELINE } from "../data/timeline.fixture";
import { geothermalPages, geothermalSentence, hasGeothermal } from "./geothermal";
import { homeBody } from "./home";
import { pageMarkdown } from "./markdown";
import { bareSite } from "./site.fixture";
import { buildPages, PATHS, type SiteData, type StaticPage } from "./pages";
import { llmsTxt } from "./sitemap";

const site: SiteData = bareSite({ timeline: SAMPLE_TIMELINE, geothermal: SAMPLE_GEOTHERMAL });

const page = (lang: "hr" | "en"): StaticPage => {
  const found = geothermalPages(site).find((p) => p.lang === lang);
  if (!found) throw new Error("no page");
  return found;
};
/** Intl writes non-breaking spaces in numbers (L-052); compare with plain spaces. */
const plain = (value: string): string => value.replace(/[\u00a0\u202f]/g, " ");
const text = (p: StaticPage): string =>
  plain([p.lead, ...p.sections.map((s) => s.heading + s.html)].join(" "));

describe("geothermal page", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(geothermalPages(site))).toEqual([]);
  });

  it("exists in both languages, each pointing at the other", () => {
    expect(page("hr").path).toBe("/geotermalna-energija/");
    expect(page("hr").alternatePath).toBe("/en/geothermal-energy/");
    expect(page("en").path).toBe(PATHS.en.geothermal);
  });

  it("leads with what runs today and what is coming, to one decimal", () => {
    expect(plain(page("hr").lead)).toContain(
      "<p>U Hrvatskoj u pogonu: 16,5 MW geotermalne struje i 1 lokacija koja koristi geotermalnu toplinu.</p><p>U pripremi su elektrane od ukupno 98 MW.</p><p>Potencijal za grijanje potvrđen je u 1 gradu.</p>",
    );
    expect(plain(page("en").lead)).toContain(
      "In Croatia, in operation: 16.5 MW of geothermal electricity and 1 site using geothermal heat.",
    );
  });

  it("says under the sites in operation how much heat they gave in a year, and who counted it", () => {
    const running = (lang: "hr" | "en"): string => plain(page(lang).sections[0]?.html ?? "");
    expect(running("hr")).toContain(
      "U 2025. u Hrvatskoj je iz 1,5 milijuna m³ geotermalne vode dobiveno 39,27 GWh topline (<a",
    );
    expect(running("en")).toContain(
      "In 2025 Croatia obtained 39.27 GWh of heat from 1.5 million m³ of geothermal water (<a",
    );
    expect(running("hr")).toContain(">Agencija za ugljikovodike</a>)");
  });

  it("agrees the Croatian nouns with their numbers and leaves out empty sentences", () => {
    const twice = (s: GeoSite): boolean =>
      (s.kind === "heat" && s.status === "operating") || s.status === "potential_confirmed";
    const more: SiteData = {
      ...site,
      geothermal: {
        ...SAMPLE_GEOTHERMAL,
        sites: SAMPLE_GEOTHERMAL.sites
          .filter((s) => s.status !== "project")
          .flatMap((s) => (twice(s) ? [s, { ...s, id: `${s.id}-2` }] : [s])),
      },
    };
    const hr = geothermalPages(more).find((p) => p.lang === "hr");
    expect(hr && plain(hr.lead)).toBe(
      "<p>U Hrvatskoj u pogonu: 16,5 MW geotermalne struje i 2 lokacije koje koriste geotermalnu toplinu.</p><p>Potencijal za grijanje potvrđen je u 2 grada.</p>" +
        '<p><a href="/?story=geotermalna">Vođena priča na karti: Toplina ispod nas</a></p>',
    );
    expect(page("en").lead).toContain(
      '<a href="/en/?story=geotermalna">Guided story on the map: The heat beneath us</a>',
    );
  });

  it("lists sites by phase with their own sources, then the potential, the cascade and the sources", () => {
    const hr = page("hr");
    expect(hr.sections.map((s) => s.heading)).toEqual([
      "U pogonu",
      "Projekti",
      "Potvrđen potencijal za grijanje",
      "Lokalni projekti",
      "Potencijal: toplinski tok",
      "Kako se toplina koristi: kaskada",
      "Izvori",
    ]);
    const all = text(hr);
    expect(all).toContain('<strong>Velika 1</strong> (Velika Ciglena, 16,5 MW) (<a href="https://a"');
    // a site named after its place does not say the place twice
    expect(all).toContain("<strong>Topusko</strong> (≈ 65 °C)");
    expect(all).toContain("iz 40 mjerenja u okviru karte, samo unutar 75 km od mjerenja");
    expect(all).toContain("grijanje grada (toplinarstvo) (70–90 °C)");
    expect(all).toContain("GHFDB</a> (CC-BY-4.0)");
    expect(all).toContain(`href="/?l=lines,substations,geothermal"`);
    const dataset = page("en").jsonLd[0] as { "@type": string; isBasedOn: string[] };
    expect(dataset["@type"]).toBe("Dataset");
    expect(dataset.isBasedOn).toContain("https://doi.org/x");
    expect((dataset as { license?: unknown }).license).toBe(SOURCE_TERMS.ccBy);
    expect(all).toContain("CC BY 4.0, uz navođenje GridAtlasa");
  });

  it("is linked from the home page, the transition page and llms.txt, and converts cleanly to Markdown", () => {
    expect(homeBody(site, "hr")).toContain(`href="/geotermalna-energija/"`);
    const transition = buildPages(site).find((p) => p.path === PATHS.hr.transition);
    expect(transition && text(transition)).toContain(`href="/geotermalna-energija/"`);
    expect(llmsTxt(site)).toContain("/en/geothermal-energy/");
    const md = pageMarkdown(page("hr"), site);
    expect(md).not.toMatch(/<[a-z][^>]*>/);
    expect(md).toContain("# Geotermalna energija u Hrvatskoj i zemljama karte");
  });

  it("has no page and no links without the geothermal document", () => {
    const bare: SiteData = { ...site, geothermal: null };
    expect(hasGeothermal(bare)).toBe(false);
    expect(geothermalPages(bare)).toEqual([]);
    expect(homeBody(bare, "hr")).not.toContain("/geotermalna-energija/");
    expect(llmsTxt(bare)).not.toContain("geothermal-energy");
  });
});

describe("geothermal energy in the map's countries (Eurostat, G-1)", () => {
  const withStats: SiteData = { ...site, geothermalStats: SAMPLE_GEOTHERMAL_STATS };
  const stopped: SiteData = {
    ...withStats,
    geothermal: {
      ...SAMPLE_GEOTHERMAL,
      sites: SAMPLE_GEOTHERMAL.sites.map((s) =>
        s.id === "velika-1" ? { ...s, status: "stopped" as const } : s,
      ),
    },
  };
  const statsOf = (from: SiteData, lang: "hr" | "en"): string => {
    const found = geothermalPages(from).find((p) => p.lang === lang);
    const section = found?.sections.find((s) =>
      s.heading.startsWith(lang === "hr" ? "Geotermalna" : "Geothermal"),
    );
    return plain(section ? section.heading + section.html : "");
  };

  it("tables the countries that use geothermal energy, by electricity, heat, then capacity", () => {
    const hr = statsOf(withStats, "hr");
    expect(hr).toContain("Službene brojke Eurostata za 2024.:");
    const names = [...hr.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((match) => match[1]);
    expect(names).toEqual(["Italija", "Mađarska", "Slovenija", "Austrija", "Hrvatska", "Srbija"]);
    expect(hr).toContain(
      `<th scope="row">Italija</th><td class="num">5.675</td><td class="num">771,8</td><td class="num">1.237</td>`,
    );
    expect(hr).toContain(`<th scope="row">Austrija</th><td class="num">0</td><td class="num">0,25</td>`);
    expect(hr).toContain("Neto snaga elektrana (MW)");
    // capacity without production: the two figures, and no reason the source does not give
    expect(hr).toContain(
      "<p>Austrija: prijavljeno 0,25 MW neto snage elektrana, proizvodnja 0 GWh u 2024.</p>",
    );
    expect(hr).toContain(
      "<p>Hrvatska: prijavljeno 10 MW neto snage elektrana, proizvodnja 0 GWh u 2024.</p>",
    );
    expect(hr).toContain(
      "<p>Bez geotermalne energije u brojkama za 2024.: Bosna i Hercegovina, Crna Gora, Albanija i Kosovo.</p>",
    );
    expect(statsOf(withStats, "en")).toContain("Bosnia and Herzegovina, Montenegro, Albania, and Kosovo.");
  });

  it("explains Croatia's listed capacity with the stopped plant of the site list", () => {
    expect(statsOf(stopped, "hr")).toContain(
      "<p>Hrvatska: prijavljeno 10 MW neto snage elektrana, proizvodnja 0 GWh u 2024. Popis lokacija gore navodi 16,5 MW instalirane snage elektrana koje trenutačno ne rade.</p>",
    );
    expect(statsOf(stopped, "en")).toContain(
      "Croatia: 10 MW of net capacity listed, 0 GWh generated in 2024. The site list above gives 16.5 MW of installed capacity in plants not running at present.",
    );
  });

  it("names the three datasets, covers the ten countries and dates the page by the newer source", () => {
    const found = geothermalPages(withStats).find((p) => p.lang === "en");
    if (!found) throw new Error("no page");
    const dataset = found.jsonLd[0] as {
      spatialCoverage: unknown[];
      isBasedOn: string[];
      variableMeasured: unknown[];
    };
    expect(dataset.spatialCoverage).toHaveLength(10);
    expect(dataset.isBasedOn).toEqual(
      expect.arrayContaining([SAMPLE_GEOTHERMAL_STATS.capacity.url, SAMPLE_GEOTHERMAL_STATS.heat.url]),
    );
    expect(dataset.variableMeasured).toHaveLength(4);
    expect(text(found)).toContain(">Eurostat: nrg_inf_epcrw</a> (CC-BY-4.0)");
    expect(found.description).toContain("official figures for every country of the map");
    expect(found.lastModified).toBe("2026-12-08T18:00:00+00:00");
    // without the statistics the page is what it was
    expect(page("en").sections.some((s) => s.heading.includes("map's countries"))).toBe(false);
    expect((page("en").jsonLd[0] as { spatialCoverage: unknown[] }).spatialCoverage).toHaveLength(1);
  });

  describe("through the years", () => {
    type Entry = [year: number, gwh: number, heatTj: number];
    const series = (entries: Entry[]) =>
      entries.map(([year, gwh, heatTj]) => ({
        year,
        gwh,
        mw: 10,
        heatTj,
        generationFlag: null,
        capacityFlag: null,
        heatFlag: null,
      }));
    const HR: Entry[] = [
      [2021, 0, 360],
      [2022, 72, 288],
      [2023, 20.6, 216],
      [2024, 0, 180],
    ];
    const HU: Entry[] = [
      [2021, 12, 2880],
      [2022, 4, 3240],
      [2023, 16, 3600],
      [2024, 12, 3744],
    ];
    const withYears = (hr: Entry[], more: Partial<typeof SAMPLE_GEOTHERMAL_STATS> = {}): SiteData => ({
      ...site,
      geothermalStats: {
        ...SAMPLE_GEOTHERMAL_STATS,
        countries: { HR: series(hr), HU: series(HU) },
        ...more,
      },
    });
    const sectionOf = (from: SiteData, lang: "hr" | "en", heading: string): string =>
      plain(
        geothermalPages(from)
          .find((p) => p.lang === lang)
          ?.sections.find((s) => s.heading === heading)?.html ?? "",
      );
    const croatia = (hr: Entry[], lang: "hr" | "en" = "hr"): string =>
      sectionOf(withYears(hr), lang, lang === "hr" ? "Hrvatska kroz godine" : "Croatia through the years");

    it("says when the electricity began, peaked and stopped, and how the heat changed", () => {
      expect(croatia(HR)).toContain(
        "<h3>Geotermalna struja</h3><p>Geotermalna struja prvi se put pojavljuje 2022. Najviše je proizvedeno 2022.: 72 GWh. U 2024. nije bilo proizvodnje.</p>",
      );
      expect(croatia(HR)).toContain(
        "<h3>Izravno korištena toplina</h3><p>Izravno korištena toplina iznosila je 100 GWh u 2021., a 50 GWh u 2024. (−50 %).</p>",
      );
      expect(croatia(HR, "en")).toContain(
        "Geothermal electricity first appears in 2022. The most was generated in 2022: 72 GWh. In 2024 there was no generation.",
      );
      expect(croatia(HR, "en")).toContain(
        "Heat used directly was 100 GWh in 2021 and 50 GWh in 2024 (−50%).",
      );
    });

    it("comes right after the sites that run and draws both charts on one axis", () => {
      const hr = geothermalPages(withYears(HR)).find((p) => p.lang === "hr");
      expect(hr?.sections.slice(0, 2).map((s) => s.heading)).toEqual(["U pogonu", "Hrvatska kroz godine"]);
      const html = croatia(HR);
      expect(html.match(/<span>100 GWh<\/span><span>50<\/span><span>0<\/span>/g)).toHaveLength(2);
      // a year without generation is a column of 0, not a gap
      expect(html.match(/<rect /g)).toHaveLength(8);
      expect(html).toContain('<th scope="row">2024</th>');
    });

    it("names the last year's generation when the plants run again", () => {
      const again: Entry[] = [...HR, [2025, 40, 180]];
      expect(croatia(again)).toContain(
        "Najviše je proizvedeno 2022.: 72 GWh. U 2025. proizvedeno je 40 GWh.",
      );
      const record: Entry[] = [...HR, [2025, 90, 180]];
      expect(croatia(record)).toContain("Najviše je proizvedeno 2025.: 90 GWh.</p>");
    });

    it("leaves the electricity out where there was none, and the section where the series is too short", () => {
      const heatOnly = HR.map(([year, , heat]): Entry => [year, 0, heat]);
      expect(croatia(heatOnly)).not.toContain("<h3>Geotermalna struja</h3>");
      expect(croatia(heatOnly)).toContain("<p>Izravno korištena toplina iznosila je");
      expect(croatia(HR.slice(-2))).toBe("");
      expect(croatia(HR.map(([year]): Entry => [year, 0, 0]))).toBe("");
    });

    it("compares the first and the last year by country, without one whose figures end earlier", () => {
      const heading = "Geotermalna energija u zemljama karte";
      const table = sectionOf(withYears(HR), "hr", heading);
      expect(table).toContain("<summary>Usporedba 2021. i 2024. po zemljama</summary>");
      expect(table).toMatch(/Mađarska<\/th>.*?12<.*?12<.*?800<.*?1\.040<.*?\+30 %/);
      const late = sectionOf(withYears(HR, { behind: ["HU"] }), "hr", heading);
      expect(late.slice(late.indexOf("<summary>"))).not.toContain("Mađarska");
    });
  });

  it("writes a sentence on the page of each country that uses geothermal energy, and only there", () => {
    const sentence = (code: string, lang: "hr" | "en" = "hr"): string =>
      plain(geothermalSentence(withStats, lang, code));
    expect(sentence("IT")).toBe(
      `<p>Geotermalna energija (Eurostat, 2024.): 5.675 GWh struje iz elektrana neto snage 771,8 MW, 1.237 GWh izravno korištene topline. <a href="/geotermalna-energija/">Usporedba zemalja karte</a>.</p>`,
    );
    expect(sentence("HR")).toContain(
      "prijavljeno 10 MW neto snage elektrana, proizvodnja 0 GWh, 48 GWh izravno korištene topline.",
    );
    expect(sentence("SI", "en")).toContain("157 GWh of heat used directly, no geothermal power plants.");
    expect(sentence("RS")).toContain("18,5 GWh izravno korištene topline");
    for (const code of ["BA", "ME", "AL", "XK"]) expect(sentence(code)).toBe("");
    // no geothermal page to link to, or no statistics: no sentence
    expect(geothermalSentence({ ...withStats, geothermal: null }, "hr", "IT")).toBe("");
    expect(geothermalSentence(site, "hr", "IT")).toBe("");
    const country = buildPages(withStats).find((p) => p.path === PATHS.hr.country("it"));
    expect(country && plain(country.lead)).toContain("Geotermalna energija (Eurostat, 2024.)");
  });
});

describe("the map's geothermal plants outside Croatia (G-2)", () => {
  const withPlants: SiteData = { ...site, stats: SAMPLE_PLANT_STATS };
  const found = (lang: "hr" | "en"): StaticPage => {
    const each = geothermalPages(withPlants).find((p) => p.lang === lang);
    if (!each) throw new Error("no page");
    return each;
  };

  it("writes a site's heat capacity and temperature as the language does, and numbers a host named twice", () => {
    const osijek: GeoSite = {
      id: "osijek-x",
      name: "Osijek",
      place: "Osijek",
      lon: 18.69,
      lat: 45.55,
      kind: "heat",
      status: "potential_confirmed",
      uses: ["heating"],
      thermalMw: 5,
      temperatureC: 84.3,
      sources: ["https://www.azu.hr/a", "https://www.azu.hr/b", "https://tportal.hr/c"],
    };
    const bare: GeoSite = {
      ...osijek,
      id: "lipik-x",
      name: "Lipik",
      place: "Lipik",
      sources: ["https://tportal.hr/d"],
    };
    delete bare.thermalMw;
    delete bare.temperatureC;
    const pages = geothermalPages(
      bareSite({ timeline: SAMPLE_TIMELINE, geothermal: { ...SAMPLE_GEOTHERMAL, sites: [osijek, bare] } }),
    );
    const of = (lang: "hr" | "en"): string => {
      const found = pages.find((p) => p.lang === lang);
      if (!found) throw new Error("no page");
      return text(found);
    };
    expect(of("hr")).toContain(
      '<strong>Osijek</strong> (5 MW topline, ≈ 84,3 °C) (<a href="https://www.azu.hr/a" rel="noopener">azu.hr</a>, <a href="https://www.azu.hr/b" rel="noopener">azu.hr (2)</a>, <a href="https://tportal.hr/c" rel="noopener">tportal.hr</a>)',
    );
    expect(of("en")).toContain("<strong>Osijek</strong> (5 MW of heat, ≈ 84.3 °C)");
    // nothing known beyond the name: no empty brackets
    expect(of("hr")).toContain('<strong>Lipik</strong> (<a href="https://tportal.hr/d"');
    // the list of sources names a host once, with a numbered link for each page of it
    const sources = of("hr").slice(of("hr").indexOf("Izvori<"));
    expect(sources).toContain(
      '<li>azu.hr: <a href="https://www.azu.hr/a" rel="noopener" aria-label="azu.hr, 1">1</a>, <a href="https://www.azu.hr/b" rel="noopener" aria-label="azu.hr, 2">2</a></li>',
    );
    expect(sources).toContain(
      '<li>tportal.hr: <a href="https://tportal.hr/c" rel="noopener" aria-label="tportal.hr, 1">1</a>, ',
    );
    expect(sources.match(/azu\.hr:/g)).toHaveLength(1);
  });

  it("lists the countries with plants on the map, with a capacity no record states as not stated", () => {
    const section = found("hr").sections.find(
      (s) => s.heading === "Geotermalne elektrane na karti izvan Hrvatske",
    );
    const html = plain(section?.html ?? "");
    // Croatia is not in it: the curated sites above stand for its plants
    expect(html).not.toContain("Hrvatska");
    const row = (cells: string[]): string =>
      `<th scope="row">${cells[0] ?? ""}</th>` +
      cells
        .slice(1)
        .map((cell) => `<td class="num">${cell}</td>`)
        .join("");
    expect(html).toContain(row(["Italija", "914", "35", "0"]));
    expect(html).toContain(row(["Mađarska", "6,1", "2", "50"]));
    expect(html).toContain(row(["Slovenija", "snaga nije objavljena", "1", "0"]));
    expect(html.indexOf("Italija")).toBeLessThan(html.indexOf("Slovenija"));
    expect(text(found("en"))).toContain("OpenStreetMap (ODbL) and Global Energy Monitor (CC BY 4.0)");
    expect(found("hr").title).toBe("Geotermalna energija: Hrvatska i zemlje karte");
  });

  it("has no such section when only Croatia has geothermal plants on the map", () => {
    const onlyCroatia: SiteData = {
      ...site,
      stats: { ...SAMPLE_PLANT_STATS, plants: { HR: SAMPLE_PLANT_STATS.plants.HR ?? {} } },
    };
    const each = geothermalPages(onlyCroatia).find((p) => p.lang === "hr");
    expect(each?.sections.some((s) => s.heading.includes("na karti izvan Hrvatske"))).toBe(false);
    expect(each && text(each)).not.toContain("OpenStreetMap (ODbL)");
  });
});

describe("the thermal springs OpenStreetMap records (G-4)", () => {
  const withSprings: SiteData = { ...site, springs: SAMPLE_SPRINGS };
  const found = (data: SiteData, lang: "hr" | "en"): StaticPage => {
    const each = geothermalPages(data).find((p) => p.lang === lang);
    if (!each) throw new Error("no page");
    return each;
  };

  it("counts them by country, with the Croatian noun agreeing with the number, and names the source", () => {
    const section = found(withSprings, "hr").sections.find((s) => s.heading === "Termalni izvori");
    expect(section?.html).toContain(
      "U zemljama karte OpenStreetMap bilježi 9 termalnih izvora: Italija 3, Hrvatska 2, Albanija 2, Slovenija 1, Austrija 1.",
    );
    expect(text(found(withSprings, "en"))).toContain(
      "OpenStreetMap records 9 thermal springs in the map&#39;s countries",
    );
    expect(text(found(withSprings, "hr"))).toContain("OpenStreetMap (ODbL): termalni izvori");
  });

  it("has no such section without springs", () => {
    expect(found(site, "hr").sections.some((s) => s.heading === "Termalni izvori")).toBe(false);
    expect(text(found(site, "hr"))).not.toContain("termalni izvori");
  });
});
