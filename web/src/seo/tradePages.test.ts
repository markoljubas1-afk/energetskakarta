import { describe, expect, it } from "vitest";

import type { Periods } from "../data/energy";
import { SAMPLE_EXCHANGE } from "../data/exchange.fixture";
import { SAMPLE_TRADE } from "../data/trade.fixture";
import { weakDescriptions } from "./descriptions.fixture";
import { countryPage } from "./countryPages";
import { buildPages } from "./pages";
import { blocks } from "./markdown";
import type { SiteData } from "./site";
import { bareSite } from "./site.fixture";
import { hasTradePage, tradeLinks, tradePages } from "./tradePages";

const site = { ...bareSite(), trade: SAMPLE_TRADE };
const text = (html: string): string =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

/** the sections' text: every figure of a commodity stands in its own section */
const body = (each: { sections: readonly { html: string }[] }): string =>
  each.sections.map((section) => text(section.html)).join(" ");

function page(path: string) {
  const found = tradePages(site).find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
}

describe("trade pages", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(tradePages(site))).toEqual([]);
  });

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
    expect(body(croatia)).toContain(
      "U 2024. Hrvatska je uvezla 13.010 GWh struje (najviše: Slovenija, 6.296 GWh; Mađarska, 4.024 GWh; Bosna i Hercegovina, 2.049 GWh), a izvezla 8.652 GWh",
    );
    expect(body(croatia)).toContain(
      "U listopadu 2026. Hrvatska je uvezla 1.969 GWh plina (najviše: Sjedinjene Američke Države, 1.323 GWh; Mađarska, 646 GWh)",
    );
    expect(body(croatia)).toContain("Brojka je privremena.");
    // the lead is one conclusion per commodity
    expect(text(croatia.lead)).toContain(
      "U 2024. Hrvatska je uvezla 4.358 GWh struje više nego što je izvezla.",
    );
    expect(text(croatia.lead)).toMatch(
      /Najveći partner u uvozu plina \([^)]+\): Sjedinjene Američke Države, [\d,]+ % uvoza\./,
    );
    const gas = croatia.sections.find((each) => each.heading === "Prirodni plin");
    expect(text(gas?.html ?? "")).toContain("Od uvoza je 1.323 GWh stiglo kao ukapljeni plin (UPP).");
    expect(text(gas?.html ?? "")).toContain(
      "Zadnjih dvanaest mjeseci (studeni 2025. – listopad 2026.): uvoz 32.004 GWh",
    );
    const electricity = croatia.sections.find((each) => each.heading === "Struja");
    expect(text(electricity?.html ?? "")).toContain("Neto uvoz: 4.358 GWh.");
    // Croatia's page says what part of the imports from Slovenia is Krško
    expect(text(electricity?.html ?? "")).toContain("Nuklearne elektrane Krško");
    expect(text(croatia.figures ?? "")).toContain("Uvoz struje 13.010 GWh");
    expect(text(croatia.figures ?? "")).toContain("Uvoz plina 1.969 GWh");
  });

  it("say so when a country has neither imports nor exports, with the period", () => {
    const montenegro = page("/uvoz-izvoz/me/");
    const gas = montenegro.sections.find((each) => each.heading === "Prirodni plin");
    expect(text(gas?.html ?? "")).toMatch(/Crna Gora prema Eurostatu nije imala ni uvoza ni izvoza plina\./);
    const bosnia = page("/en/imports-exports/ba/");
    expect(body(bosnia)).toContain(
      "In 2023, according to Eurostat, Bosnia and Herzegovina had neither imports nor exports of crude oil.",
    );
    expect(body(bosnia)).not.toContain("Krško");
    expect(text(bosnia.lead)).not.toContain("crude oil");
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
    for (const question of questions) expect(body(croatia)).toContain(question.acceptedAnswer.text);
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

  it("link a country's generation page only when it is built (Faza V-1: Albania linked a 404)", () => {
    const year = (total: number | null, complete: number) => ({
      periods: ["2025"],
      generation: { hydro: [total] },
      consumption: {},
      load: [total],
      coverage: { generation: [complete], load: [complete] },
    });
    const empty = {
      periods: [],
      generation: {},
      consumption: {},
      load: [],
      coverage: { generation: [], load: [] },
    };
    // HR has a complete year; BA only a partial one, so no generation page is built for it
    const energy: Periods = {
      version: 1,
      unit: "MWh",
      countries: {
        HR: { months: empty, years: year(1_000_000, 1) },
        BA: { months: empty, years: year(500_000, 0.4) },
      },
    };
    const withEnergy: SiteData = { ...site, energy };
    const built = new Set(buildPages(withEnergy).map((each) => each.path));
    const linked = (pages: ReturnType<typeof tradePages>) =>
      pages.flatMap((each) =>
        [
          ...each.sections
            .map((s) => s.html)
            .join("")
            .matchAll(/href="([^"]+)"/g),
        ]
          .map(([, href = ""]) => href)
          .filter((href) => /\/(proizvodnja|electricity-generation)\//.test(href)),
      );
    expect(linked(tradePages(withEnergy)).sort()).toEqual([
      "/en/electricity-generation/hr/",
      "/proizvodnja/hr/",
    ]);
    for (const href of linked(tradePages(withEnergy))) expect(built).toContain(href);
    // without generation data no country gets the link
    expect(linked(tradePages(site))).toEqual([]);
  });
});

