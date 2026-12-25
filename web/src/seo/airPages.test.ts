import { describe, expect, it } from "vitest";

import { storyFacts, wholeWinters } from "../air/story";
import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { parsePatterns, type AirPatterns } from "../data/airPatterns";
import { createI18n } from "../i18n";
import { weakDescriptions } from "./descriptions.fixture";
import { airLinks, airPages, chartLabel } from "./airPages";
import { buildPages } from "./pages";
import { bareSite } from "./site.fixture";

const zagreb = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
/** the same city under another name and country, so that a page of two cities can be read */
const as = (id: string, name: string, country: string, change: Partial<AirPatterns> = {}): AirPatterns => ({
  ...zagreb,
  ...change,
  city: { ...zagreb.city, id, name, country },
});
const pristina = as("pristina", "Prishtina", "XK");
const wien = as("wien", "Wien", "AT");

const site = bareSite({ air: { cities: [zagreb, wien, pristina] } });
const pages = airPages(site);
const page = (path: string) => {
  const found = pages.find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const body = (path: string): string =>
  page(path).lead +
  page(path)
    .sections.map((section) => section.html)
    .join("");

describe("airPages", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(pages)).toEqual([]);
  });

  it("makes an overview and a page per city in both languages, each paired with its translation", () => {
    expect(pages.map((each) => each.path).sort()).toEqual(
      [
        "/zrak/",
        "/zrak/zagreb/",
        "/zrak/wien/",
        "/zrak/pristina/",
        "/en/air/",
        "/en/air/zagreb/",
        "/en/air/wien/",
        "/en/air/pristina/",
      ].sort(),
    );
    expect(page("/zrak/zagreb/").alternatePath).toBe("/en/air/zagreb/");
    expect(page("/en/air/").alternatePath).toBe("/zrak/");
    expect(buildPages(site).filter((each) => each.path.includes("/zrak/"))).toHaveLength(4);
  });

  it("makes no page without air data, and none for a city without a whole winter", () => {
    expect(airPages(bareSite())).toEqual([]);
    expect(airLinks(bareSite(), "hr")).toEqual([]);
    const short = as("kutina", "Kutina", "HR", { winters: [{ season: "2025/26", days: 12, daysOver: 3 }] });
    const paths = airPages(bareSite({ air: { cities: [zagreb, short] } })).map((each) => each.path);
    expect(paths).toContain("/zrak/zagreb/");
    expect(paths).not.toContain("/zrak/kutina/");
    expect(airLinks(site, "hr")).toEqual(['<a href="/zrak/">Zimski zrak po gradovima</a>']);
  });

  it("says in its heading and lead what the city's last whole winter was, from the story's own figures", () => {
    const last = wholeWinters(zagreb).at(-1);
    if (!last) throw new Error("the fixture has whole winters");
    const hr = createI18n("hr");
    const city = page("/zrak/zagreb/");
    expect(city.heading).toBe(
      `Zagreb: zimi ${last.season} medijan PM2.5 bio je ${hr.number(last.median, 1)} µg/m³`,
    );
    expect(city.lead).toContain(
      `Iznad 25 µg/m³, dnevne granične vrijednosti EU od 2030., bilo je ${hr.number(last.daysOver)} od ${hr.number(last.days)} dana s mjerenjem.`,
    );
    expect(city.lead).toContain("Jedna mjerna točka nije prosjek grada.");
    // a Croatian date ends in its own full stop: no sentence may add a second one
    for (const each of pages) {
      const text = each.lead + each.sections.map((section) => section.html).join("");
      expect(text, each.path).not.toMatch(/\d{4}\.\./);
    }
    // names after a preposition would need cases ("za Budimpeštu"): the overview lists them after a colon
    expect(body("/zrak/")).toContain("Gradovi na ovoj stranici: Beč, Priština i Zagreb.");
    // the same winters the app's story compares
    const facts = storyFacts(zagreb).winters;
    if (!facts) throw new Error("the fixture has a first and a last winter");
    expect(body("/zrak/zagreb/")).toContain(`Prva cijela zima u nizu, ${facts.first.season},`);
  });

  it("opens with every winter day as a stripe, and without the section for a file from before the days", () => {
    expect(body("/zrak/zagreb/")).not.toContain('class="days"');
    const winterDays = [{ season: "2016/17", firstDay: "2016-12-01", pm25: [147, 30, null, 5] }].map(
      (row) => ({ ...row, temperatureMean: row.pm25, windMean: row.pm25 }),
    );
    const [, city] = airPages(bareSite({ air: { cities: [{ ...zagreb, winterDays }] } })).filter(
      (each) => each.lang === "hr",
    );
    const html = city?.sections[0]?.html ?? "";
    expect(html).toContain("Zagreb: 66 dana iznad 25 µg/m³ u zimi 2016/17, 35 u zimi 2024/25.");
    expect(html).toContain('<path class="d5" d="M0 0h1v10H0z"/>');
    expect(html).toContain('<path class="d0" d="M3 0h1v10H3z"/>');
    expect(html).toContain("<b>66</b>");
    // the pages' content policy forbids style attributes and scripts
    expect(html).not.toMatch(/ style=|<script/);
  });

  it("lists every winter, marks a partial one and keeps it out of the comparison", () => {
    const partial = zagreb.winters.find((winter) => winter.season === "2012/13");
    expect(partial?.days).toBe(60);
    const html = body("/zrak/zagreb/");
    expect(html).toContain('<th scope="row">2012/13*</th>');
    expect(html).toContain("* Nepotpuna zima");
    expect(wholeWinters(zagreb).map((winter) => winter.season)).not.toContain("2012/13");
    for (const winter of zagreb.winters) expect(html).toContain(winter.season);
  });

  it("labels few winters each and a long series every second or third, always the newest", () => {
    expect(
      [0, 1, 2].map((index) => chartLabel(["2022/23", "2023/24", "2024/25*"][index] ?? "", index, 3)),
    ).toEqual(["22/23", "23/24", "24/25*"]);
    const long = Array.from({ length: 14 }, (_, index) =>
      chartLabel(`20${String(12 + index)}/${String(13 + index)}`, index, 14),
    );
    expect(long.filter((label) => label !== "")).toHaveLength(7);
    expect(long.at(-1)).toBe("25/26");
    expect(long.at(-2)).toBe("");
  });

  it("uses the reader's name for a city and carries the EU's footnote on Kosovo", () => {
    expect(page("/zrak/wien/").heading).toMatch(/^Beč: /);
    expect(page("/en/air/wien/").heading).toMatch(/^Vienna: /);
    expect(page("/zrak/pristina/").heading).toMatch(/^Priština: /);
    expect(body("/zrak/pristina/")).toContain("RVSUN-om 1244/1999");
    expect(body("/zrak/")).toContain("RVSUN-om 1244/1999");
    expect(body("/zrak/zagreb/")).not.toContain("RVSUN");
  });

  it("lists the cities by name in the reader's alphabet, not as a ranking", () => {
    // the first table; the grid of all winters below it lists the cities by country
    const overview = body("/zrak/").split("Medijan dnevnog PM2.5 po zimi (µg/m³), za svaku zimu")[0] ?? "";
    const names = [
      ...overview.matchAll(/<th scope="row"><a href="\/zrak\/[a-z-]+\/">([^<]+)<\/a><\/th>/g),
    ].map((match) => match[1]);
    expect(names).toEqual(["Beč", "Priština", "Zagreb"]);
    expect(body("/zrak/")).toContain("Popis je po abecedi, nije ljestvica");
  });

  it("shows every city against every winter on the overview: a figure, a marked partial winter, or nothing", () => {
    const html = body("/zrak/");
    // the section's heading is the page's; its opening line marks where the grid begins
    const start = html.indexOf("Medijan dnevnog PM2.5 po zimi (µg/m³), za svaku zimu");
    expect(start).toBeGreaterThan(0);
    expect(page("/zrak/").sections.map((section) => section.heading)).toContain("Svi gradovi, sve zime");
    const row = /<tr><th scope="row"><a href="\/zrak\/zagreb\/">Zagreb<\/a><\/th>(.*?)<\/tr>/.exec(
      html.slice(start),
    )?.[1];
    const cells = [...(row ?? "").matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((match) => match[1]);
    // the country, then one cell per winter of the series
    expect(cells[0]).toBe("Hrvatska");
    expect(cells.slice(1)).toHaveLength(zagreb.winters.length);
    expect(cells[1]).toBe("36,9*");
    expect(cells[2]).toBe("27,8");
    expect(html).toContain("Prazno polje: zima bez mjerenja.");
  });

  it("answers its questions with the sentences of the page, word for word", () => {
    const city = page("/zrak/zagreb/");
    const faq = city.jsonLd.find((entry) => entry["@type"] === "FAQPage") as
      { mainEntity: { name: string; acceptedAnswer: { text: string } }[] } | undefined;
    expect(faq?.mainEntity.length).toBeGreaterThan(2);
    const text = body("/zrak/zagreb/").replaceAll("&quot;", '"');
    for (const entry of faq?.mainEntity ?? []) {
      expect(city.sections.map((section) => section.heading)).toContain(entry.name);
      expect(text).toContain(entry.acceptedAnswer.text);
    }
  });

  it("names its sources, claims no licence for EEA and leads to the city on the map", () => {
    const html = body("/zrak/zagreb/");
    for (const source of zagreb.sources) expect(html).toContain(`href="${source.url}"`);
    const dataset = page("/zrak/zagreb/").jsonLd.find((entry) => entry["@type"] === "Dataset");
    expect(dataset).toBeDefined();
    expect(dataset).not.toHaveProperty("license");
    expect(html).toContain('href="/?p=air&amp;grad=zagreb"');
    expect(body("/en/air/zagreb/")).toContain('href="/en/?p=air&amp;grad=zagreb"');
    // today's readings go stale between builds: the page sends the reader to the map for them
    expect(html).not.toMatch(/indeks.*sada/i);
  });

  it("carries nothing that changes with every daily data run", () => {
    const later = as("zagreb", "Zagreb", "HR", { generatedAt: "2027-01-05T05:20:00+00:00" });
    const again = airPages(bareSite({ air: { cities: [later, wien, pristina] } }));
    const city = again.find((each) => each.path === "/zrak/zagreb/");
    expect(city?.lead).toBe(page("/zrak/zagreb/").lead);
    expect(city?.sections).toEqual(page("/zrak/zagreb/").sections);
  });
});
