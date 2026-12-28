/** "Obećano i izgrađeno": what the page may and may not say about a project (tasks/todo.md, text rules). */
import { describe, expect, it } from "vitest";

import { SAMPLE_PLANNED_YEARS, SAMPLE_PROMISES } from "../data/promises.fixture";
import { PlannedYearsSchema, PromisesSchema, type PlannedYears } from "../data/promises";
import type { SearchIndex } from "../data/search";
import { weakDescriptions } from "./descriptions.fixture";
import { homeBody } from "./home";
import { pageMarkdown } from "./markdown";
import { buildPages, type SiteData, type StaticPage } from "./pages";
import { pageHash, staticFiles } from "./prerender";
import { dueText, promiseCsvFiles, promiseLinks, promisePages } from "./promisePages";
import { bareSite } from "./site.fixture";
import { llmsTxt } from "./sitemap";

type PlantRow = [string, string, "plants", string, number, number, string];
const row = (id: string, name: string, country: string, mw: string): PlantRow => [
  id,
  name,
  "plants",
  country,
  16,
  45,
  `solar|${mw}`,
];
const index = {
  version: 1 as const,
  fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
  rows: [
    row("gem:L1:planned", "SE Buduća", "HR", "297"),
    row("gem:L2:construction", "SE Prošla", "XK", "150"),
    row("gem:L3:planned", "SE Medijska", "BA", "125"),
    row("gem:L4:operating", "VE Radi", "ME", "55"),
    row("gem:L5:planned", "SE Bez roka", "HR", ""),
  ],
} satisfies SearchIndex;
const siteOn = (day: string, plannedYears: PlannedYears | null = null): SiteData =>
  bareSite({
    index,
    promises: PromisesSchema.parse(SAMPLE_PROMISES),
    plannedYears,
    energyUpdatedAt: `${day}T06:00:00Z`,
  });
const site = siteOn("2026-12-28", PlannedYearsSchema.parse(SAMPLE_PLANNED_YEARS));
const pageOf = (from: SiteData, path: string): StaticPage => {
  const found = promisePages(from).find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const hr = pageOf(site, "/obecano-i-izgradeno/");
const en = pageOf(site, "/en/promised-and-built/");
const text = (html: string): string =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ ([,)])/g, "$1");
const all = (page: StaticPage): string => page.sections.map(({ html }) => html).join("");
/** the text of one project's row */
const rowOf = (page: StaticPage, slug: string): string => {
  const found = new RegExp(`<tr id="${slug}">[\\s\\S]*?</tr>`).exec(all(page));
  if (!found) throw new Error(`no row ${slug}`);
  return text(found[0]);
};

