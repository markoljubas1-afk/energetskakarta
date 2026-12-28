/** "Zalihe nafte": Eurostat's figures with their month, and nothing said that the data do not say. */
import { describe, expect, it } from "vitest";

import { SAMPLE_OIL_SITES } from "../data/oilSites.fixture";
import { OilSitesSchema } from "../data/oilSites";
import { OilStocksSchema, type OilStocks } from "../data/oilStocks";
import { SAMPLE_OIL_STOCKS } from "../data/oilStocks.fixture";
import { TradeSchema } from "../data/trade";
import { SAMPLE_TRADE } from "../data/trade.fixture";
import { weakDescriptions } from "./descriptions.fixture";
import { homeBody } from "./home";
import { pageMarkdown } from "./markdown";
import { oilLinks, oilPages } from "./oilPages";
import { buildPages, type StaticPage } from "./pages";
import { bareSite } from "./site.fixture";
import { llmsTxt, sitemapFiles } from "./sitemap";

const doc: OilStocks = OilStocksSchema.parse(SAMPLE_OIL_STOCKS);
const site = bareSite({ oilStocks: doc, trade: TradeSchema.parse(SAMPLE_TRADE) });
const pages = oilPages(site);
const [hr, en] = pages as [StaticPage, StaticPage];

const text = (html: string): string =>
  html
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#39;", "'")
    .replace(/\s+/g, " ")
    .trim();
const section = (page: StaticPage, heading: string): string => {
  const found = page.sections.find((one) => one.heading === heading);
  if (!found) throw new Error(`no section ${heading}`);
  return found.html;
};
/** The document with some of Croatia's series replaced. */
const withCroatia = (series: Partial<NonNullable<OilStocks["countries"][string]>>): OilStocks => {
  const { HR } = doc.countries;
  if (!HR) throw new Error("no HR");
  return { ...doc, countries: { ...doc.countries, HR: { ...HR, ...series } } };
};

