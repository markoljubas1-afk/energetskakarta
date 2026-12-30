import { describe, expect, it } from "vitest";

import type { Periods } from "../data/energy";
import type { PriceMonth } from "../data/priceMonths";
import { SAMPLE_EXCHANGE } from "../data/exchange.fixture";
import { parseState } from "../state/url";
import { weakDescriptions } from "./descriptions.fixture";
import { homeBody } from "./home";
import { COMPARE_COPY, compareLinks, comparePages, hasComparePage } from "./comparePages";
import { pageMarkdown } from "./markdown";
import { buildPages, type SiteData, type StaticPage } from "./pages";
import { reportPages, shiftMonth } from "./report";
import { bareSite } from "./site.fixture";
import { llmsTxt } from "./sitemap";

/** Every month from January 2024 to October 2026 (34). */
const MONTHS = Array.from({ length: 34 }, (_, i) => shiftMonth("2024-01", i));

/**
 * Invented MWh. Croatia: half hydro, half gas, except two Septembers the tests compare (90 % and 55 %
 * renewable); October 2026 is only half reported, so 2026 is compared over January to September. By year:
 * Croatia, Slovenia and Kosovo reported 2025 in full, Montenegro did not.
 */
const special: Record<string, Record<string, number>> = {
  "2026-09": { hydro: 600, wind: 200, solar: 100, gas: 100 },
  "2025-09": { hydro: 400, wind: 100, solar: 50, gas: 450 },
};
const techs = ["hydro", "wind", "solar", "gas"] as const;
const hrMonth = (month: string): Record<string, number> => special[month] ?? { hydro: 500, gas: 500 };

const block = (periods: string[], generation: Record<string, (number | null)[]>, coverage: number[]) => ({
  periods,
  generation,
  consumption: {},
  load: periods.map(() => null),
  coverage: { generation: coverage, load: coverage },
});
const quiet = block(
  MONTHS,
  { hydro: MONTHS.map(() => 100) },
  MONTHS.map(() => 0.5),
);

const energy: Periods = {
  version: 1,
  unit: "MWh",
  countries: {
    HR: {
      months: block(
        MONTHS,
        Object.fromEntries(techs.map((t) => [t, MONTHS.map((m) => hrMonth(m)[t] ?? null)])),
        MONTHS.map((m) => (m === "2026-10" ? 0.5 : 1)),
      ),
      years: block(["2024", "2025"], { hydro: [6_000, 6_000], gas: [6_000, 4_000] }, [1, 1]),
    },
    SI: {
      months: quiet,
      years: block(["2024", "2025"], { nuclear: [5_000, 5_000], hydro: [3_000, 5_000] }, [1, 1]),
    },
    XK: { months: quiet, years: block(["2024", "2025"], { lignite: [4_000, 4_000] }, [1, 1]) },
    ME: { months: quiet, years: block(["2024", "2025"], { hydro: [1_000, 1_000] }, [1, 0.5]) },
  },
};

const site: SiteData = bareSite({ energy });
const plain = (value: string): string => value.replace(/[\u00a0\u202f]/g, " ");
const page = (path: string, data: SiteData = site): StaticPage => {
  const found = comparePages(data).find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const html = (p: StaticPage): string =>
  plain([p.lead, ...p.sections.map((section) => section.heading + section.html)].join(" "));
/** every link into the app, as the app would read it */
const appLinks = (p: StaticPage) =>
  [...html(p).matchAll(/href="(\/(?:en\/)?\?[^"]*)"/g)].map(
    ([, href = ""]) => parseState(href.slice(href.indexOf("?")).replaceAll("&amp;", "&"), p.lang).compare,
  );

