import { weakDescriptions } from "./descriptions.fixture";
import { SOURCE_TERMS } from "./license";
import { describe, expect, it } from "vitest";

import type { Periods } from "../data/energy";
import { SAMPLE_RENEWABLES } from "../data/eurostat.fixture";
import type { HepHistory } from "../data/hep";
import { createI18n } from "../i18n";
import { cardPictures } from "./cardPictures";
import { atomFeed, hasFeed } from "./feed";
import { homeBody } from "./home";
import { pageMarkdown } from "./markdown";
import { buildPages, type SiteData, type StaticPage } from "./pages";
import { pageHash } from "./prerender";
import {
  REPORTS_FROM,
  reportFeedEntries,
  reportLinks,
  reportMonths,
  reportPages,
  shiftMonth,
} from "./report";
import type { PriceMonths } from "../data/priceMonths";
import { monthEnd, type StorageMonths } from "../data/storageMonths";
import { countOf, inMonth, monthName } from "./reportCopy";
import { bareSite } from "./site.fixture";
import { llmsTxt } from "./sitemap";
import { transitionPages } from "./transition";

/** Every month from September 2024 to October 2026 (26). */
const MONTHS = Array.from({ length: 26 }, (_, i) => shiftMonth("2024-09", i));

/**
 * Invented MWh. Croatia: half hydro, half gas, except three months the tests compare (90 %, 75 % and 55 %
 * renewable); October 2026 is only half reported. Slovenia reports September 2026 only; Montenegro never in full.
 */
const special: Record<string, Record<string, number>> = {
  "2026-09": { hydro: 600, wind: 200, solar: 100, gas: 100 },
  "2026-08": { hydro: 500, wind: 100, solar: 150, gas: 250 },
  "2025-09": { hydro: 400, wind: 100, solar: 50, gas: 450 },
};
const techs = ["hydro", "wind", "solar", "gas", "nuclear"] as const;
const hrMonth = (month: string): Record<string, number> => special[month] ?? { hydro: 500, gas: 500 };

const block = (
  periods: string[],
  generation: Record<string, (number | null)[]>,
  coverage: number[],
  load: (number | null)[] = periods.map(() => null),
) => ({
  periods,
  generation,
  consumption: {},
  load,
  coverage: { generation: coverage, load: coverage },
});

const years = block(["2025"], { hydro: [6_000] }, [1]);

const energy: Periods = {
  version: 1,
  unit: "MWh",
  countries: {
    HR: {
      months: block(
        MONTHS,
        Object.fromEntries(techs.map((t) => [t, MONTHS.map((m) => hrMonth(m)[t] ?? null)])),
        MONTHS.map((m) => (m === "2026-10" ? 0.5 : 1)),
        MONTHS.map(() => 1_200),
      ),
      years,
    },
    SI: {
      months: block(
        MONTHS,
        { hydro: MONTHS.map(() => 300), nuclear: MONTHS.map(() => 500), solar: MONTHS.map(() => 200) },
        MONTHS.map((m) => (m === "2026-09" ? 1 : 0.5)),
      ),
      years,
    },
    ME: {
      months: block(
        MONTHS,
        { hydro: MONTHS.map(() => 100) },
        MONTHS.map(() => 0.5),
      ),
      years,
    },
  },
};

/** One HEP release published in September 2026: two of three substations with free capacity. */
const capacityHistory: HepHistory = {
  version: 1,
  source: "HEP ODS",
  license: "HEP-ODS-permission",
  snapshots: [{ dataVersion: 4, dataDate: "2026-09-01", publishedAt: "2026-09-20T10:00:00+02:00", key: "k" }],
  stations: {
    "TS A": { existing: ["A"], upgraded: ["A"], freeKw: [100] },
    "TS B": { existing: ["none"], upgraded: ["A"], freeKw: [null] },
    "TS C": { existing: ["C"], upgraded: ["B"], freeKw: [5] },
  },
};

const site: SiteData = bareSite({ energy, capacityHistory });
const plain = (value: string): string => value.replace(/[\u00a0\u202f]/g, " ");
/** Every report page of the data, built once: building them all for each page looked up took CI a minute. */
const built = new WeakMap<SiteData, StaticPage[]>();
const pagesOf = (data: SiteData): StaticPage[] => {
  const pages = built.get(data) ?? reportPages(data);
  built.set(data, pages);
  return pages;
};

