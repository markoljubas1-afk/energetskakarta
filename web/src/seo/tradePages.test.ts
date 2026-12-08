import { describe, expect, it } from "vitest";

import { SAMPLE_EXCHANGE } from "../data/exchange.fixture";
import { SAMPLE_TRADE } from "../data/trade.fixture";
import { countryPage } from "./countryPages";
import { buildPages } from "./pages";
import type { SiteData } from "./site";
import { bareSite } from "./site.fixture";
import { hasTradePage, tradeLinks, tradePages } from "./tradePages";

const site = { ...bareSite(), trade: SAMPLE_TRADE };
const text = (html: string): string =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

function page(path: string) {
  const found = tradePages(site).find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
}

describe("trade pages", () => {
  it("are made for every country the document has, in both languages", () => {
    expect(tradePages(site).map((each) => each.path)).toEqual([
      "/uvoz-izvoz/hr/",
      "/uvoz-izvoz/ba/",
      "/uvoz-izvoz/me/",
      "/en/imports-exports/hr/",
      "/en/imports-exports/ba/",
      "/en/imports-exports/me/",
    ]);
    expect(hasTradePage(site, "SI")).toBe(false);
    expect(tradePages(bareSite())).toEqual([]);
    expect(page("/uvoz-izvoz/hr/").alternatePath).toBe("/en/imports-exports/hr/");
  });

  it("open with Eurostat's figures and their largest partners", () => {
    const croatia = page("/uvoz-izvoz/hr/");
    expect(text(croatia.lead)).toContain(
      "U 2024. Hrvatska je uvezla 13.010 GWh struje (najviše: Slovenija, 6.296 GWh; Mađarska, 4.024 GWh; Bosna i Hercegovina, 2.049 GWh), a izvezla 8.652 GWh",
    );
    expect(text(croatia.lead)).toContain(
      "U listopadu 2026. Hrvatska je uvezla 1.969 GWh plina (najviše: Sjedinjene Američke Države, 1.323 GWh; Mađarska, 646 GWh)",
    );
    expect(text(croatia.lead)).toContain("Brojka je privremena.");
    const gas = croatia.sections.find((each) => each.heading === "Prirodni plin");
    expect(text(gas?.html ?? "")).toContain("Od uvoza je 1.323 GWh stiglo kao ukapljeni plin (UPP).");
    expect(text(gas?.html ?? "")).toContain(
      "Zadnjih dvanaest mjeseci (studeni 2025. – listopad 2026.): uvoz 32.004 GWh",
    );
    const electricity = croatia.sections.find((each) => each.heading === "Struja");
    expect(text(electricity?.html ?? "")).toContain("Neto uvoz: 4.358 GWh.");
    // Croatia's page says what part of the imports from Slovenia is Krško
    expect(text(electricity?.html ?? "")).toContain("Nuklearne elektrane Krško");
    expect(text(croatia.figures ?? "")).toContain("Uvoz plina 1.969 GWh");
  });

  it("say so when a country has neither imports nor exports, with the period", () => {
    const montenegro = page("/uvoz-izvoz/me/");
    const gas = montenegro.sections.find((each) => each.heading === "Prirodni plin");
    expect(text(gas?.html ?? "")).toMatch(/Crna Gora prema Eurostatu nije imala ni uvoza ni izvoza plina\./);
    const bosnia = page("/en/imports-exports/ba/");
    expect(text(bosnia.lead)).toContain(
      "In 2023, according to Eurostat, Bosnia and Herzegovina had neither imports nor exports of crude oil.",
    );
    expect(text(bosnia.lead)).not.toContain("Krško");
  });

  it("answer the FAQ with the opening sentences, word for word, and cite Eurostat", () => {
    const croatia = page("/en/imports-exports/hr/");
    const [dataset, faq] = croatia.jsonLd;
    expect(dataset).toMatchObject({
      "@type": "Dataset",
      license: "https://creativecommons.org/licenses/by/4.0/",
    });
    expect(dataset?.isBasedOn).toContain(
      "https://ec.europa.eu/eurostat/databrowser/view/nrg_ti_gasm/default/table",
    );
    const questions = (faq?.mainEntity ?? []) as { name: string; acceptedAnswer: { text: string } }[];
    expect(questions.map((each) => each.name)).toEqual([
      "How much electricity did Croatia import and export, and from whom?",
      "How much natural gas did Croatia import, and from where?",
      "How much crude oil did Croatia import, and from where?",
    ]);
    for (const question of questions) expect(text(croatia.lead)).toContain(question.acceptedAnswer.text);
  });

  it("are linked from the country page and listed with the other pages", () => {
    expect(tradeLinks(site, "hr", "HR")).toEqual([
      '<a href="/uvoz-izvoz/hr/">Hrvatska: uvoz i izvoz energije</a>',
    ]);
    expect(tradeLinks(site, "hr", "SI")).toEqual([]);
    const country = countryPage(site, "hr", "HR", new Map());
    expect(country.sections.map((each) => each.html).join("")).toContain('href="/uvoz-izvoz/hr/"');
    expect(buildPages(site).filter((each) => each.path.includes("uvoz-izvoz"))).toHaveLength(3);
  });
});