describe("the comparisons page", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(comparePages(site))).toEqual([]);
  });

  it("is one page per language, each paired with its translation, and part of the site", () => {
    expect(comparePages(site).map((each) => [each.path, each.alternatePath])).toEqual([
      ["/usporedbe/", "/en/comparisons/"],
      ["/en/comparisons/", "/usporedbe/"],
    ]);
    expect(buildPages(site).filter((each) => each.path === "/usporedbe/")).toHaveLength(1);
    expect(page("/usporedbe/").title.length).toBeLessThanOrEqual(60);
    expect(compareLinks(site, "hr")).toEqual([`<a href="/usporedbe/">${COMPARE_COPY.hr.linkText}</a>`]);
  });

  it("is linked from the home page and from the list of reports, in each language", () => {
    for (const [lang, path, reports] of [
      ["hr", "/usporedbe/", "/izvjestaji/"],
      ["en", "/en/comparisons/", "/en/reports/"],
    ] as const) {
      const link = `<a href="${path}">${COMPARE_COPY[lang].linkText}</a>`;
      expect(homeBody(site, lang)).toContain(link);
      const list = buildPages(site).find((each) => each.path === reports);
      if (!list) throw new Error(`no page ${reports}`);
      // under the list, not beside the lead's door to the same comparisons in the app
      expect(html(list)).toContain(link);
      expect(list.lead).not.toContain(link);
    }
    // on its own the list of reports names no page built on it; a monthly report never does
    expect(reportPages(site).some((each) => html(each).includes('href="/usporedbe/"'))).toBe(false);
    const monthly = buildPages(site).filter((each) => each.path.startsWith("/izvjestaji/2"));
    expect(monthly.length).toBeGreaterThan(0);
    expect(monthly.some((each) => each.lead.includes('href="/usporedbe/"'))).toBe(false);
    expect(homeBody(bareSite(), "hr")).not.toContain("/usporedbe/");
  });

  it("is not built without Croatia's monthly data, and nothing links to it then", () => {
    expect(comparePages(bareSite())).toEqual([]);
    expect(hasComparePage(bareSite())).toBe(false);
    expect(compareLinks(bareSite(), "en")).toEqual([]);
    const others = Object.fromEntries(Object.entries(energy.countries).filter(([code]) => code !== "HR"));
    expect(comparePages(bareSite({ energy: { ...energy, countries: others } }))).toEqual([]);
  });

  it("compares the two latest years over the months both reported in full, and says which", () => {
    const text = html(page("/usporedbe/"));
    // October 2026 is half reported: January to September of both years
    expect(text).toContain("Hrvatska: 2026. prema 2025.");
    expect(text).toContain("Uspoređuju se samo mjeseci potpuno objavljeni u obje godine: siječanj–rujan.");
    // 2025: 8 × 1000 + 1000 = 9000 MWh; 2026 the same total, with more of it renewable in September
    expect(text).toMatch(/Hrvatska, 2026\. prema 2025\. \(siječanj–rujan\): proizvodnja struje 9 GWh/);
    // hydro 8 × 500 + 400 = 4400 → 8 × 500 + 600 = 4600 MWh
    expect(text).toMatch(/Hidro<\/th><td[^>]*>4,4 GWh<\/td><td[^>]*>4,6 GWh<\/td><td[^>]*>\+4,5 %/);
    expect(text).toContain("Udio obnovljivih");
    expect(html(page("/en/comparisons/"))).toContain("Croatia: 2026 against 2025");
  });

  it("shows the latest complete month across the years, the incomplete one marked, with its report", () => {
    const text = html(page("/usporedbe/"));
    expect(text).toContain("Hrvatska: rujan kroz godine");
    // September 2026: 90 % renewable against 55 % a year earlier
    expect(text).toMatch(/<th scope="row">2026<\/th><td[^>]*>1 GWh<\/td><td[^>]*>90 %/);
    expect(text).toMatch(/<th scope="row">2025<\/th><td[^>]*>1 GWh<\/td><td[^>]*>55 %/);
    expect(text).toContain('href="/izvjestaji/2026-09/"');
    // the latest complete month is September, so no October row at all; a half month is never compared
    expect(text).not.toContain("listopad kroz godine");
  });

  it("puts side by side only the countries that reported the year in full, Kosovo with its footnote", () => {
    const text = html(page("/usporedbe/"));
    expect(text).toContain("Zemlje usporedno: 2025.");
    const table = text.slice(text.indexOf("Zemlje usporedno"));
    // highest renewable share first: Croatia 60 %, Slovenia 50 %, Kosovo 0 %; Montenegro's year is half reported
    expect([...table.matchAll(/<th scope="row">(?:<a[^>]*>)?([^<*]+)/g)].map(([, name]) => name)).toEqual([
      "Hrvatska",
      "Slovenija",
      "Kosovo",
    ]);
    expect(table).toContain("Kosovo*");
    expect(table).toContain("* Ovim se nazivom ne dovode u pitanje stajališta o statusu");
    // the ranking under the finding says the same, Croatia marked
    const ranking = table.slice(table.indexOf('class="ranking wide"'), table.indexOf("<details"));
    expect(ranking).toMatch(/rrow own"><span class="rname"><a[^>]*>Hrvatska</);
    expect(ranking).toContain("210 g/kWh · Hidro · 10 GWh");
    expect(ranking).not.toContain("Crna Gora");
    // a country left out is named, not just missing
    expect(table).toMatch(/Bez potpunih podataka: [^.]*Crna Gora[^.]*Albanija\./);
    // Croatia's half of Krško is Slovenia's generation here, and the page says so with the year's figure
    expect(table).toMatch(/polovica Nuklearne elektrane Krško.*Hrvatska polovica: 2025: 2,5 GWh\./);
  });

  it("draws each source with the year before under it, and the month as columns, the tables behind them", () => {
    const text = html(page("/usporedbe/"));
    const years = text.slice(
      text.indexOf("Hrvatska: 2026. prema 2025."),
      text.indexOf("Hrvatska: rujan kroz godine"),
    );
    expect(years).toContain('class="sources"');
    expect(years).toContain('<i class="was"></i>2025');
    expect(years.indexOf('class="sources"')).toBeLessThan(years.indexOf("<details"));
    const month = text.slice(text.indexOf("Hrvatska: rujan kroz godine"), text.indexOf("Zemlje usporedno"));
    expect(month).toContain('<span class="cur">2026</span>');
    expect(month.match(/<rect class="col/g)).toHaveLength(3);
  });

  it("says the difference, not a percentage, for a source that gave next to nothing the year before", () => {
    const hr = energy.countries.HR;
    if (!hr?.months) throw new Error("the fixture has Croatia");
    const oil = MONTHS.map((month) => (month === "2025-03" ? 1 : month === "2026-03" ? 17 : 0));
    const geothermal = MONTHS.map((month) => (month === "2026-05" ? 3 : 0));
    const data = bareSite({
      energy: {
        ...energy,
        countries: {
          ...energy.countries,
          HR: {
            ...hr,
            months: { ...hr.months, generation: { ...hr.months.generation, oil, geothermal } },
          },
        },
      },
    });
    const text = html(page("/usporedbe/", data));
    // 1 MWh of about 9,000: "+1.600 %" would read as a surge, and 3 MWh from nothing is no new source
    expect(text).toContain('<span class="schg">+16 MWh</span>');
    expect(text).toContain('<span class="schg">+3 MWh</span>');
    expect(text).not.toContain("1.600");
    expect(text).toContain("promjena je razlika u količini, a ne postotak");
    // wind, 200 MWh from 100, keeps its percentage; without a small base there is no note
    expect(html(page("/usporedbe/"))).toContain('<span class="schg">+100,0 %</span>');
    expect(html(page("/usporedbe/"))).not.toContain("a ne postotak");
  });

  it("ranks the countries by net import, links and explains them, and is left out without the flows", () => {
    // Slovenia sends Croatia 300 GWh a month and takes 100; both add up to what they use
    const flat = (generation: Record<string, number>, load: number) => ({
      months: block(
        SAMPLE_EXCHANGE.months,
        Object.fromEntries(
          Object.entries(generation).map(([t, gwh]) => [t, SAMPLE_EXCHANGE.months.map(() => gwh * 1000)]),
        ),
        SAMPLE_EXCHANGE.months.map((_, i) => (i === 23 ? 0.3 : 1)),
      ),
      years: block(["2024", "2025"], { hydro: [6_000, 6_000] }, [1, 1]),
      load,
    });
    const countries = Object.fromEntries(
      Object.entries({ HR: flat({ hydro: 650 }, 1000), SI: flat({ nuclear: 1000 }, 810) }).map(
        ([code, { months, years, load }]) => [
          code,
          { years, months: { ...months, load: months.periods.map(() => load * 1000) } },
        ],
      ),
    );
    const data = bareSite({ energy: { ...energy, countries }, exchange: SAMPLE_EXCHANGE });
    const text = html(page("/usporedbe/", data));
    expect(text).toContain("Struja preko granice, prema potrošnji");
    // Croatia: 500 in, 150 out, of 1000 used
    expect(text).toContain(
      "U dvanaest mjeseci (prosinac 2024. – studeni 2025.) u Hrvatsku je preko granice ušlo 6 TWh struje, a izašlo 1,8 TWh. Razlika je jednaka 35 % hrvatske potrošnje.",
    );
    expect(text).toMatch(/Slovenija<\/span>.*?neto izvoz 2\d,\d %/);
    // a net exporter has a word and no bar
    expect(text).toMatch(
      /Slovenija<\/span><span class="rbar"><svg[^>]*><rect class="track"[^>]*\/>(<rect class="fill"[^>]*width="0"[^>]*\/>)?<\/svg>/,
    );
    expect(text).toContain("polovica proizvodnje Nuklearne elektrane Krško, oko 6 TWh (50 % potrošnje)");
    expect(text).toContain("Mađarska (proizvodnja nije potpuna)");
    expect(text).toContain("Kosovo* (tokovi preko granice nisu potpuni)");
    expect(text.split("RVSUN-om 1244").length).toBe(2);
    expect(html(page("/en/comparisons/", data))).toContain("equals 35% of Croatia");
    expect(html(page("/usporedbe/"))).not.toContain("Struja preko granice, prema");
  });

  describe("the exchange price", () => {
    const stats = (average: number, more: Partial<PriceMonth> = {}): PriceMonth => ({
      hours: 720,
      reported: 720,
      freeHours: 0,
      freeDays: 0,
      min: 5,
      minAt: "2026-09-06T13:00:00+02:00",
      average,
      ...more,
    });
    const priced = (zones: Record<string, Record<string, PriceMonth>>): SiteData =>
      bareSite({
        energy,
        priceMonths: {
          version: 1,
          generatedAt: "2026-10-10T06:00:00+00:00",
          source: "ENTSO-E Transparency Platform",
          timezone: "Europe/Zagreb",
          zones: Object.fromEntries(
            Object.entries(zones).map(([code, months]) => [code, { zone: code, months }]),
          ),
        },
      });
    const HR = {
      "2025-09": stats(80),
      "2026-09": stats(100.04, { freeHours: 12, freeDays: 3, min: -4 }),
      // under way: not a month yet
      "2026-10": stats(300, { reported: 200 }),
    };

    it("ranks the newest whole month, the dearest first, with the year before and the hours at zero", () => {
      const data = priced({
        HR,
        HU: { "2026-09": stats(125) },
        IT: { "2026-09": stats(110) },
        AL: { "2026-09": stats(90.01) },
        XK: { "2026-09": stats(90.02) },
        RS: { "2026-09": stats(1, { reported: 719 }) },
      });
      const p = page("/usporedbe/", data);
      const text = html(p);
      expect(text).toContain("Cijena struje na burzi: rujan 2026.");
      expect(text).toContain(
        "U rujnu 2026. prosječna cijena struje na burzi u Hrvatskoj bila je 100 €/MWh. Najviši prosjek: Mađarska (125 €/MWh). Najniži prosjek: Kosovo*, Albanija (90 €/MWh).",
      );
      expect(text).toContain("<small>godinu ranije 80</small>");
      // the others have no year before yet: no empty line under them, and the text says so
      expect(text).toContain("gdje je objavljen");
      expect(text).not.toContain("<small></small>");
      // average, a year earlier, the lowest hour, the hours at or below zero
      expect(text).toMatch(/Hrvatska<[^]*?>100<[^]*?>80<[^]*?>[-−]4<[^]*?>12</);
      const names = [...text.matchAll(/class="rname">([^<]+)</g)].map(([, name]) => name).slice(-5);
      expect(names).toEqual(["Mađarska", "Italija (sjever)", "Hrvatska", "Kosovo*", "Albanija"]);
      expect(text).toContain(
        "Nisu u poretku jer nemaju cijenu za svaki sat mjeseca: Slovenija, Srbija, Bosna i Hercegovina, Crna Gora, Austrija.",
      );
      expect(text).toContain("a ne cijena na računu kućanstva");
      expect(p.title).toContain("cijene");
      expect(weakDescriptions(comparePages(data))).toEqual([]);
      expect(p.title.length).toBeLessThanOrEqual(60);
      expect(html(page("/en/comparisons/", data))).toContain("In September 2026, the average exchange price");
    });

    it("says that the averages are almost the same rather than naming a dearest one", () => {
      const near = { "2026-09": stats(100.5) };
      const text = html(page("/usporedbe/", priced({ HR, HU: near, SI: near })));
      expect(text).toContain("U svim zemljama u poretku bila je gotovo jednaka.");
      expect(text).not.toContain("Najviši prosjek");
      const fresh = { "2026-09": stats(100) };
      const young = html(page("/usporedbe/", priced({ HR: fresh, HU: near, SI: near })));
      expect(young).toContain("Prosječna cijena dan unaprijed. Sati");
    });

    it("is left out with fewer than three countries or without Croatia, and the title promises no prices", () => {
      const one = { "2026-09": stats(90) };
      for (const zones of [{ HR }, { HR, HU: one }, { HU: one, SI: one, AT: one }]) {
        const p = page("/usporedbe/", priced(zones));
        expect(html(p)).not.toContain("Cijena struje na burzi");
        expect(p.title).toBe(COMPARE_COPY.hr.title);
      }
    });

    it("draws no bar for a month at or below zero", () => {
      const low = { "2026-09": stats(-3, { freeHours: 700, min: -50 }) };
      const text = html(page("/usporedbe/", priced({ HR, HU: low, SI: { "2026-09": stats(50) } })));
      expect(text).toMatch(
        /Mađarska<\/span><span class="rbar"><svg[^>]*><rect class="track"[^>]*\/><rect class="fill"[^>]*width="0"/,
      );
    });
  });

  it("names every table apart for a screen reader", () => {
    for (const path of ["/usporedbe/", "/en/comparisons/"]) {
      const names = [...html(page(path)).matchAll(/role="region"[^>]*aria-label="([^"]+)"/g)].map(
        ([, n]) => n,
      );
      expect(names.length).toBeGreaterThan(3);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("leaves out of the duel a source that reads 0,0 % on both sides", () => {
    for (const path of ["/usporedbe/", "/en/comparisons/"]) {
      const duel = /<table class="duel">.*?<\/table>/.exec(html(page(path)))?.[0] ?? "";
      expect(duel).toContain("t-hydro");
      expect(duel).not.toMatch(
        /<span>(0[.,]0\s?%|–)<\/span><\/td><th scope="row">[^<]+<\/th><td><span>(0[.,]0\s?%|–)</,
      );
    }
  });

  it("links each country to a page the site has", () => {
    const paths = new Set(buildPages(site).map((each) => each.path));
    for (const [path, own] of [
      ["/usporedbe/", "/proizvodnja/"],
      ["/en/comparisons/", "/en/electricity-generation/"],
    ] as const) {
      const links = [...html(page(path)).matchAll(/<th scope="row"><a href="([^"]+)"/g)].map(
        ([, href = ""]) => href,
      );
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect(link.startsWith(own)).toBe(true);
        expect(paths).toContain(link);
      }
    }
  });

  it("opens with the duel; with no complete month of another country, Croatia meets its own last year", () => {
    const section = page("/usporedbe/").sections[0];
    const text = (section?.html ?? "").replace(/\p{Zs}/gu, " ");
    expect(section?.heading.replace(/\p{Zs}/gu, " ")).toBe(
      "Hrvatska, rujan 2026.: 90,0 % obnovljive struje, godinu ranije 55,0 %",
    );
    expect(text).toContain('<th scope="col">Rujan 2026.</th>');
    // hydro: 60 % against 40 %, on the scale of the largest share of any month
    expect(text).toMatch(/<rect class="t-hydro"[^>]*><\/svg><span>60,0 %<\/span>/);
    expect(text).toContain("cd=prev%2C2026-09");
    expect(text).not.toMatch(/ style=|<script/);
  });

  it("links each comparison into the app set to that same comparison", () => {
    for (const path of ["/usporedbe/", "/en/comparisons/"]) {
      const links = appLinks(page(path));
      // under the lead: the app as it opens; then the years, the month and the countries
      expect(links.map((each) => [each.years, each.month, each.unit, each.period])).toEqual([
        [null, null, "month", null],
        // the duel: its choice is in a parameter of its own
        [null, null, "month", null],
        [["2025", "2026"], null, "month", null],
        [null, 9, "month", null],
        [null, null, "year", "2025"],
      ]);
    }
    expect(html(page("/en/comparisons/"))).toContain('href="/en/?p=compare');
  });

  it("says how to read it, names its source, and has a Markdown copy and a line for the crawlers", () => {
    const hr = page("/usporedbe/");
    const text = html(hr);
    expect(text).toContain("pokrivenost od najmanje 98 %");
    expect(text).toContain("postotnim bodovima");
    expect(text).toContain("ENTSO-E Transparency Platform");
    expect(hr.jsonLd[0]).toMatchObject({ "@type": "Dataset", temporalCoverage: "2024-01/2026-09" });
    expect(pageMarkdown(hr, site)).toContain("Hrvatska: 2026. prema 2025.");
    expect(llmsTxt(site)).toContain("/en/comparisons/");
  });
});