describe("gas that passes through (Faza AX)", () => {
  /** twelve months from `first`, "2025-09" … */
  const months = (first: string): string[] =>
    Array.from({ length: 12 }, (_, step) => {
      const at = Number(first.slice(0, 4)) * 12 + Number(first.slice(5, 7)) - 1 + step;
      return `${String(Math.floor(at / 12))}-${String((at % 12) + 1).padStart(2, "0")}`;
    });
  const gas = (flow: "import" | "export", periods: string[], total: number[]) => ({
    commodity: "gas" as const,
    flow,
    frequency: "month" as const,
    unit: "GWh" as const,
    dataset: flow === "import" ? "nrg_ti_gasm" : "nrg_te_gasm",
    periods,
    total,
    flags: periods.map(() => null),
    partners: {},
  });
  /** Eurostat's monthly totals (nrg_ti_gasm, nrg_te_gasm) as of 2026-12-08, in GWh; partners left out */
  const ALBANIA = {
    periods: months("2025-09"),
    imports: [8_443, 9_150, 8_682, 8_440, 7_893, 7_645, 8_744, 8_315, 8_403, 8_376, 8_843, 8_779],
    exports: [8_423, 9_129, 8_667, 8_431, 7_872, 7_622, 8_689, 8_046, 8_321, 8_322, 8_800, 8_767],
  };
  /** Croatia's: September 2026 alone exported 58 % of the imports (storage), the twelve months 35 % */
  const CROATIA = {
    periods: months("2025-11"),
    imports: [3_045, 3_135, 2_217, 2_957, 2_870, 2_027, 3_091, 2_963, 2_741, 2_989, 2_000, 1_969],
    exports: [536, 240, 70, 298, 817, 979, 1_774, 1_671, 1_661, 1_245, 1_167, 625],
  };
  const siteOf = (code: string, data: typeof ALBANIA, exports = data.exports): SiteData => ({
    ...site,
    trade: {
      ...SAMPLE_TRADE,
      countries: {
        [code]: [gas("import", data.periods, data.imports), gas("export", data.periods, exports)],
      },
    },
  });
  const gasPage = (doc: SiteData, path: string) => {
    const found = tradePages(doc).find((each) => each.path === path);
    const section = found?.sections.find(
      (each) => each.heading === "Prirodni plin" || each.heading === "Natural gas",
    );
    return { text: text(section?.html ?? ""), tiles: text(found?.figures ?? "") };
  };

  it("says what stayed in a country that re-exports most of its gas imports, over twelve months", () => {
    const albania = gasPage(siteOf("AL", ALBANIA), "/uvoz-izvoz/al/");
    expect(albania.text).toContain(
      "Veći dio tog plina samo prolazi kroz zemlju: u zadnjih dvanaest mjeseci (rujan 2025. – kolovoz 2026.) izvezeno je 101.089 GWh, a u zemlji je ostalo neto 624 GWh.",
    );
    expect(albania.tiles).toContain("kolovoz 2026., većinom tranzit");
    const more = ALBANIA.exports.map((value, index) => (index === 0 ? value + 1_000 : value));
    expect(gasPage(siteOf("AL", ALBANIA, more), "/en/imports-exports/al/").text).toContain(
      "was exported, more than was imported.",
    );
  });

  it("names the months under the columns in short, or they run into each other on a phone", () => {
    const labels = (path: string) =>
      [
        ...(tradePages(siteOf("AL", ALBANIA))
          .find((each) => each.path === path)
          ?.sections.map((each) => each.html)
          .join("")
          .matchAll(/<span[^>]*>([^<]+ \d\d)<\/span>/g) ?? []),
      ].map((match) => match[1]);
    expect(labels("/uvoz-izvoz/al/")).toEqual(["stu 25", "velj 26", "svi 26", "kol 26"]);
    expect(labels("/en/imports-exports/al/")).toEqual(["Nov 25", "Feb 26", "May 26", "Aug 26"]);
  });

  it("leaves a country that uses most of its gas, though a month may export more than half", () => {
    const croatia = gasPage(siteOf("HR", CROATIA), "/uvoz-izvoz/hr/");
    expect(croatia.text).toContain("Hrvatska je uvezla 1.969 GWh plina");
    expect(croatia.text).not.toContain("prolazi kroz zemlju");
    expect(croatia.tiles).not.toContain("tranzit");
  });
});