describe("the page of promised dates", () => {
  it("exists in both languages, each the other's twin, with descriptions that fit a search result", () => {
    expect(hr.alternatePath).toBe(en.path);
    expect(en.alternatePath).toBe(hr.path);
    expect(weakDescriptions([hr, en])).toEqual([]);
  });

  it("says how many run and how many are past a date, in the first heading and the tiles", () => {
    expect(hr.sections[0]?.heading).toBe(
      "Od praćenih projekata (5) radi 1, a rok je prošao bez potvrde rada za 1",
    );
    expect(text(hr.figures ?? "")).toContain("uz to prema datumu iz medija: 1");
    expect(text(hr.figures ?? "")).toContain("s pomaknutim rokom: 1");
  });

  it("does not say that a date passed when only the media gave it", () => {
    const media = rowOf(hr, "gem-L3-planned");
    expect(media).toContain("datum naveden u medijima je prošao, nismo našli potvrdu da radi");
    expect(media).not.toContain("rok je prošao");
    expect(rowOf(hr, "gem-L2-construction")).toContain("rok je prošao, nismo našli potvrdu da radi");
    expect(text(all(hr) + all(en))).not.toMatch(/nije izgrađen|not built|kasni za|is late/i);
  });

  it("links every date and state to its page and says when an earlier plan is not dated", () => {
    const past = rowOf(hr, "gem-L2-construction");
    expect(past).toContain("2022. (nadležno tijelo, bez datuma objave)");
    expect(past).toContain("svibanj 2024. (investitor, 22. svibnja 2023.)");
    for (const { promises, now } of SAMPLE_PROMISES.projects) {
      for (const { source } of [...promises, now]) {
        if (source !== undefined) expect(all(hr)).toContain(`href="${source}"`);
      }
    }
  });

  it("turns on New Year's Day for a promise that named the year", () => {
    expect(rowOf(hr, "gem-L1-planned")).toContain("rok još traje");
    const later = pageOf(siteOn("2027-01-01"), "/obecano-i-izgradeno/");
    expect(rowOf(later, "gem-L1-planned")).toContain("rok je prošao");
    // already the new year in Zagreb, though not yet by universal time
    const night = bareSite({
      index,
      promises: PromisesSchema.parse(SAMPLE_PROMISES),
      energyUpdatedAt: "2026-12-31T23:30:00Z",
    });
    expect(rowOf(pageOf(night, "/obecano-i-izgradeno/"), "gem-L1-planned")).toContain("rok je prošao");
  });

  it("goes by the day the pages are built, even while the energy totals wait", () => {
    const built = pageOf({ ...site, builtAt: "2027-01-01T05:00:00Z" }, "/obecano-i-izgradeno/");
    expect(rowOf(built, "gem-L1-planned")).toContain("rok je prošao");
  });

  it("does not look changed from one day to the next, only when a date passes or a month begins", () => {
    const hash = (day: string): string => pageHash(pageOf(siteOn(day), "/obecano-i-izgradeno/"));
    expect(hash("2026-12-30")).toBe(hash("2026-12-31"));
    expect(hash("2027-01-01")).not.toBe(hash("2026-12-31"));
  });

  it("adds up the capacity by country and state, and says when the list was checked", () => {
    const summary = pageMarkdown(hr, site);
    expect(summary).toContain("| Crna Gora | 1 (55 MW) | – | – | – | – | 1 (55 MW) |");
    expect(summary).toContain("| Ukupno | 1 (55 MW) | 1 (150 MW) | 1 (125 MW) | 1 (297 MW) |");
    expect(hr.lead).toContain("Popis je provjeren 28. prosinca 2026.");
  });

  it("shows the day of a check older than 90 days", () => {
    expect(all(hr)).not.toContain("zadnja provjera");
    const old = pageOf(siteOn("2027-04-01"), "/obecano-i-izgradeno/");
    expect(rowOf(old, "gem-L5-planned")).toContain("zadnja provjera 28. prosinca 2026.");
  });

  it("carries the footnote where Kosovo is named", () => {
    expect(rowOf(hr, "gem-L2-construction")).toContain("Kosovo*");
    expect(all(hr)).toContain("1244/1999");
    expect(all(en)).toContain("1244/1999");
  });

  it("tells which years moved since the record began, and that none did", () => {
    expect(text(all(hr))).toContain("zasad za 1 elektranu u planu i gradnji");
    expect(all(hr)).toContain("nijedna godina nije promijenila");
    const record = PlannedYearsSchema.parse(SAMPLE_PLANNED_YEARS);
    const plant = record.plants["gem:L1:planned"];
    if (!plant) throw new Error("no plant");
    const moved = siteOn("2027-02-10", {
      ...record,
      plants: {
        "gem:L1:planned": { ...plant, years: [...plant.years, { year: 2028, seen: "2027-02-08" }] },
      },
    });
    expect(text(all(pageOf(moved, "/obecano-i-izgradeno/")))).toContain(
      "2026. (28. prosinca 2026.) → 2028. (8. veljače 2027.)",
    );
  });

  it("writes each kind of date in words", () => {
    expect(["2026", "2028-08", "2026-Q2", "2026-H2", "2027-summer"].map((due) => dueText(due, "hr"))).toEqual(
      ["2026.", "kolovoz 2028.", "2. tromjesečje 2026.", "2. polugodište 2026.", "ljeto 2027."],
    );
    expect(dueText("2026-Q2", "en")).toBe("Q2 2026");
  });

  it("keeps its rows in the text copy, without any markup left", () => {
    const copy = pageMarkdown(hr, site);
    expect(copy).toContain("| [SE Buduća](https://karta.example/objekt/gem-L1-planned/), 297 MW |");
    expect(copy).not.toMatch(/<[a-z]/);
  });

  it("gives the table as CSV in both languages, beside the pages", () => {
    const files = new Map(promiseCsvFiles(site));
    const lines = files.get("/obecano-i-izgradeno/podaci.csv")?.trim().split("\r\n") ?? [];
    expect(lines).toHaveLength(6);
    expect(lines.find((line) => line.startsWith("gem:L3"))).toContain("passed_media,2026-12-28");
    expect(files.get("/en/promised-and-built/data.csv")).toContain("The municipality extended");
    expect(staticFiles(site).has("obecano-i-izgradeno/podaci.csv")).toBe(true);
  });

  it("is linked from the countries it has projects in, the home page, a plant's page and llms.txt", () => {
    expect(promiseLinks(site, "hr", "HR")).toHaveLength(1);
    expect(promiseLinks(site, "hr", "SI")).toEqual([]);
    expect(homeBody(site, "hr")).toContain("/obecano-i-izgradeno/");
    expect(llmsTxt(site)).toContain("/en/promised-and-built/");
    const plant = buildPages(site).find((page) => page.path === "/objekt/gem-L1-planned/");
    expect(plant && all(plant)).toContain("/obecano-i-izgradeno/#gem-L1-planned");
  });

  it("leaves out a project the map no longer has, and the page while there is no list", () => {
    const fewer = bareSite({
      index: { ...index, rows: index.rows.slice(1) },
      promises: PromisesSchema.parse(SAMPLE_PROMISES),
    });
    expect(all(pageOf(fewer, "/obecano-i-izgradeno/"))).not.toContain("gem-L1-planned");
    expect(promisePages(bareSite())).toEqual([]);
    expect(promiseCsvFiles(bareSite())).toEqual([]);
    expect(homeBody(bareSite(), "hr")).not.toContain("/obecano-i-izgradeno/");
  });
});
