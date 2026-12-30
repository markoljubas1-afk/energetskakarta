import { describe, expect, it } from "vitest";

import type { SearchIndex } from "../data/search";
import type { Stats } from "../data/stats";
import { LANGS, type Lang } from "../state/url";
import { weakDescriptions } from "./descriptions.fixture";
import { renderPage } from "./html";
import { learnPage } from "./learnPages";
import { inline, pageMarkdown } from "./markdown";
import type { AssetRecord } from "./records";
import { quizPages, quizQuestions, type Question } from "./quizPages";
import { sectionIds } from "./markup";
import type { SiteData, StaticPage } from "./pages";
import { bareSite } from "./site.fixture";
import { llmsTxt } from "./sitemap";

type Plants = Stats["plants"];
type Row = Extract<SearchIndex, { fields: { length: 7 } }>["rows"][number];
const mw = (capacityMw: number, count = 1) => ({
  operating: { count, capacityMw, withCapacity: count },
});

/** The four countries of the question about solar, and nuclear plants where they are today. */
const PLANTS: Plants = {
  HU: { solar: mw(4972), gas: mw(2832), nuclear: mw(2027) },
  SI: { hydro: mw(987), nuclear: mw(727), solar: mw(200) },
  RS: { lignite: mw(4785), hydro: mw(2402) },
  AT: { hydro: mw(8248), solar: mw(1257) },
};

/** Invented plants of Croatia: name, kind, MW. */
const CROATIA: [string, string, number][] = [
  ["HE Prva", "hydro", 576],
  ["TE Druga", "gas", 420],
  ["HE Treća", "hydro", 300],
  ["RHE Četvrta", "pumped_storage", 276],
  ["TE Peta", "coal", 217],
  ["VE Šesta", "wind", 156],
];

function site(plants: Plants = PLANTS, croatia: [string, string, number][] = CROATIA): SiteData {
  const rows = croatia.map(([name, kind, size], at): Row => [
    `osm:way/${String(at + 1)}`,
    name,
    "plants",
    "HR",
    16,
    45,
    `${kind}|${String(size)}`,
  ]);
  const bare = bareSite();
  return {
    ...bare,
    stats: { ...bare.stats, plants },
    index: { version: 1, fields: ["id", "name", "layer", "country", "lon", "lat", "detail"], rows },
    records: new Map(rows.map(([id]) => [id, { status: "operating" } as AssetRecord])),
  };
}

const asked = (from: SiteData, key: string, lang: Lang = "hr"): Question | undefined =>
  quizQuestions(from, lang).find((each) => each.key === key);
const right = (question: Question | undefined): string | undefined => question?.options[question.answer];
const page = (from: SiteData, lang: Lang): StaticPage => {
  const found = quizPages(from).find((each) => each.lang === lang);
  if (!found) throw new Error(`no quiz in ${lang}`);
  return found;
};