describe("the page about oil stocks", () => {
  it("opens with the days, their month and the year before, and says the data are late", () => {
    expect(pages.map((page) => page.path)).toEqual(["/zalihe-nafte/", "/en/oil-stocks/"]);
    expect(text(hr.lead)).toContain(
      "U rujnu 2026. obvezne zalihe nafte u Hrvatskoj iznosile su 76 dana prosječnog neto uvoza, a Direktiva EU-a traži najmanje 90 dana. Godinu ranije iznosile su 90 dana. Krajem tog mjeseca Hrvatska je na svojem području imala ukupno 1.626 tisuća tona",
    );
    expect(text(hr.lead)).toContain("ovo nije današnje stanje");
    expect(text(en.lead)).toContain("In September 2026, Croatia’s emergency oil stocks equalled 76 days");
    expect(text(hr.figures ?? "")).toContain("14 dana prema rujnu 2025.");
    expect(text(en.figures ?? "")).toContain("14 days against September 2025");
    expect(weakDescriptions(pages)).toEqual([]);
  });

  it("shows Croatia's last twelve months, the newest first, with the highest and the lowest named", () => {
    const html = section(hr, "Kako su se mijenjale obvezne zalihe Hrvatske?");
    expect(html.match(/<tr>/g)).toHaveLength(13);
    const shown = text(html);
    expect(shown).toContain("rujan 2026. 76,1 687 772 1.626 kolovoz 2026.");
    expect(shown).toContain(
      "najviše je bilo 91,7 dana (siječanj 2026.), a najmanje 75,4 dana (srpanj 2026.)",
    );
    expect(shown).toContain("iznosile 687 tisuća tona, a godinu ranije 793 tisuće tona");
  });

  it("does not let the number be read as days until fuel runs out", () => {
    expect(text(section(hr, "Što znači broj dana?"))).toContain("nije broj dana do nestanka goriva");
    expect(text(section(en, "What does the number of days mean?"))).toContain(
      "not the number of days until fuel runs out",
    );
  });

  it("says how much of the fall of 2026 the release explains, and only while the data show a fall", () => {
    const html = section(hr, "Zašto su se zalihe Hrvatske smanjile 2026.?");
    expect(text(html)).toContain("smanjile su se za 122 tisuće tona, pa ta odluka objašnjava samo dio");
    expect(html).toContain("narodne-novine.nn.hr");
    expect(html).toContain("iea.org");
    const level = withCroatia({ emergency: doc.months.map(() => 800) });
    const [flat] = oilPages(bareSite({ oilStocks: level }));
    expect(flat?.sections.map((one) => one.heading)).not.toContain(
      "Zašto su se zalihe Hrvatske smanjile 2026.?",
    );
  });

  it("gives each country its own newest month, in the site's order, and names those without a figure", () => {
    const html = section(hr, "Obvezne zalihe u susjedstvu");
    const shown = text(html);
    expect(html.match(/<figure>/g)).toHaveLength(5);
    expect(html.match(/<tr>/g)).toHaveLength(7);
    expect(shown).toContain("Austrija listopad 2026. 87,9");
    expect(shown).toContain("Srbija rujan 2026. 56,9");
    expect(shown).toContain("Srbija nije članica EU-a");
    expect(shown).toContain("Ovo nije poredak zemalja");
    expect(shown).toMatch(/Bez podatka o danima: [^.]*Bosna i Hercegovina[^.]*Crna Gora/);
    expect(shown).toContain("RVSUN-om 1244/1999");
    // Montenegro has tonnes but no days; Slovenia's crude oil is a real zero
    const stored = text(section(hr, "Koliko je nafte uskladišteno?"));
    expect(stored).toContain("Crna Gora rujan 2026. 72 0 72");
    expect(stored).toContain("Slovenija rujan 2026. 689 0 689");
    expect(stored).not.toContain("Albanija");
  });

  it("says from when the data are where a country started later", () => {
    const { RS } = doc.countries;
    if (!RS?.days) throw new Error("no RS");
    const later = { ...RS, days: RS.days.map((value, index) => (index < 4 ? null : value)) };
    const [page] = oilPages(bareSite({ oilStocks: { ...doc, countries: { ...doc.countries, RS: later } } }));
    expect(text(page ? section(page, "Obvezne zalihe u susjedstvu") : "")).toContain(
      "56,9 dana (rujan 2026.; podaci počinju: siječanj 2025.)",
    );
  });

  it("agrees with the number in Croatian, and stays quiet about a year it does not have", () => {
    const days = doc.months.map((month) => (month === "2026-09" ? 91.2 : null));
    const [page] = oilPages(bareSite({ oilStocks: withCroatia({ days }) }));
    expect(text(page?.lead ?? "")).toContain("iznosile su 91 dan prosječnog");
    expect(text(page?.lead ?? "")).not.toContain("Godinu ranije");
    expect(JSON.stringify(page)).not.toMatch(/undefined|NaN/);
  });

  it("answers its questions with words the page itself shows, in the Markdown twin too", () => {
    for (const each of pages) {
      const shown = text(each.sections.map((one) => one.html).join(" "));
      const faq = each.jsonLd[1] as { mainEntity: { acceptedAnswer: { text: string } }[] };
      expect(faq.mainEntity).toHaveLength(2);
      for (const question of faq.mainEntity)
        for (const sentence of question.acceptedAnswer.text.split(/(?<=\.) (?=[A-ZČŠŽ])/))
          expect(shown).toContain(sentence);
      const twin = pageMarkdown(each, site);
      expect(twin).toContain("eurostat/databrowser/view/nrg_stk_oem");
      expect(twin).not.toMatch(/<[a-z]/);
    }
  });

  it("lists terminals and refineries apart, with what is not known said so", () => {
    expect(JSON.stringify(pages)).not.toContain("Gdje su veći naftni terminali");
    const oilSites = OilSitesSchema.parse(SAMPLE_OIL_SITES);
    const [withSites, inEnglish] = oilPages(bareSite({ oilStocks: doc, oilSites })) as [
      StaticPage,
      StaticPage,
    ];
    const html = section(withSites, "Gdje su veći naftni terminali i rafinerije?");
    const shown = text(html);
    expect(html.match(/<table>/g)).toHaveLength(2);
    expect(shown).toContain("Terminal Uzorak Zajednički, Primjer d.d. Hrvatska Primjer d.d. Radi");
    expect(shown).toContain("zajednički kapacitet svojih terminala: 900.000 m³ nafte i 120.000 m³ naftnih");
    expect(shown).toContain("Rafinerija Probna oko 4,5 milijuna tona nafte godišnje Slovenija Proba Radi");
    expect(shown).toContain("Rafinerija Stara Nije poznat Hrvatska Nepoznato Ne radi");
    expect(shown).toContain("Rafinerija Stara: Ne radi od 2018.");
    expect(html).toContain("l=lines%2Coil&amp;v=45.4%2C16.1%2C11");
    expect(html).toContain('href="https://example.invalid/report"');
    expect(text(section(inEnglish, "Where are the larger oil terminals and refineries?"))).toContain(
      "about 4.5 million tonnes of crude oil a year",
    );
    expect(pageMarkdown(withSites, site)).not.toMatch(/<[a-z]/);
  });

  it("is linked from the home page, Croatia's page, the trade pages, the sitemap and llms.txt", () => {
    const here = 'href="/zalihe-nafte/"';
    expect(homeBody(site, "hr")).toContain(here);
    const built = buildPages(site);
    const linking = (path: string): boolean =>
      (built.find((each) => each.path === path)?.sections ?? []).some((one) => one.html.includes(here));
    expect(linking("/zemlja/hr/")).toBe(true);
    expect(linking("/zemlja/si/")).toBe(false);
    expect(linking("/uvoz-izvoz/hr/")).toBe(true);
    const xml = sitemapFiles("https://karta.example", built, site.current.createdAt)
      .map((file) => file.xml)
      .join("");
    expect(xml).toContain("/zalihe-nafte/");
    expect(llmsTxt(site)).toContain("/en/oil-stocks/");
  });

  it("does not exist without the data, and then nothing links to it", () => {
    expect(oilPages(bareSite())).toEqual([]);
    expect(oilLinks(bareSite(), "hr")).toEqual([]);
    const none = bareSite({ oilStocks: withCroatia({ days: null }) });
    expect(oilPages(none)).toEqual([]);
    expect(homeBody(none, "hr")).not.toContain("/zalihe-nafte/");
  });
});
