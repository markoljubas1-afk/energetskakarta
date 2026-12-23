import { describe, expect, it } from "vitest";

import { SAMPLE_PROJECTIONS } from "../data/projections.fixture";
import { weakDescriptions } from "./descriptions.fixture";
import { rangeColumns } from "./charts";
import { pageMarkdown } from "./markdown";
import { projectionLinks, projectionPages } from "./projectionPages";
import { bareSite } from "./site.fixture";

const site = bareSite({ projections: SAMPLE_PROJECTIONS });
const pages = projectionPages(site);
const page = (path: string) => {
  const found = pages.find((each) => each.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};
const text = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("projection pages", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(pages)).toEqual([]);
  });

  it("exist for every country in both languages, and not without the document", () => {
    expect(pages).toHaveLength(16);
    expect(page("/projekcije/hr/").alternatePath).toBe("/en/projections/hr/");
    expect(page("/en/projections/at/").alternatePath).toBe("/projekcije/at/");
    expect(projectionPages(bareSite())).toEqual([]);
    expect(projectionLinks(bareSite(), "hr", "HR")).toEqual([]);
    expect(projectionLinks(site, "en", "SI")[0]).toContain('href="/en/projections/si/"');
  });

  it("opens with the base scenario, its range and its start, and the FAQ repeats it word for word", () => {
    const hr = page("/projekcije/hr/");
    expect(hr.lead).toContain(
      "Prema osnovnom scenariju, Hrvatska bi krajem 2031. imala 2,68 GW sunčanih elektrana (krajem 2024.: 902 MW); raspon scenarija je od 1,79 GW do 3,11 GW.",
    );
    // no pace and no dated project: the three scenarios are one figure, said once
    expect(hr.lead).toContain("2,19 GW hidroelektrana (krajem 2023.: 2,19 GW); sva tri scenarija daju isto.");
    const faq = hr.jsonLd[1] as { mainEntity: { acceptedAnswer: { text: string } }[] };
    for (const question of faq.mainEntity) expect(hr.lead).toContain(question.acceptedAnswer.text);
    expect(faq.mainEntity).toHaveLength(3);
  });

  it("says it is a scenario, names its sources and never doubles a full stop", () => {
    for (const each of pages) {
      const all = [each.lead, ...each.sections.map((section) => section.html)].map(text).join(" ");
      expect(all).not.toMatch(/\.\./);
      expect(each.description).toMatch(/Scenarij, ne prognoza|A scenario, not a forecast/);
    }
    const method = page("/en/projections/hr/").sections.at(-1);
    expect(method?.heading).toBe("How it is calculated");
    expect(text(method?.html ?? "")).toContain("not a forecast or a guarantee");
    expect(text(method?.html ?? "")).toContain("Eurostat: CC-BY-4.0");
    expect(text(method?.html ?? "")).toContain("planned ones at 75%");
  });

  it("has a battery section only where ENTSO-E reports batteries", () => {
    expect(page("/projekcije/hr/").sections.map((each) => each.heading)).toContain("Baterije");
    expect(page("/projekcije/si/").sections.map((each) => each.heading)).not.toContain("Baterije");
  });

  it("draws with rect and line only and keeps the table as the Markdown copy", () => {
    const solar = page("/projekcije/hr/").sections[0]?.html ?? "";
    expect(solar).toContain('class="columns ranged" aria-hidden="true"');
    expect(solar).not.toMatch(/<(path|polyline|polygon)\b/);
    const markdown = pageMarkdown(page("/projekcije/hr/"), site);
    expect(markdown).toContain("| 2031 | – | 1,79 GW | 2,68 GW | 3,11 GW | 2,77 TWh |");
    expect(markdown).not.toContain("Raspon: konzervativni");
  });
});

describe("rangeColumns", () => {
  const legend = { measured: "M", range: "R", base: "B" };
  it("draws a measured column, a range with its base line, and nothing for an empty chart", () => {
    const html = rangeColumns(
      [
        { label: "2024", measured: 50, range: null },
        { label: "2025", measured: null, range: { low: 40, base: 60, high: 100 } },
      ],
      100,
      ["100", "50", "0"],
      legend,
    );
    expect(html).toContain('<rect class="col cur" x="70.0" y="100.0" width="360.0" height="100.0" rx="3"/>');
    expect(html).toContain('<rect class="rng" x="570.0" y="0.0" width="360.0" height="120.0" rx="3"/>');
    expect(html).toContain('<line class="mid" x1="570.0" x2="930.0" y1="80.0" y2="80.0"/>');
    expect(rangeColumns([], 100, ["", "", ""], legend)).toBe("");
    expect(rangeColumns([{ label: "x", measured: 1, range: null }], 0, ["", "", ""], legend)).toBe("");
  });
});