describe("electricity by month (ENTSO-E physical flows)", () => {
  const withFlows = { ...bareSite(), trade: SAMPLE_TRADE, exchange: SAMPLE_EXCHANGE };
  const pageOf = (path: string) => {
    const found = tradePages(withFlows).find((each) => each.path === path);
    if (!found) throw new Error(`no page ${path}`);
    return found;
  };

  it("open with the borders month by month: the newest whole month chosen, every month in the page", () => {
    const croatia = pageOf("/uvoz-izvoz/hr/");
    const first = croatia.sections[0];
    expect(first?.heading).toBe("Struja po mjesecima: tokovi preko granica");
    const html = first?.html ?? "";
    // December 2025 is in progress: the twelve end with November
    expect(html.match(/<input type="radio"/g)).toHaveLength(12);
    expect(html).toContain('id="m-2025-11" aria-label="studeni 2025." checked>');
    expect(html).not.toContain('id="m-2025-12"');
    expect(html.match(/<table class="duel">/g)).toHaveLength(12);
    expect(text(html)).toContain("Studeni 2025.: ušlo je 350 GWh struje više nego što je izašlo");
    expect(text(html)).toContain("Ušlo 500 GWh Susjed Izašlo 150 GWh 300 Slovenija 100");
    // the largest flow of the twelve months fills its half; the others keep to its scale
    expect(html).toContain('<rect class="f-in" x="0" width="1000" height="10"/>');
    expect(html).toContain('<rect class="f-out" x="0" width="333" height="10"/>');
    expect(text(croatia.lead)).toContain(
      "U dvanaest mjeseci (prosinac 2024. – studeni 2025.) preko granica je u zemlju ušlo 4.200 GWh struje više nego što je izašlo.",
    );
    // the tile is of the month the picture opens with, not of Eurostat's older year
    expect(text(croatia.figures ?? "")).toContain("Struja koja je ušla 500 GWh");
    expect(text(croatia.figures ?? "")).toContain("studeni 2025.");
    expect(text(croatia.figures ?? "")).not.toContain("Uvoz struje");
    // the Markdown twin has the months' tables too
    expect(blocks(html, null)).toContain("| 300 | Slovenija | 100 |");
  });

  it("keep the place of a month that was not measured in full, and draw no yearly conclusion from it", () => {
    const gap = {
      ...SAMPLE_EXCHANGE,
      borders: SAMPLE_EXCHANGE.borders.map((border) => ({
        ...border,
        forward: {
          ...border.forward,
          coverage: border.forward.coverage.map((share, index) => (index === 15 ? 0.5 : share)),
        },
      })),
    };
    const found = tradePages({ ...withFlows, exchange: gap }).find((each) => each.path === "/uvoz-izvoz/hr/");
    const html = found?.sections[0]?.html ?? "";
    expect(html).toContain('id="m-2025-04" aria-label="travanj 2025." disabled>');
    expect(html.match(/<input type="radio"/g)).toHaveLength(12);
    expect(html.match(/<table class="duel">/g)).toHaveLength(11);
    expect(text(html)).toContain("nije u cijelosti izmjeren");
    expect(text(found?.lead ?? "")).not.toContain("dvanaest mjeseci (prosinac 2024.");
    expect(text(found?.lead ?? "")).toContain("U 2024. Hrvatska je uvezla 4.358 GWh struje više");
  });

  it("say the newest whole month by neighbour, against the same month a year earlier, as physical flow", () => {
    const croatia = pageOf("/uvoz-izvoz/hr/");
    const section = croatia.sections.find(
      (each) => each.heading === "Struja po mjesecima: tokovi preko granica",
    );
    const said =
      "U studenome 2025. preko granica je u zemlju ušlo 500 GWh struje (najviše: Slovenija, 300 GWh; Mađarska, 200 GWh), a izašlo 150 GWh. Istog mjeseca godinu ranije (studeni 2024.) ušlo je 500 GWh, a izašlo 150 GWh.";
    expect(text(section?.html ?? "")).toContain(said);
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