describe("gas that passes through (Faza AX)", () => {
  /** Albania's monthly gas totals from Eurostat (nrg_ti_gasm, nrg_te_gasm) as of 2026-12-08; partners left out */
  const month = (flow: "import" | "export", total: number[]) => ({
    commodity: "gas" as const,
    flow,
    frequency: "month" as const,
    unit: "GWh" as const,
    dataset: flow === "import" ? "nrg_ti_gasm" : "nrg_te_gasm",
    periods: ["2026-06", "2026-07", "2026-08"],
    total,
    flags: [null, null, null],
    partners: {},
  });
  const albania = (exports: number[]) => ({
    ...site,
    trade: {
      ...SAMPLE_TRADE,
      countries: { AL: [month("import", [8_376, 8_843, 8_779]), month("export", exports)] },
    },
  });
  const gasOf = (doc: SiteData, path: string): string => {
    const found = tradePages(doc).find((each) => each.path === path);
    return text(
      found?.sections.find((each) => each.heading.includes("plin") || each.heading.includes("gas"))?.html ??
        "",
    );
  };

  it("says what stayed in a country that re-exports most of its gas imports", () => {
    expect(gasOf(albania([8_322, 8_800, 8_767]), "/uvoz-izvoz/al/")).toContain(
      "Veći dio tog plina samo je prošao kroz zemlju: u njoj je ostalo neto 12 GWh.",
    );
    expect(gasOf(albania([8_322, 8_800, 8_900]), "/en/imports-exports/al/")).toContain(
      "Most of that gas only passed through the country: exports were larger than imports.",
    );
  });

  it("says nothing of the kind where most of the gas is used at home (Croatia exports a third)", () => {
    const croatia = page("/uvoz-izvoz/hr/").sections.find((each) => each.heading === "Prirodni plin");
    expect(text(croatia?.html ?? "")).not.toContain("prošao kroz zemlju");
  });
});

describe("electricity by month (ENTSO-E physical flows)", () => {
  const withFlows = { ...bareSite(), trade: SAMPLE_TRADE, exchange: SAMPLE_EXCHANGE };
  const pageOf = (path: string) => {
    const found = tradePages(withFlows).find((each) => each.path === path);
    if (!found) throw new Error(`no page ${path}`);
    return found;
  };

  it("say the newest whole month by neighbour, against the same month a year earlier, as physical flow", () => {
    const croatia = pageOf("/uvoz-izvoz/hr/");
    const section = croatia.sections.find(
      (each) => each.heading === "Struja po mjesecima: tokovi preko granica",
    );
    const said =
      "U studenome 2025. preko granica je u zemlju ušlo 500 GWh struje (najviše: Slovenija, 300 GWh; Mađarska, 200 GWh), a izašlo 150 GWh. Istog mjeseca godinu ranije (studeni 2024.) ušlo je 500 GWh, a izašlo 150 GWh.";
    expect(text(section?.html ?? "")).toContain(said);
    expect(text(croatia.lead)).toContain(said);
    expect(section?.html).toContain("ne ugovorena trgovina");
    const faq = croatia.jsonLd[1]?.mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    expect(faq.find((each) => each.acceptedAnswer.text === said)?.name).toBe(
      "Hrvatska: koliko je struje mjesečno ušlo i izašlo preko granica?",
    );
    expect(croatia.jsonLd[0]?.isBasedOn).toContain("https://transparency.entsoe.eu/");
    // without the document the page is what it was
    expect(
      page("/uvoz-izvoz/hr/").sections.some((each) => each.heading.startsWith("Struja po mjesecima")),
    ).toBe(false);
  });
});