const report = (path: string, data: SiteData = site): StaticPage => {
  const found = pagesOf(data).find((p) => p.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const html = (p: StaticPage): string =>
  plain([p.lead, ...[...p.sections, ...(p.nav ? [p.nav] : [])].map((s) => s.heading + s.html)].join(" "));

describe("monthly reports", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(pagesOf(site))).toEqual([]);
  });

  it("cover the last 24 complete months, in both languages, plus a list", () => {
    expect(reportMonths(site)).toHaveLength(23);
    expect(reportMonths(site)[0]).toBe(REPORTS_FROM); // September and October 2024 are before the reports began
    expect(reportMonths(site).at(-1)).toBe("2026-09"); // October is only half reported
    const pages = pagesOf(site);
    expect(pages).toHaveLength(2 * 24);
    expect(report("/izvjestaji/2026-09/").alternatePath).toBe("/en/reports/2026-09/");
    expect(report("/izvjestaji/").alternatePath).toBe("/en/reports/");
  });

  it("move between months, years included", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
    expect(shiftMonth("2026-10", -12)).toBe("2025-10");
    expect(monthName("hr", "2026-10")).toBe("listopad 2026.");
    expect(inMonth("hr", "2026-11")).toBe("U studenome 2026.");
    expect(monthName("en", "2026-02")).toBe("February 2026");
  });

  it("say how much Croatia's half of Krško was, for a month Slovenia reported in full", () => {
    // Slovenia's nuclear in September 2026: 500 MWh, so 250 MWh of Croatia's 1 200 MWh consumed
    expect(plain(report("/izvjestaji/2026-09/").lead)).toContain(
      "Hrvatskoj pripada i polovica proizvodnje Nuklearne elektrane Krško, oko 250 MWh (20,8 % potrošnje). Elektrana je u Sloveniji, pa ENTSO-E njezinu proizvodnju vodi kao slovensku, a dio koji preuzima HEP kao uvoz u Hrvatsku.",
    );
    expect(plain(report("/en/reports/2026-09/").lead)).toContain(
      "Croatia also owns half of the output of the Krško nuclear plant, about 250 MWh (20.8% of consumption).",
    );
    // Slovenia reported half of August: no figure, but the method still says how Krško is counted
    expect(report("/izvjestaji/2026-08/").lead).not.toContain("Krško");
    expect(html(report("/izvjestaji/2026-08/"))).toContain(
      "Nuklearna elektrana Krško je u Sloveniji, a pola njezine proizvodnje pripada Hrvatskoj (HEP).",
    );
  });

  it("say the share once at the top: in the finding, or in the lead of a month with nothing to set it against", () => {
    const i18n = createI18n("hr");
    const now = report("/izvjestaji/2026-09/");
    // the finding above the duel has the share and last year's: the lead says how much, not the share again
    expect(plain(now.lead)).toContain(
      plain(
        `<p>U rujnu 2026. u Hrvatskoj je proizvedeno ${i18n.energy(1_000)} struje, a potrošeno ${i18n.energy(1_200)} (opterećenje mreže).</p>`,
      ),
    );
    expect(now.lead).not.toContain("obnovljivi");
    expect(plain(report("/en/reports/2026-09/").lead)).toContain(
      plain(
        `In September 2026, Croatia generated ${createI18n("en").energy(1_000)} of electricity and consumed ${createI18n("en").energy(1_200)} (grid load).`,
      ),
    );
    const brief = plain(now.sections[0]?.html ?? "");
    expect(brief).not.toContain("Obnovljivi izvori dali su");
    // the note that it is a calculation stays with the CO₂
    expect(brief).toContain(
      "CO₂ intenzitet proizvodnje: oko 70 g/kWh (izračun iz faktora IPCC-a, ne mjerenje).",
    );
    // the pages' text for assistants has no pictures: there the description carries the sentence
    expect(plain(pageMarkdown(now, site))).toContain(
      "U rujnu 2026. obnovljivi izvori dali su 90 % proizvodnje struje u Hrvatskoj, uz CO₂ intenzitet od oko 70 g/kWh.",
    );

    // the first report has no year-earlier month, so no finding: the lead and the brief say the share themselves
    const first = report("/izvjestaji/2024-11/");
    expect(plain(first.lead)).toContain("obnovljivi izvori dali su");
    expect(plain(first.lead)).toContain("(listopad 2024.: 50 %)");
    expect(plain(first.sections[0]?.html ?? "")).toContain("Obnovljivi izvori dali su");
  });

  it("show the sources against the two earlier months, and the region", () => {
    const page = report("/izvjestaji/2026-09/");
    // the month in a few points comes first, each one a figure from the tables under it
    expect(page.sections[0]?.heading).toBe("Ukratko");
    const brief = plain(page.sections[0]?.html ?? "");
    expect(brief).toContain("<li>Glavni izvor struje u Hrvatskoj: Hidro (60 % proizvodnje).</li>");
    expect(brief).toContain("oko 70 g/kWh (izračun iz faktora IPCC-a, ne mjerenje)");
    expect(brief).toContain("<p>Slobodno dijeljenje uz navođenje izvora: gridatlas.eu.</p>");
    // the month as a picture to post: the map opens its share dialog on this month
    expect(brief).toMatch(
      /<p><a href="\/\?pic=\d{4}-\d{2}">Preuzmi sliku mjeseca za objave: izvori električne energije<\/a><\/p>/,
    );
    // after the brief and the monthly card
    const sources = plain(page.sections[2]?.html ?? "");
    expect(sources).toContain(
      '<th scope="col">Izvor</th><th scope="col" class="num">rujan 2026.</th><th scope="col" class="num">Udio</th><th scope="col" class="num">kolovoz 2026.</th><th scope="col" class="num">rujan 2025.</th>',
    );
    expect(sources.indexOf("Hidro")).toBeLessThan(sources.indexOf("Plin"));
    expect(sources).toContain(`<td class="num">60 %</td>`);
    expect(sources).toContain('<th scope="row">Udio obnovljivih</th>');
    const regionOf = (p: StaticPage) => p.sections.find((s) => s.heading.startsWith("Regija"));
    const region = plain(regionOf(page)?.html ?? "");
    expect(regionOf(page)?.heading).toBe("Regija: rujan 2026.");
    expect(region.indexOf("Hrvatska")).toBeLessThan(region.indexOf("Slovenija"));
    expect(region).toContain(`<a href="/zemlja/si/">Slovenija</a></th>`);
    expect(region).toContain(
      "Bez potpunih podataka: Mađarska, Srbija, Bosna i Hercegovina, Crna Gora, Italija, Austrija, Albanija, Kosovo.",
    );
    // Slovenia has no other complete month: in August only Croatia
    expect(plain(regionOf(report("/izvjestaji/2026-08/"))?.html ?? "")).not.toContain("Slovenija</a>");
  });

  it("put the key figures in tiles, each against the same month a year earlier (Faza 54-2)", () => {
    const figures = plain(report("/izvjestaji/2026-09/").figures ?? "");
    // 90 % against 55 %: 35 points up, good news
    expect(figures).toContain('<p class="big">90<small>%</small></p>');
    expect(figures).toMatch(
      /delta good"><b aria-hidden="true">▲<\/b> 35 p\. b\.<\/span> prema istom mjesecu 2025\./,
    );
    // the same total both years: no change; CO₂ 70.4 against 233.6 g/kWh: 69.9 % down, good news
    expect(figures).toMatch(/delta neutral"><b aria-hidden="true">=<\/b> 0 %/);
    expect(figures).toContain('<p class="big">70<small>g/kWh</small></p>');
    expect(figures).toMatch(/delta good"><b aria-hidden="true">▼<\/b> 69,9 %/);
    // consumption 1 200 MWh, of which generation in Croatia covered 1 000
    expect(figures).toContain("Proizvodnja u Hrvatskoj pokrila je 83,3 % potrošnje.");
    // the first report has no complete month a year earlier: tiles without a change
    const first = plain(report("/izvjestaji/2024-11/").figures ?? "");
    expect(first).toContain('class="kpis"');
    expect(first).not.toContain("delta");
  });

  it("open with the finding and the duel against the same month a year earlier", () => {
    const figures = plain(report("/izvjestaji/2026-09/").figures ?? "");
    expect(figures).toContain(
      "<h2>U rujnu 2026. obnovljivi izvori dali su veći dio struje proizvedene u Hrvatskoj nego godinu ranije: 90,0 % prema 55,0 %</h2>",
    );
    expect(figures).toContain('<th scope="col">Rujan 2026.</th><td></td><th scope="col">Rujan 2025.</th>');
    // the finding comes before the tiles
    expect(figures.indexOf('class="duel"')).toBeLessThan(figures.indexOf('class="kpis"'));
    expect(plain(report("/en/reports/2026-09/").figures ?? "")).toContain(
      "<h2>In September 2026, renewables made a larger part of the electricity generated in Croatia than a year earlier: 90.0% against 55.0%</h2>",
    );
    // no complete month a year earlier: no finding and no duel, the tiles stay
    const first = report("/izvjestaji/2024-11/").figures ?? "";
    expect(first).not.toContain("versus");
    expect(first).toContain('class="kpis"');
  });

  it("call a smaller share smaller, and shares that read the same the same", () => {
    const finding = (now: number, before: number): string => {
      const hr = energy.countries.HR;
      if (!hr) throw new Error("no HR");
      const at = (month: string): number => (month === "2026-09" ? now : month === "2025-09" ? before : 50);
      const months = block(
        MONTHS,
        { hydro: MONTHS.map(at), gas: MONTHS.map((month) => 100 - at(month)) },
        MONTHS.map(() => 1),
      );
      const data = bareSite({ energy: { ...energy, countries: { HR: { ...hr, months } } } });
      return plain(report("/izvjestaji/2026-09/", data).figures ?? "");
    };
    expect(finding(40, 60)).toContain(
      "dali su manji dio struje proizvedene u Hrvatskoj nego godinu ranije: 40,0 % prema 60,0 %",
    );
    expect(finding(60.02, 60.01)).toContain(
      "dali su jednak dio struje proizvedene u Hrvatskoj kao godinu ranije: 60,0 %</h2>",
    );
  });

  it("chart the sources and two years of the renewable share, keeping the tables behind a click", () => {
    const page = report("/izvjestaji/2026-09/");
    const sources = page.sections.find((s) => s.heading === "Proizvodnja po izvorima")?.html ?? "";
    expect(sources).toContain('<div class="mix" aria-hidden="true">');
    expect(sources).toContain('<div class="sources" aria-hidden="true">');
    expect(sources).toContain('<details class="data"><summary>Tablica s brojkama</summary>');
    // wind had 100 MWh in September 2025 and 200 now
    expect(plain(sources)).toContain('<span class="schg">▲ 100 %</span>');
    // solar had nothing in September 2024: a difference in amount, with the note that says why
    const earlier = plain(
      report("/izvjestaji/2025-09/").sections.find((s) => s.heading === "Proizvodnja po izvorima")?.html ??
        "",
    );
    expect(earlier).toContain('<span class="schg">▲ 50 MWh</span>');
    expect(earlier).toContain("promjena je razlika u količini, a ne postotak");
    expect(sources).not.toContain("a ne postotak");
    const trend = page.sections.find((s) => s.heading === "Udio obnovljivih kroz dvije godine");
    expect(trend?.html).toContain('class="col cur"');
    expect(trend?.html).toContain('class="col prev"');
    expect(trend?.html).toContain('<span class="cur">ruj 26</span>');
    // a Croatian month name ends in a full stop already
    expect(trend?.html).toContain("rujan 2026. i rujan 2025. Mjesec");
    // no style attribute anywhere: the pages' content security policy allows none
    for (const each of pagesOf(site)) {
      expect(each.sections.map((s) => s.html).join("") + (each.figures ?? "")).not.toMatch(/\sstyle=/);
    }
  });

  it("say on how many days the exchange price was zero or below, for a month that is fully priced", () => {
    const month = (extra: object): PriceMonths => ({
      version: 1,
      generatedAt: "2026-11-18T09:00:00+00:00",
      source: "ENTSO-E Transparency Platform",
      timezone: "Europe/Zagreb",
      zones: {
        HR: {
          zone: "10YHR-HEP------M",
          months: {
            "2026-09": {
              hours: 720,
              reported: 720,
              freeHours: 6,
              freeDays: 2,
              min: -20.5,
              minAt: "2026-09-06T13:00:00+02:00",
              average: 89.9,
              ...extra,
            },
          },
        },
      },
    });
    const brief = (prices: PriceMonths | null): string =>
      plain(report("/izvjestaji/2026-09/", { ...site, priceMonths: prices }).sections[0]?.html ?? "");
    expect(brief(month({}))).toContain(
      "<li>Cijena struje na burzi (dan unaprijed) bila je nula ili niža u 2 dana, ukupno 6 sati; najniža je bila −20,5 €/MWh. To je veleprodajna cijena; račun kućanstva je ne prati.</li>",
    );
    expect(brief(month({ freeHours: 0, freeDays: 0, min: 12.4 }))).toContain(
      "<li>Cijena struje na burzi (dan unaprijed) nijedan sat nije pala na nulu; najniža je bila 12,4 €/MWh.</li>",
    );
    // a month with a gap in its prices, and a release without the totals, say nothing about the price
    expect(brief(month({ reported: 700 }))).not.toContain("Cijena struje na burzi");
    expect(brief(null)).not.toContain("Cijena struje na burzi");
    // the noun follows the number, in both languages
    expect([1, 2, 5, 11, 21, 22].map((n) => countOf("hr", "day", n))).toEqual([
      "u 1 danu",
      "u 2 dana",
      "u 5 dana",
      "u 11 dana",
      "u 21 danu",
      "u 22 dana",
    ]);
    expect([1, 3, 5, 12, 21, 24].map((n) => countOf("hr", "hour", n))).toEqual([
      "1 sat",
      "3 sata",
      "5 sati",
      "12 sati",
      "21 sat",
      "24 sata",
    ]);
    expect([countOf("en", "day", 1), countOf("en", "day", 6), countOf("en", "hour", 1)]).toEqual([
      "on 1 day",
      "on 6 days",
      "1 hour",
    ]);
  });

  it("say how full the gas storage was at the month's end, against a year earlier, naming the source", () => {
    const storage = (
      months: Record<string, { day: string; full: number; facilities: number }>,
    ): StorageMonths => ({
      version: 1,
      generatedAt: "2026-11-18T08:00:00+00:00",
      source: "GIE AGSI",
      sourceUrl: "https://agsi.gie.eu/",
      attribution: "GIE (Gas Infrastructure Europe), AGSI platform",
      license: "GIE-AGSI-attribution",
      countries: { HR: { months } },
    });
    const brief = (data: StorageMonths | null): string =>
      plain(report("/izvjestaji/2026-09/", { ...site, storageMonths: data }).sections[0]?.html ?? "");
    const end = { day: "2026-09-30", full: 85.04, facilities: 1 };
    expect(
      brief(storage({ "2026-09": end, "2025-09": { day: "2025-09-29", full: 78.2, facilities: 1 } })),
    ).toContain(
      "<li>Skladište plina u Hrvatskoj na kraju mjeseca (30. rujna 2026.) bilo je 85 % puno; godinu ranije 78,2 %. Izvor: GIE (Gas Infrastructure Europe), AGSI platform.</li>",
    );
    // without last year's month-end the sentence stands alone
    expect(brief(storage({ "2026-09": end }))).toContain("bilo je 85 % puno. Izvor: GIE");
    // a last day in the middle of the month is not the month's end; last year's is then left out too
    expect(brief(storage({ "2026-09": { ...end, day: "2026-09-20" } }))).not.toContain("Skladište plina");
    expect(
      brief(storage({ "2026-09": end, "2025-09": { day: "2025-09-12", full: 60, facilities: 1 } })),
    ).not.toContain("; godinu ranije");
    expect(brief(null)).not.toContain("Skladište plina");
    expect(
      monthEnd(storage({ "2024-02": { day: "2024-02-27", full: 50, facilities: 1 } }), "HR", "2024-02")?.full,
    ).toBe(50);
    expect(
      monthEnd(storage({ "2024-02": { day: "2024-02-26", full: 50, facilities: 1 } }), "HR", "2024-02"),
    ).toBeNull();
  });

  it("mention a HEP ODS release in the month it came out, and link the months to each other", () => {
    const text = html(report("/izvjestaji/2026-09/"));
    expect(text).toContain("HEP ODS je 20. rujna 2026. objavio nove podatke (stanje 1. rujna 2026.)");
    // "od 3 trafostanice": the noun agrees with the number (Faza 31)
    expect(text).toContain("slobodnog kapaciteta za priključenje ima 2 od 3 trafostanice.");
    expect(html(report("/izvjestaji/2026-08/"))).not.toContain("HEP ODS je");
    expect(text).toContain(`href="/izvjestaji/2026-08/">Prethodni: kolovoz 2026.`);
    expect(text).not.toContain("Sljedeći:");
    expect(html(report("/izvjestaji/2024-11/"))).toContain(
      `href="/izvjestaji/2024-12/">Sljedeći: prosinac 2024.`,
    );
    const dataset = report("/en/reports/2026-09/").jsonLd[0] as {
      temporalCoverage: string;
      isBasedOn: string[];
    };
    expect(dataset.temporalCoverage).toBe("2026-09");
    expect(dataset.isBasedOn).toContain("https://kapaciteti.hep.hr/");
    // the sources' own terms: ENTSO-E's and, with the capacities, HEP ODS's impressum
    expect(dataset).toMatchObject({ license: [SOURCE_TERMS.entsoe, SOURCE_TERMS.hepOds] });
    expect(report("/izvjestaji/2026-09/").breadcrumbs.map((c) => c.path)).toContain("/izvjestaji/");
  });

  it("open the list with every month as a column, the lowest and the highest named", () => {
    const [first] = report("/izvjestaji/").sections;
    expect(plain(first?.heading ?? "")).toBe(
      "Struja iz obnovljivih izvora: od 50 % u studenome 2024. do 90 % u rujnu 2026.",
    );
    const drawn = plain(first?.html ?? "");
    expect(drawn.match(/<rect class="col/g)).toHaveLength(23);
    expect(drawn.match(/<rect class="col cur"/g)).toHaveLength(1);
    expect(drawn.match(/<rect class="col low"/g)).toHaveLength(1);
    expect(drawn).toContain("najviši: rujan 2026., 90 %");
    expect(plain(report("/en/reports/").sections[0]?.heading ?? "")).toBe(
      "Electricity from renewables: from 50% in November 2024 to 90% in September 2026",
    );
  });

  it("leave a month not reported in full as a gap, and draw nothing for a single month", () => {
    const hr = energy.countries.HR;
    if (!hr?.months) throw new Error("the fixture has Croatia");
    const covered = (whole: (month: string) => boolean): SiteData => {
      const coverage = MONTHS.map((month) => (whole(month) ? 1 : 0.5));
      const months = { ...hr.months, coverage: { generation: coverage, load: coverage } };
      return bareSite({
        energy: { ...energy, countries: { ...energy.countries, HR: { ...hr, months } } },
      });
    };
    const gap = report(
      "/izvjestaji/",
      covered((month) => month !== "2025-06" && month !== "2026-10"),
    );
    expect(gap.sections[0]?.html.match(/<rect class="col/g)).toHaveLength(22);
    const single = report(
      "/izvjestaji/",
      covered((month) => month === "2026-09"),
    );
    expect(single.sections[0]?.heading).toBe("Svi izvještaji");
  });

  it("list every report newest first, with Eurostat's yearly share there and not on the reports", () => {
    const withShares = bareSite({ energy, renewables: SAMPLE_RENEWABLES });
    const index = html(report("/izvjestaji/", withShares));
    expect(index.indexOf("/izvjestaji/2026-09/")).toBeLessThan(index.indexOf("/izvjestaji/2026-08/"));
    expect(index).toContain(
      "Zadnji službeni udio obnovljivih izvora u bruto konačnoj potrošnji energije u Hrvatskoj (Eurostat, 2024.): 34,1 %; cilj za 2030.: 42,5 %.",
    );
    expect(html(report("/izvjestaji/2026-09/", withShares))).not.toContain("Eurostat, 2024.");
  });

  it("are linked from the home page, the transition page and llms.txt, and convert to Markdown", () => {
    expect(homeBody(site, "hr")).toContain(`href="/izvjestaji/"`);
    const transition = transitionPages(site).find((p) => p.lang === "hr");
    expect(transition && html(transition)).toContain(
      `href="/izvjestaji/2026-09/">Zadnji mjesečni izvještaj: rujan 2026.</a>`,
    );
    expect(reportLinks(site, "en")).toEqual([
      `<a href="/en/reports/">Monthly reports: electricity in Croatia and the region</a>`,
    ]);
    expect(llmsTxt(site)).toContain("/en/reports/2026-09/");
    expect(buildPages(site).filter((p) => p.path.startsWith("/izvjestaji/"))).toHaveLength(24);
    const md = pageMarkdown(report("/izvjestaji/2026-09/"), site);
    expect(md).not.toMatch(/<[a-z][^>]*>/);
    expect(md).toContain("# Struja u Hrvatskoj i regiji: rujan 2026.");
  });

  it("put the newest three in the feed, dated by the day their content last changed", () => {
    const entries = reportFeedEntries(site, "hr", new Map([["/izvjestaji/2026-09/", "2026-10-05"]]));
    expect(entries.map((entry) => entry.link)).toEqual([
      "https://karta.example/izvjestaji/2026-09/",
      "https://karta.example/izvjestaji/2026-08/",
      "https://karta.example/izvjestaji/2026-07/",
    ]);
    expect(entries[0]?.updated).toBe("2026-10-05T00:00:00Z");
    expect(entries[1]?.updated).toBe(site.current.createdAt);
    // a feed even without a change report
    const feed = atomFeed(site, null, "hr", entries) ?? "";
    expect(feed).toContain("<id>https://karta.example/izvjestaji/2026-09/</id>");
    expect(feed).toContain("<updated>2026-10-05T00:00:00.000Z</updated>");
    expect(atomFeed(site, null, "hr")).toBeNull();
    // and the pages announce it (Faza 31: only a change report used to)
    expect(hasFeed(site)).toBe(true);
    expect(hasFeed(bareSite())).toBe(false);
  });

  it("are dated by ENTSO-E's last update, not by the weekly map release", () => {
    const dated = bareSite({ energy, energyUpdatedAt: "2026-11-15T05:10:00Z" });
    expect(report("/izvjestaji/2026-09/", dated).lastModified).toBe("2026-11-15T05:10:00Z");
    expect(report("/izvjestaji/2026-09/").lastModified).toBe(site.current.createdAt);
  });

  it("do not exist without Croatia's monthly data", () => {
    expect(reportPages(bareSite())).toEqual([]);
    expect(reportLinks(bareSite(), "hr")).toEqual([]);
    expect(homeBody(bareSite(), "hr")).not.toContain("/izvjestaji/");
  });

  it("keep a report's hash when the next month arrives, and never drop an old one", () => {
    const august = report("/izvjestaji/2026-08/");
    const september = report("/izvjestaji/2026-09/");
    // October completes: September gains a "next" link, and neither report counts as changed
    const later = JSON.parse(JSON.stringify(energy)) as Periods;
    const hr = later.countries.HR?.months;
    if (!hr) throw new Error("no months");
    hr.coverage.generation = hr.coverage.generation.map(() => 1);
    const withOctober = bareSite({ energy: later, capacityHistory });
    const septemberLater = report("/izvjestaji/2026-09/", withOctober);
    expect(html(septemberLater)).toContain("Sljedeći: listopad 2026.");
    expect(pageHash(septemberLater)).toBe(pageHash(september));
    expect(pageHash(report("/izvjestaji/2026-08/", withOctober))).toBe(pageHash(august));
    expect(reportMonths(withOctober)[0]).toBe(REPORTS_FROM);
  });
});

describe("the monthly cards", () => {
  it("are the picture a shared report shows, described by their figures; the list keeps the general one", () => {
    const page = report("/izvjestaji/2026-09/");
    expect(page.image).toBe("/izvjestaji/2026-09/kartica.png");
    expect(page.imageSize).toEqual({ width: 2400, height: 1260 });
    expect(plain(page.imageAlt ?? "")).toContain("Hrvatska energetika u brojkama, siječanj–rujan 2026.");
    expect(plain(page.imageAlt ?? "")).toContain("prema istom razdoblju 2025. — Proizvodnja struje:");
    expect(report("/en/reports/2026-09/").image).toBe("/en/reports/2026-09/card.png");
    expect(report("/izvjestaji/").image).toBe("/og-izvjestaj.png");
    expect(report("/izvjestaji/").imageAlt).toBeUndefined();
  });

  it("are left out for a month with no figure to show; its report keeps the general picture (review of #186)", () => {
    const hr = energy.countries.HR;
    if (!hr) throw new Error("the fixture has Croatia");
    // February half reported: every figure from March to September of 2026 is unknown, and no price is loaded
    const half = MONTHS.map((m) => (m === "2026-02" || m === "2026-10" ? 0.5 : 1));
    const gap = bareSite({
      energy: {
        ...energy,
        countries: {
          ...energy.countries,
          HR: { ...hr, months: { ...hr.months, coverage: { generation: half, load: half } } },
        },
      },
    });
    expect(cardPictures(gap).has("izvjestaji/2026-09/kartica.png")).toBe(false);
    expect(cardPictures(gap).has("izvjestaji/2026-01/kartica.png")).toBe(true);
    const page = report("/izvjestaji/2026-09/", gap);
    expect(page.image).toBe("/og-izvjestaj.png");
    expect(page.imageAlt).toBeUndefined();
    expect(page.imageSize).toBeUndefined();
    expect(page.sections.map((s) => s.heading)).not.toContain("Kartica za objavu");
  });

  it("can be downloaded from the report, with their figures written out beside the button", () => {
    const section = report("/izvjestaji/2026-09/").sections.find((s) => s.heading === "Kartica za objavu");
    expect(section?.html).toContain(
      '<a href="/izvjestaji/2026-09/kartica.png" download="gridatlas-kartica-2026-09.png">Preuzmi karticu (PNG)</a>',
    );
    expect(plain(section?.html ?? "")).toContain("<li>Proizvodnja struje:");
    const english = report("/en/reports/2026-09/").sections.find((s) => s.heading === "Card for publication");
    expect(english?.html).toContain(
      '<a href="/en/reports/2026-09/card.png" download="gridatlas-card-2026-09.png">Download the card (PNG)</a>',
    );
  });

  it("make December's card the year's card, first on the December report", () => {
    const december = report("/izvjestaji/2025-12/");
    const first = december.sections[0];
    expect(first?.heading).toBe("2025. u brojkama");
    expect(first?.html).toContain(
      '<a href="/izvjestaji/2025-12/kartica.png" download="gridatlas-kartica-2025.png">Preuzmi karticu (PNG)</a>',
    );
    expect(plain(first?.html ?? "")).toContain("Cijela 2025. prema cijeloj 2024.");
    expect(plain(first?.html ?? "")).toContain("operativni podaci ENTSO-E-a");
    expect(plain(december.imageAlt ?? "")).toMatch(/^Hrvatska energetika u 2025\., 2025\. prema 2024\. — /);
    const english = report("/en/reports/2025-12/");
    expect(english.sections[0]?.heading).toBe("2025 in figures");
    expect(english.sections[0]?.html).toContain('download="gridatlas-card-2025.png"');
    // the other months keep the brief first and the monthly card's heading
    const november = report("/izvjestaji/2025-11/");
    expect(november.sections[0]?.heading).not.toBe("Kartica za objavu");
    expect(november.sections[1]?.heading).toBe("Kartica za objavu");
  });

  it("are listed by year on the reports' index, only for a December that has a card", () => {
    const index = report("/izvjestaji/");
    const years = index.sections.find((s) => s.heading === "Godine u brojkama");
    expect(years?.html).toContain('<a href="/izvjestaji/2025-12/">2025. u brojkama</a>');
    expect(years?.html).toMatch(
      /2025\. u brojkama<\/a><br>[\d,]+\s%[^,]* iz obnovljivih izvora, proizvedeno 12\sGWh/,
    );
    expect(index.sections[1]).toBe(years);
    expect(report("/en/reports/").sections.find((s) => s.heading === "Years in figures")?.html).toContain(
      '<a href="/en/reports/2025-12/">2025 in figures</a>',
    );

    const hr = energy.countries.HR;
    if (!hr) throw new Error("the fixture has Croatia");
    // February 2025 half reported: the year 2025 has no figure, so no year's card
    const half = MONTHS.map((m) => (m === "2025-02" || m === "2026-10" ? 0.5 : 1));
    const gap = bareSite({
      energy: {
        ...energy,
        countries: {
          ...energy.countries,
          HR: { ...hr, months: { ...hr.months, coverage: { generation: half, load: half } } },
        },
      },
    });
    expect(report("/izvjestaji/", gap).sections.map((s) => s.heading)).not.toContain("Godine u brojkama");
  });

  /** the card's words in order, without the drawing */
  const words = (svg: string | undefined): string =>
    plain((svg ?? "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");

  it("are one picture per report month in each language, beside the report", () => {
    const pictures = cardPictures(site);
    // the data begins in September 2024: November and December 2024 have no year so far, so no card
    expect(pictures.size).toBe(2 * (reportMonths(site).length - 2));
    expect(words(pictures.get("izvjestaji/2026-09/kartica.png"))).toContain(
      "siječanj–rujan 2026. prema istom razdoblju 2025.",
    );
    expect(words(pictures.get("en/reports/2026-09/card.png"))).toContain("January–September 2026");
    expect(pictures.has("izvjestaji/2024-11/kartica.png")).toBe(false);
    expect(pictures.has("izvjestaji/2025-01/kartica.png")).toBe(true);
  });

  it("name Croatia's half of Krško only when Slovenia reported every month of the year so far", () => {
    // Slovenia reported only September in full
    expect(words(cardPictures(site).get("izvjestaji/2026-09/kartica.png"))).not.toContain("Krško");
    const reported = bareSite({
      energy: {
        ...energy,
        countries: {
          ...energy.countries,
          SI: {
            months: block(
              MONTHS,
              { nuclear: MONTHS.map(() => 500) },
              MONTHS.map(() => 1),
            ),
            years,
          },
        },
      },
    });
    // nine months of 250 MWh against nine of 1 200 MWh
    expect(words(cardPictures(reported).get("izvjestaji/2026-09/kartica.png"))).toContain(
      "Krško, oko 2,3 GWh (20,8 % potrošnje)",
    );
  });
});
