/** "Punionice u Hrvatskoj": the figures are the build's own, and what is not known is always said. */
import { describe, expect, it } from "vitest";

import { FastChargersSchema, type FastChargers } from "../data/fastChargers";
import { StatsSchema, type Stats } from "../data/stats";
import { SCOPE_COUNTRIES } from "../domain";
import { parseState } from "../state/url";
import { chargerLinks, chargerPages, seatDistances } from "./chargerPages";
import { COUNTY_SEATS } from "./countySeats";
import { weakDescriptions } from "./descriptions.fixture";
import { homeBody } from "./home";
import { pageMarkdown } from "./markdown";
import { buildPages, type StaticPage } from "./pages";
import { bareSite } from "./site.fixture";
import { llmsTxt, sitemapFiles } from "./sitemap";

const FIELDS = ["id", "lon", "lat", "name", "operator", "maxKw", "sockets", "access", "country"];

const croatia = {
  count: 583,
  fast: 140,
  unknownSpeed: 310,
  withFee: 261,
  withOperator: 375,
  sockets: { ccs: 137, type2: 218, chademo: 88 },
  operators: [
    ["ELEN", 135, 52],
    ["Tesla <b>", 23, 15],
  ],
};
const stats: Stats = StatsSchema.parse({
  ...bareSite().stats,
  chargers: {
    HR: croatia,
    AL: { ...croatia, count: 78, fast: 0, unknownSpeed: 77, withOperator: 0, sockets: {}, operators: [] },
  },
});
/** one fast station in Zagreb and one over the border by Čakovec; two unknown ones in Dubrovnik */
const fastChargers: FastChargers = FastChargersSchema.parse({
  version: 1,
  retrievedAt: "2026-12-26T21:21:21+00:00",
  fields: FIELDS,
  stations: [
    ["osm:node/1", 15.98, 45.814, null, "ELEN", 50, "ccs:1", null, "HR"],
    ["osm:node/2", 16.43, 46.5, null, null, null, "ccs:1", null, "SI"],
  ],
  unknown: [
    [18.11, 42.64],
    [18.1, 42.65],
  ],
});
const site = bareSite({ stats, fastChargers });
const pages = chargerPages(site);
const text = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const page = (path: string): StaticPage => {
  const found = pages.find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const section = (each: StaticPage, heading: string): string => {
  const found = each.sections.find((one) => one.heading === heading);
  if (!found) throw new Error(`no section ${heading}`);
  return found.html;
};
const hr = page("/punionice/");
const en = page("/en/charging-stations/");

describe("the page about charging stations in Croatia", () => {
  it("exists in both languages, each the other's twin, with descriptions that fit a search result", () => {
    expect(pages).toHaveLength(2);
    expect(hr.alternatePath).toBe(en.path);
    expect(en.alternatePath).toBe(hr.path);
    expect(weakDescriptions(pages)).toEqual([]);
  });

  it("opens with the counts, what is not known and the day the data was read", () => {
    expect(text(hr.lead)).toContain(
      "Hrvatska ima 583 upisane punionice za električna vozila u pogonu. Brzih je 140, a brzina nije poznata za njih 310 (53 %).",
    );
    expect(text(hr.lead)).toMatch(/26\. ?(12\.|prosinca|pro) ?2026\. /);
    expect(text(hr.lead)).toContain("a ne službeni registar");
    expect(text(en.lead)).toContain("Croatia has 583 recorded charging stations");
    for (const each of pages) expect(text(each.lead)).not.toMatch(/\.\.|undefined|NaN/);
  });

  it("says what was added by hand, only when something was", () => {
    const shown = (handKept: { added: number; completed: number } | undefined): StaticPage[] =>
      chargerPages(
        bareSite({
          stats: StatsSchema.parse({ ...stats, chargers: { HR: { ...croatia, handKept } } }),
          fastChargers,
        }),
      );
    const [first, second] = shown({ added: 10, completed: 6 });
    expect(text(first?.lead ?? "")).toContain("dodanih je 10, a dopunjenih 6.");
    expect(text(second?.lead ?? "")).toContain("10 added and 6 completed");
    expect(text(first?.sections.at(-1)?.html ?? "")).toContain("Ručni popis");
    expect(first?.jsonLd[0]).toHaveProperty("creditText", expect.stringContaining("Ručni popis"));
    for (const each of [...shown({ added: 0, completed: 0 }), ...pages]) {
      expect(text(each.lead)).not.toMatch(/vlastiti popis|list of our own/);
      expect(JSON.stringify(each)).not.toMatch(/Ručni popis|Hand-kept/);
    }
  });

  it("agrees with the number in Croatian", () => {
    const count = (value: number): string => {
      const other = StatsSchema.parse({ ...stats, chargers: { HR: { ...croatia, count: value } } });
      return text(chargerPages(bareSite({ stats: other, fastChargers }))[0]?.lead ?? "");
    };
    expect(count(581)).toContain("581 upisanu punionicu");
    expect(count(585)).toContain("585 upisanih punionica");
  });

  it("splits the stations into fast, slower and unknown, which together are all of them", () => {
    expect(text(section(hr, "Što je brza punionica?"))).toContain(
      "Upisanih brzih punionica je 140, sporijih 133, a za 310",
    );
    expect(140 + 133 + 310).toBe(croatia.count);
  });

  it("lists the networks as recorded, and says how many stations name none", () => {
    const html = section(hr, "Tko ima najviše punionica u Hrvatskoj?");
    expect(text(html)).toContain("ELEN 135 52");
    expect(html).toContain("Tesla &lt;b&gt;");
    expect(text(html)).toContain("Punionica bez upisanog operatera: 208 (36 %)");
    const plugs = text(section(hr, "Koje priključke imaju punionice?"));
    expect(plugs.indexOf("Type 2 218")).toBeLessThan(plugs.indexOf("CCS 137"));
  });

  it("measures each county seat's distance, the farthest first, and counts the unknown ones nearer", () => {
    const seats = seatDistances(fastChargers);
    expect(seats).toHaveLength(COUNTY_SEATS.length);
    const of = (name: string) => seats.find((seat) => seat.name === name);
    expect(of("Zagreb")?.metres).toBeLessThan(500);
    expect(of("Dubrovnik")).toMatchObject({ metres: null, unknownNearer: 2 });
    expect(of("Čakovec")).toMatchObject({ country: "SI", operator: null });
    const metres = seats.map((seat) => seat.metres ?? Infinity);
    expect(metres).toEqual([...metres].sort((a, b) => b - a));

    const shown = text(section(hr, "Koliko je daleko najbliža brza punionica?"));
    expect(shown).toContain("ima 1 od 20 županijskih središta");
    expect(shown).toContain("Dubrovnik više od 100 km – 2");
    expect(shown).toContain("nije upisan (Slovenija)");
    expect(shown).toContain("a ne da je nema");
  });

  it("shows every country with its unknown ones, in the site's order and not as a ranking", () => {
    const html = section(hr, "Punionice u Hrvatskoj i susjedstvu");
    expect(html.match(/<tr>/g)).toHaveLength(SCOPE_COUNTRIES.length + 1);
    expect(text(html)).toContain("77 (99 %)");
    expect(text(html)).toContain("Ovo nije poredak zemalja");
    expect(text(html)).toContain("RVSUN-om 1244/1999");
  });

  it("leads to the map with the stations on, all of them or the fast ones", () => {
    const states = (hr.doors ?? []).map((door) =>
      parseState(new URL(door.href, "https://karta.example").search, "hr"),
    );
    expect(states.map((state) => state.fastChargers)).toEqual([false, true, true]);
    for (const state of states) {
      expect(state.layers.has("chargers")).toBe(true);
      expect([...state.countries]).toEqual(["HR"]);
      expect(state.view).toMatchObject({ lat: 44.5, lng: 16.4, zoom: 5.7 });
    }
  });

  it("answers its questions with words the page itself shows, and names both sources", () => {
    for (const each of pages) {
      const shown = text(each.sections.map((one) => one.html).join(" "));
      const faq = each.jsonLd[1] as { mainEntity: { acceptedAnswer: { text: string } }[] };
      expect(faq.mainEntity).toHaveLength(3);
      for (const question of faq.mainEntity)
        for (const sentence of question.acceptedAnswer.text.split(/(?<=\.) (?=[A-ZČŠŽ])/))
          expect(shown).toContain(sentence);
      expect(pageMarkdown(each, site)).toContain("openstreetmap.org/copyright");
      expect(shown).toContain("GeoNames (CC BY 4.0)");
    }
  });

  it("is linked from the home page, Croatia's page, the sitemap and llms.txt", () => {
    expect(homeBody(site, "hr")).toContain('href="/punionice/"');
    const built = buildPages(site);
    const linking = (path: string): boolean =>
      (built.find((each) => each.path === path)?.sections ?? []).some((one) =>
        one.html.includes('href="/punionice/"'),
      );
    expect(linking("/zemlja/hr/")).toBe(true);
    expect(linking("/zemlja/si/")).toBe(false);
    const xml = sitemapFiles("https://karta.example", built, site.current.createdAt)
      .map((file) => file.xml)
      .join("");
    for (const each of pages) expect(xml).toContain(`<loc>https://karta.example${each.path}</loc>`);
    expect(llmsTxt(site)).toContain("/en/charging-stations/");
  });

  it("does not exist, and nothing links to it, while the build lacks either file", () => {
    for (const without of [bareSite(), bareSite({ stats }), bareSite({ fastChargers })]) {
      expect(chargerPages(without)).toEqual([]);
      expect(chargerLinks(without, "hr")).toEqual([]);
      expect(homeBody(without, "hr")).not.toContain("/punionice/");
    }
  });
});
