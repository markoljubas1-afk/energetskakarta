import { describe, expect, it } from "vitest";

import { LANGS, type Lang } from "../state/url";
import { weakDescriptions } from "./descriptions.fixture";
import { renderPage } from "./html";
import { learnPage } from "./learnPages";
import { inline, pageMarkdown } from "./markdown";
import type { StaticPage } from "./pages";
import { bareSite } from "./site.fixture";
import { PATHS } from "./site";
import { llmsTxt } from "./sitemap";
import { worksheetPages } from "./worksheetPages";
import { CAPACITIES, SHEET_KEYS, SHEETS, SOURCE_NAMES, type SheetKey } from "./worksheets";

const site = bareSite();
const pages = worksheetPages(site);
const at = (path: string): StaticPage => {
  const found = pages.find((page) => page.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const html = (page: StaticPage): string => page.sections.map((section) => section.html).join("");

/** The numbers of a text as numbers, whichever way the language writes them. */
const numbers = (text: string, lang: Lang): number[] =>
  (lang === "hr"
    ? (text.replace(/(\d) (?=\d{3}\b)/g, "$1").match(/\d+(,\d+)?/g) ?? []).map((each) =>
        each.replace(",", "."),
      )
    : (text.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(\.\d+)?/g) ?? [])
  ).map(Number);
const task = (lang: Lang, key: SheetKey, number: number) => {
  const found = SHEETS[lang][key].tasks[number - 1];
  if (!found) throw new Error(`no task ${String(number)}`);
  return { asked: numbers(found.text, lang), answer: numbers(found.answer, lang), said: found.answer };
};

describe("the worksheets", () => {
  it("are a list, three sheets and the answers, in both languages, under the learning corner", () => {
    expect(pages.filter(({ lang }) => lang === "hr").map(({ path }) => path)).toEqual([
      "/edukacija/radni-listovi/",
      "/edukacija/radni-listovi/put-struje/",
      "/edukacija/radni-listovi/snaga-i-energija/",
      "/edukacija/radni-listovi/izvori-energije/",
      "/edukacija/radni-listovi/rjesenja/",
    ]);
    for (const page of pages) {
      expect(at(page.alternatePath).alternatePath).toBe(page.path);
      expect(page.breadcrumbs.some(({ path }) => path === PATHS[page.lang].learn)).toBe(true);
    }
    expect(weakDescriptions(pages)).toEqual([]);
    for (const lang of LANGS) {
      expect(learnPage(site, lang).doors?.map(({ href }) => href)).toContain(PATHS[lang].worksheets);
      // the list leads to every other page
      for (const { path } of pages.filter(
        (page) => page.lang === lang && page.path !== PATHS[lang].worksheets,
      ))
        expect(html(at(PATHS[lang].worksheets))).toContain(`href="${path}"`);
    }
    expect(llmsTxt(site)).toContain("/en/learn/worksheets/)");
  });

  it("ask the same in both languages: as many tasks, the same figures, the same room to write", () => {
    for (const key of SHEET_KEYS) {
      const [hr, en] = [SHEETS.hr[key].tasks, SHEETS.en[key].tasks];
      expect(en.map(({ lines }) => lines)).toEqual(hr.map(({ lines }) => lines));
      hr.forEach((each, index) => {
        const twin = en[index];
        expect(numbers(twin?.text ?? "", "en"), each.text).toEqual(numbers(each.text, "hr"));
        // the voltages' answer adds a note, no figure
        expect(numbers(twin?.answer ?? "", "en"), each.answer).toEqual(numbers(each.answer, "hr"));
      });
    }
  });

  it("have answers that follow from the figures on the sheet", () => {
    for (const lang of LANGS) {
      const last = (values: number[]): number | undefined => values.at(-1);
      const kettle = task(lang, "energy", 1);
      expect(last(kettle.answer)).toBe(((kettle.asked[0] ?? 0) * (kettle.asked[1] ?? 0)) / 60);
      const korlat = task(lang, "energy", 2);
      expect(last(korlat.answer)).toBe((korlat.asked[0] ?? 0) * 5);
      const battery = task(lang, "energy", 3);
      const [full = 0, stored = 0, slow = 0] = battery.asked;
      expect(battery.answer).toEqual([stored, full, stored / full, slow, stored, slow, stored / slow]);
      const pumped = task(lang, "energy", 4);
      const [used = 0, share = 0] = pumped.asked;
      const back = (used * share) / 100;
      expect(pumped.answer).toEqual([used, share / 100, back, used, back, used - back]);
      const roof = task(lang, "energy", 5);
      const [needs = 0, perKw = 0] = roof.asked;
      expect(roof.answer).toEqual([needs, perKw, needs / perKw]);

      const reactors = task(lang, "sources", 4);
      const [nuclear = 0, solar = 0, hours = 0, , perMw = 0] = reactors.asked;
      expect(reactors.asked).toEqual([2030, 4970, 8760, 1, 1600]);
      expect(reactors.answer).toEqual([
        nuclear,
        hours,
        nuclear * hours,
        17.8,
        solar,
        perMw,
        solar * perMw,
        8,
      ]);
      expect(nuclear * hours).toBeGreaterThan(solar * perMw * 2);
      const gas = task(lang, "sources", 5);
      expect(gas.asked).toEqual([2024, 38.8, 69]);
      expect(gas.answer).toEqual([38.8, 0.69, Number((38.8 * 0.69).toFixed(1))]);
    }
  });

  it("read the capacities rightly: who is first, where nuclear plants run, how many times more sun", () => {
    const of = (country: string) => CAPACITIES.find((each) => each.country === country)?.sources ?? [];
    for (const { sources } of CAPACITIES) {
      expect(sources).toHaveLength(4);
      expect(sources.map(([, mw]) => mw)).toEqual(sources.map(([, mw]) => mw).sort((a, b) => b - a));
      // the first is clear of the second, so that the answer does not hang on a source's error
      expect((sources[0]?.[1] ?? 0) / (sources[1]?.[1] ?? 1)).toBeGreaterThan(1.15);
    }
    expect(CAPACITIES.map(({ country, sources }) => [country, sources[0]?.[0]])).toEqual([
      ["HR", "water"],
      ["SI", "water"],
      ["HU", "sun"],
      ["RS", "coal"],
    ]);
    const sun = (country: string): number => of(country).find(([source]) => source === "sun")?.[1] ?? 0;
    expect((sun("HU") / sun("HR")).toFixed(1)).toBe("10.6");
    expect(task("hr", "sources", 2).answer).toEqual([sun("HU"), sun("HR"), 10.6, 11]);
    // the table is in the page's Markdown copy too
    const copy = pageMarkdown(at(PATHS.hr.worksheet("sources")), site);
    expect(copy).toContain(`| Mađarska | Snaga (MW) |\n| --- | --- |\n| ${SOURCE_NAMES.hr.sun} | 4970 |`);
  });

  it("quote the learning page's own figures", () => {
    const text = inline(html(learnPage(site, "hr")), null).replaceAll("\u00a0", " ");
    for (const figure of [
      "60 MW i 120 MWh",
      "vratile 79 % struje",
      "u Zagrebu oko 1250",
      "između 1000 i 1600 kWh",
      "38,8 TWh plina: 69 % s terminala",
      "Na Zrmanji, oko 10 km uzvodno od Obrovca",
      "35, 20 i 10 kilovolta, na kraju 0,4",
    ])
      expect(text).toContain(figure);
  });

  it("keep the answers off the sheets, and all of them on the answers' page", () => {
    for (const lang of LANGS)
      for (const key of SHEET_KEYS) {
        const sheet = inline(html(at(PATHS[lang].worksheet(key))), null);
        const answers = inline(html(at(PATHS[lang].worksheetAnswers)), null);
        for (const { text, answer } of SHEETS[lang][key].tasks) {
          expect(sheet).toContain(text);
          expect(sheet).not.toContain(answer);
          expect(answers).toContain(text);
          expect(answers).toContain(answer);
        }
        expect(html(at(PATHS[lang].worksheet(key)))).not.toContain(PATHS[lang].worksheetAnswers);
      }
  });

  it("name the Croatian outcomes on the Croatian list only, and claim no approval", () => {
    const hr = inline(html(at(PATHS.hr.worksheets)), null);
    for (const code of ["TK OŠ B.8.2", "FIZ OŠ D.7.6", "FIZ OŠ D.8.3", "GEO OŠ C.6.4", "GEO SŠ B.C.2.8"])
      expect(hr).toContain(code);
    expect(hr).toContain("a ne odobrenje Ministarstva");
    for (const page of pages.filter(({ lang }) => lang === "en"))
      expect(html(page)).not.toMatch(/ OŠ | SŠ |narodne-novine/);
  });

  it("need no script or style attribute, and leave no tag in their Markdown copies", () => {
    for (const page of pages) {
      expect(html(page)).not.toMatch(/ style=|<script/);
      expect(renderPage(page, site)).not.toContain('<script type="module"');
      expect(pageMarkdown(page, site)).not.toMatch(/<\/?[a-z]/);
    }
  });
});