describe("the quiz", () => {
  it("asks ten questions in both languages, each with four different answers and one of them right", () => {
    for (const lang of LANGS) {
      const questions = quizQuestions(site(), lang);
      expect(questions).toHaveLength(10);
      for (const { key, options, answer, why, link } of questions) {
        expect(new Set(options).size, key).toBe(4);
        expect(options[answer], key).toBeDefined();
        expect(why, key).not.toMatch(/undefined|null|NaN|\{/);
        expect(link.label, key).not.toBe("");
      }
    }
    // the same questions in the same order; the fixed ones with the right answer in the same place
    const [hr, en] = [quizQuestions(site(), "hr"), quizQuestions(site(), "en")];
    expect(en.map(({ key }) => key)).toEqual(hr.map(({ key }) => key));
    for (const [at, { key, answer }] of hr.entries())
      if (key !== "solar") expect(en[at]?.answer, key).toBe(answer);
  });

  it("asks only what the learning page itself says", () => {
    const says: Record<Lang, [key: string, answer: string, lesson: string][]> = {
      hr: [
        ["energy", "1000 MWh", "elektrana od 100 MW koja deset sati radi punom snagom proizvede 1000 MWh"],
        ["hertz", "50 Hz", "Izmjenična struja u kontinentalnoj Europi titra 50 puta u sekundi"],
        ["voltage", "Gubici su manji", "viši napon znači manju struju, a time i manje gubitke u vodu"],
        ["n1", "Da mreža izdrži ispad jednog elementa", "Mreža mora izdržati"],
        [
          "gas",
          "Brodom, preko terminala na Krku",
          "69 % s terminala za ukapljeni plin (LNG) na Krku, 16 % iz domaćih polja, 12 % iz skladišta i 2,5 %",
        ],
        ["pumped", "Pumpa vodu u gornji bazen", "pumpa vodu iz donjeg u gornji bazen"],
        ["price", "Prodavač plaća kupcu", "Negativna cijena znači da prodavač plaća kupcu"],
      ],
      en: [
        ["energy", "1,000 MWh", "a 100 MW plant running at full power for ten hours generates 1,000 MWh"],
        ["hertz", "50 Hz", "swings 50 times a second"],
        [
          "voltage",
          "The losses are smaller",
          "a higher voltage means a smaller current and so smaller losses",
        ],
        ["n1", "That the grid withstands the loss of one element", "The grid must withstand one contingency"],
        [
          "gas",
          "By ship, through the terminal on Krk",
          "69% from the liquefied gas (LNG) terminal on the island of Krk, 16% from the country's own fields, 12% from storage and 2.5%",
        ],
        ["pumped", "Pumps water to the upper reservoir", "pumps water to an upper reservoir"],
        ["price", "The seller pays the buyer", "A negative price means the seller pays the buyer"],
      ],
    };
    for (const lang of LANGS) {
      const text = inline(
        learnPage(site(), lang)
          .sections.map(({ html }) => html)
          .join(" "),
        null,
      ).replaceAll("\u00a0", " ");
      for (const [key, answer, lesson] of says[lang]) {
        expect(right(asked(site(), key, lang)), key).toBe(answer);
        expect(text, key).toContain(lesson);
      }
    }
  });

  it("works out the largest plant, the nuclear countries and the solar one from the release", () => {
    const largest = asked(site(), "largest");
    expect(right(largest)).toBe("HE Prva");
    // one of each kind, by name: the second hydro plant is not offered, nor is the fifth kind
    expect(largest?.options).toEqual(["HE Prva", "RHE Četvrta", "TE Druga", "TE Peta"]);
    expect(largest?.why).toContain("576");
    expect(right(asked(site(), "nuclear"))).toBe("Slovenija i Mađarska");
    const solar = asked(site(), "solar");
    expect(right(solar)).toBe("Mađarska");
    expect(solar?.link.href).toBe("/zemlja/hu/");
    expect(solar?.why).toMatch(/Srbija, lignit/);
    expect(right(asked(site(), "solar", "en"))).toBe("Hungary");
  });

  it("leaves out a question whose answer is close, tied, changed or missing", () => {
    const keys = (from: SiteData): string[] => quizQuestions(from, "hr").map(({ key }) => key);
    expect(keys(bareSite())).toEqual(["energy", "hertz", "voltage", "n1", "gas", "pumped", "price"]);
    // the second plant within 15 %, or as large
    const second = (size: number) =>
      CROATIA.map((row): typeof row => (row[2] === 420 ? [row[0], row[1], size] : row));
    expect(keys(site(PLANTS, second(502)))).not.toContain("largest");
    expect(keys(site(PLANTS, second(576)))).not.toContain("largest");
    expect(keys(site(PLANTS, second(500)))).toContain("largest");
    // fewer than four kinds of plant
    expect(keys(site(PLANTS, CROATIA.slice(0, 4)))).not.toContain("largest");
    // a third country gets a nuclear plant, or one of the two has none left
    expect(keys(site({ ...PLANTS, RS: { nuclear: mw(1000) } }))).not.toContain("nuclear");
    expect(keys(site({ ...PLANTS, SI: { hydro: mw(987) } }))).not.toContain("nuclear");
    // solar barely ahead, barely behind, ahead in two countries, in none, or a country without data
    const without = (code: string): Plants =>
      Object.fromEntries(Object.entries(PLANTS).filter(([each]) => each !== code));
    for (const plants of [
      { ...PLANTS, HU: { solar: mw(3000), gas: mw(2832) } },
      { ...PLANTS, AT: { hydro: mw(8248), solar: mw(8000) } },
      { ...PLANTS, RS: { solar: mw(9000), lignite: mw(4785) } },
      { ...PLANTS, HU: { gas: mw(2832), solar: mw(1000) } },
      without("AT"),
    ])
      expect(keys(site(plants))).not.toContain("solar");
  });
});

describe("the quiz's page", () => {
  it("exists in both languages, under the learning corner, with the number of questions it has", () => {
    const [hr, en] = [page(site(), "hr"), page(site(), "en")];
    expect([hr.path, en.path]).toEqual(["/edukacija/kviz/", "/en/learn/quiz/"]);
    expect([hr.alternatePath, en.alternatePath]).toEqual([en.path, hr.path]);
    expect(hr.breadcrumbs.at(-1)).toEqual({ name: "Edukacija", path: "/edukacija/" });
    expect(weakDescriptions([hr, en])).toEqual([]);
    expect(hr.lead).toContain("10 pitanja");
    expect(page(bareSite(), "hr").lead).toContain("7 pitanja");
    // no plant data, no mention of where it is from
    expect(hr.sections[0]?.html).toContain("Global Energy Monitor");
    expect(page(bareSite(), "hr").sections[0]?.html).not.toContain("Global Energy Monitor");
    for (const lang of LANGS)
      expect(learnPage(site(), lang).doors?.map(({ href }) => href)).toContain(page(site(), lang).path);
    expect(llmsTxt(site())).toContain("/en/learn/quiz/");
  });

  it("carries every answer without a script, and once in its Markdown copy", () => {
    for (const lang of LANGS) {
      const html = renderPage(page(site(), lang), site());
      expect(html).toContain('<script type="module" src="/learn-quiz.js"></script>');
      expect(html).toMatch(/<div class="quiz" data-quiz [^>]*hidden>/);
      const copy = pageMarkdown(page(site(), lang), site());
      expect(copy).not.toMatch(/<\/?[a-z]/);
      for (const { question, why, link } of quizQuestions(site(), lang)) {
        expect(copy.split(question), question).toHaveLength(2);
        expect(copy).toContain(why);
        expect(copy).toContain(`[${link.label}](`);
      }
    }
  });

  it("leads each answer to a section of the learning page that is there", () => {
    for (const lang of LANGS) {
      const ids = sectionIds(learnPage(site(), lang).sections);
      const anchors = quizQuestions(site(), lang).flatMap(({ link }) => link.href.split("#").slice(1));
      expect(anchors).toHaveLength(5);
      for (const each of anchors) expect(ids).toContain(each);
    }
  });
});
