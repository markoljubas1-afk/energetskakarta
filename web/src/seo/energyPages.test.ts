import { describe, expect, it } from "vitest";

import type { Current } from "../data/current";
import type { Periods } from "../data/energy";
import type { Live } from "../data/live";
import { INSTALLED } from "../data/installed.fixture";
import { installedCountry } from "../data/installed";
import { weakDescriptions } from "./descriptions.fixture";
import {
  dayPrices,
  droppedSources,
  extremeHours,
  lastComplete,
  localDate,
  priceBand,
  priceDays,
  shownYears,
  yearRows,
} from "./energyPages";
import { renderPage } from "./html";
import { buildPages, type SiteData, type StaticPage } from "./pages";
import { llmsTxt } from "./sitemap";
import { SAMPLE_CURRENT } from "./site.fixture";

const current: Current = {
  ...SAMPLE_CURRENT,
  buildId: "20261108T060000Z",
  createdAt: "2026-11-08T06:00:00+00:00",
};

/** Invented figures in MWh: HR 2024 and 2025 complete, 2026 only 85 % reported; SI has 2025 only. */
const block = (
  periods: string[],
  generation: Record<string, (number | null)[]>,
  load: (number | null)[],
  coverage: number[],
) => ({ periods, generation, consumption: {}, load, coverage: { generation: coverage, load: coverage } });
const years = ["2024", "2025", "2026"];
const energy: Periods = {
  version: 1,
  unit: "MWh",
  countries: {
    HR: {
      months: block([], {}, [], []),
      years: block(
        years,
        {
          hydro: [6_000_000, 6_500_000, 4_000_000],
          wind: [2_000_000, 2_200_000, 1_500_000],
          solar: [500_000, 900_000, 800_000],
          gas: [2_000_000, 1_400_000, 900_000],
          pumped_storage: [100_000, 100_000, 50_000],
        },
        [18_000_000, 18_500_000, 15_000_000],
        [1, 1, 0.85],
      ),
    },
    SI: {
      months: block([], {}, [], []),
      years: block(
        years,
        { nuclear: [null, 5_400_000, null], hydro: [null, 4_000_000, null] },
        [null, 13_000_000, null],
        [0, 1, 0],
      ),
    },
  },
};

const hoursOf = (date: string): string[] =>
  Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, "0")}:00:00+01:00`);
const today = hoursOf("2026-11-08");
const tomorrow = hoursOf("2026-11-09");
const live: Live = {
  version: 1,
  generatedAt: "2026-11-08T12:30:00+00:00",
  timezone: "Europe/Zagreb",
  hours: [...today, ...tomorrow],
  flows: [],
  prices: {
    // HR: 80 €/MWh all day, except 40 at 13:00 and 160 at 18:00, and no price at 03:00; tomorrow 100
    HR: {
      zone: "10YHR-HEP------M",
      eurPerMwh: [
        ...today.map((_, h) => (h === 3 ? null : h === 13 ? 40 : h === 18 ? 160 : 80)),
        ...tomorrow.map(() => 100),
      ],
    },
    SI: { zone: "10YSI-ELES-----O", eurPerMwh: [...today.map(() => 90), ...tomorrow.map(() => null)] },
    IT_NORD: { zone: "10Y1001A1001A73I", eurPerMwh: [...today.map(() => 110), ...tomorrow.map(() => 120)] },
  },
  missing: { flows: [], prices: ["BA", "ME"] },
};

const site: SiteData = {
  siteUrl: "https://karta.example",
  dataBaseUrl: "https://podaci.example/",
  current,
  stats: { version: 1, voltageClasses: [], note: "", plants: {}, substations: {}, lineKm: {} },
  index: { version: 1, fields: ["id", "name", "layer", "country", "lon", "lat", "detail"], rows: [] },
  cities: null,
  diff: null,
  energy,
  live,
};
const pages = buildPages(site);
const page = (path: string): StaticPage => {
  const found = pages.find((p) => p.path === path);
  if (!found) throw new Error(`no page ${path}`);
  return found;
};

describe("generation by year", () => {
  it("describes every page in whole sentences that fit a search result", () => {
    expect(weakDescriptions(pages)).toEqual([]);
  });

  it("sums the sources, counts renewables without pumped storage and marks incomplete years", () => {
    const rows = yearRows(energy, "HR") ?? [];
    // 2025: 6.5 + 2.2 + 0.9 + 1.4 + 0.1 = 11.1 TWh; renewables 6.5 + 2.2 + 0.9 = 9.6 TWh
    expect(rows[1]).toMatchObject({ year: "2025", total: 11_100_000, renewable: 9_600_000, complete: true });
    expect(rows[1]?.share).toBeCloseTo(9.6 / 11.1, 6);
    expect(rows[2]?.complete).toBe(false);
    expect(lastComplete(rows)?.year).toBe("2025");
    expect(yearRows(energy, "IT")).toBeNull();
  });

  it("say how much of the year was Croatia's half of Krško, on Croatia's page and on Slovenia's", () => {
    // half of Slovenia's 5.4 TWh of nuclear in 2025, against Croatia's 18.5 TWh consumed
    const plain = (value: string): string => value.replace(/\p{Zs}/gu, " ");
    expect(plain(page("/proizvodnja/hr/").lead)).toContain(
      "<p>Hrvatskoj pripada i polovica proizvodnje Nuklearne elektrane Krško, oko 2,7 TWh (14,6 % potrošnje).",
    );
    expect(plain(page("/proizvodnja/si/").lead)).toContain(
      "<p>Polovica proizvodnje Nuklearne elektrane Krško, oko 2,7 TWh, pripada Hrvatskoj (HEP).",
    );
    expect(plain(page("/en/electricity-generation/si/").lead)).toContain(
      "about 2.7 TWh, belongs to Croatia (HEP)",
    );
  });

  it("writes a citable line about the latest complete year", () => {
    const hr = page("/proizvodnja/hr/");
    expect(hr.title).toBe("Proizvodnja struje u Hrvatskoj po izvorima (2024.–2025.)");
    // 9.6 / 11.1 = 86.5 %; hydro 6.5 / 11.1 = 58.6 %, wind 19.8 %, solar 8.1 %
    expect(hr.lead).toContain(
      "Hrvatska je u 2025. proizvela 11,1 TWh struje; obnovljivi izvori dali su 86,5",
    );
    expect(hr.lead).toContain("hidro 58,6");
    expect(hr.lead).toContain("Potrošnja (ukupno opterećenje sustava) bila je 18,5 TWh.");
    const years = hr.sections.find((section) => section.heading === "Po godinama")?.html ?? "";
    expect(years).toContain('<th scope="row">2026*</th>');
    expect(years).toContain("<p>* 2026.: godina još traje</p>");
    expect(years).not.toContain("nije prijavila");
    // the same year once it is over: then it is the platform that lacks days
    const later = buildPages({ ...site, energyUpdatedAt: "2027-02-01T06:00:00Z" });
    const after = later.find((each) => each.path === "/proizvodnja/hr/")?.sections;
    expect(after?.find((section) => section.heading === "Po godinama")?.html).toContain(
      "<p>* 2026.: platforma nije prijavila sve dane</p>",
    );
    expect(years.indexOf("2026*")).toBeLessThan(years.indexOf(">2024<"));
    expect(page("/en/electricity-generation/hr/").title).toBe(
      "Electricity generation in Croatia by source (2024–2025)",
    );
  });

  it("lists every country with data on the overview, and links it from the country page", () => {
    const overview = page("/proizvodnja/").sections[0]?.html ?? "";
    expect(overview).toContain('<a href="/proizvodnja/hr/">Hrvatska</a>');
    expect(overview).toContain('<a href="/proizvodnja/si/">Slovenija</a>');
    expect(overview).toContain("Nuklearna"); // Slovenia's largest source in 2025
    const country = page("/zemlja/hr/").sections.find(
      (s) => s.heading === "Proizvodnja struje i cijene",
    )?.html;
    expect(country).toContain('<a href="/proizvodnja/hr/">Proizvodnja struje u Hrvatskoj</a>');
    expect(country).toContain('<a href="/cijene-struje/">Cijena struje danas</a>');
    expect(pages.some((p) => p.path === "/proizvodnja/it/")).toBe(false);
  });
});

describe("sources the platform stopped reporting (Faza AX)", () => {
  /** Kosovo as published on 2026-12-08, rounded: hydro and wind until 2023, then lignite only */
  const kosovo: Periods = {
    version: 1,
    unit: "MWh",
    countries: {
      XK: {
        months: block([], {}, [], []),
        years: block(
          ["2022", "2023", "2024", "2025"],
          {
            lignite: [5_800_000, 5_080_000, 5_640_000, 4_840_000],
            hydro: [30_000, 10_000, null, null],
            wind: [230_000, 110_000, null, null],
          },
          [6_320_000, 6_430_000, 6_490_000, 6_780_000],
          [1, 1, 1, 1],
        ),
      },
    },
  };

  it("names them and the year they stopped", () => {
    expect(droppedSources(yearRows(kosovo, "XK") ?? [])).toEqual({
      since: "2024",
      sources: ["hydro", "wind"],
    });
    expect(droppedSources(yearRows(energy, "HR") ?? [])).toBeNull();
  });

  it("leaves a fossil series that disappears: the platform renamed it (Montenegro's coal became lignite)", () => {
    // invented MWh in the shape of the published data: "coal" until 2017, "lignite" after it
    const montenegro: Periods = {
      version: 1,
      unit: "MWh",
      countries: {
        ME: {
          months: block([], {}, [], []),
          years: block(
            ["2017", "2018"],
            { coal: [1_400_000, null], lignite: [null, 1_500_000], hydro: [1_000_000, 1_900_000] },
            [3_300_000, 3_400_000],
            [1, 1],
          ),
        },
      },
    };
    expect(droppedSources(yearRows(montenegro, "ME") ?? [])).toBeNull();
  });

  it("says so under the lead of the country's page", () => {
    const found = buildPages({ ...site, energy: kosovo }).find((each) => each.path === "/proizvodnja/xk/");
    expect(found?.lead).toContain(
      "Od 2024. ENTSO-E za ovu zemlju nema proizvodnje iz izvora koje je prije navodio (hidro, vjetar)",
    );
    expect(page("/proizvodnja/hr/").lead).not.toContain("prije navodio");
  });
});

describe("day-ahead prices", () => {
  it("takes today as the local day the document was made, and tomorrow once it has prices", () => {
    expect(localDate("2026-11-08T23:30:00+00:00", "Europe/Zagreb")).toBe("2026-11-09");
    const days = priceDays(live);
    expect(days?.today.date).toBe("2026-11-08");
    expect(days?.tomorrow?.date).toBe("2026-11-09");
    // Slovenia has no prices for tomorrow yet: it is left out of tomorrow, not shown as zero
    expect(days?.tomorrow?.zones.map((zone) => zone.country)).toEqual(["HR", "IT"]);
  });

  it("averages the hours that have a price and finds the lowest and highest hour", () => {
    const hr = dayPrices(live, "2026-11-08").zones.find((zone) => zone.country === "HR");
    // 21 hours at 80 + 40 + 160 = 1880 over 23 hours with a price = 81.739…
    expect(hr?.average).toBeCloseTo(1880 / 23, 6);
    expect(hr?.low).toEqual({ value: 40, hour: "13:00" });
    expect(hr?.high).toEqual({ value: 160, hour: "18:00" });
    expect(hr?.values[3]).toBeNull();
  });

  it("puts the day's figures for Croatia in the first sentence", () => {
    const prices = page("/cijene-struje/");
    expect(prices.heading).toBe("Cijena struje na burzi, 8. studenoga 2026.");
    expect(prices.lead).toContain(
      "Cijena struje na burzi dan-unaprijed za 8. studenoga 2026., Hrvatska: prosječno 81,74 €/MWh, najniža 40,00 €/MWh (13:00), najviša 160,00 €/MWh (18:00).",
    );
    expect(prices.lead).toContain("Za 9. studenoga 2026. prosjek je 100,00 €/MWh.");
    expect(prices.sections.map((s) => s.heading)).toContain("Po satu, 9. studenoga 2026. (€/MWh)");
    expect(page("/en/electricity-prices/").alternatePath).toBe("/cijene-struje/");
    expect(buildPages({ ...site, live: null }).some((p) => p.path === "/cijene-struje/")).toBe(false);
  });

  it("gives a colour to every price, zero not among the negative ones", () => {
    expect([-0.01, 0, 49.99, 50, 199.99, 200, 900].map(priceBand)).toEqual([0, 1, 1, 2, 4, 5, 5]);
  });

  /** the pages of a day of Croatia's prices, one per hour label */
  const pagesOf = (hours: string[], eurPerMwh: (number | null)[]) => {
    const one: Live = {
      ...live,
      generatedAt: `${hours[0]?.slice(0, 10) ?? ""}T12:30:00+00:00`,
      hours,
      prices: { HR: { zone: "10YHR-HEP------M", eurPerMwh } },
    };
    const built = buildPages({ ...site, live: one });
    const at = (path: string) => built.find((each) => each.path === path);
    return { live: one, hr: at("/cijene-struje/"), en: at("/en/electricity-prices/") };
  };
  const cells = (html: string): number =>
    (/<b>/.exec(html) ? html.slice(html.indexOf("Hrvatska")).split("</div>")[0] : "")?.match(/<i/g)?.length ??
    0;

  it("opens with the cheapest and the dearest hour, and outlines them", () => {
    const { hr, en } = pagesOf(
      today,
      today.map((_, h) => (h === 13 || h === 14 ? 0 : h === 23 ? 160 : 80)),
    );
    expect(hr?.heading).toBe(
      "Cijena struje u Hrvatskoj, 8. studenoga: najniža od 13 do 15\u00a0h, najviša od 23 do 24\u00a0h",
    );
    expect(en?.heading).toBe(
      "Electricity price in Croatia, 8 November: lowest 13:00–15:00, highest 23:00–24:00",
    );
    const html = hr?.sections[0]?.html ?? "";
    expect(html).toContain("<h3>8. studenoga 2026.</h3>");
    expect(html.match(/class="p1 x"/g)).toHaveLength(2);
    expect(html).toContain('<i class="p4 x" title="23:00, 160,00 €/MWh"></i>');
    expect(html).not.toMatch(/ style=|<script/);
    expect(hr?.lead).toContain("To je veleprodajna cijena, ne cijena na računu kućanstva.");
  });

  it("claims no cheapest hour for a day with a missing hour or with one price, and leaves the hour empty", () => {
    const html = page("/cijene-struje/").sections[0]?.html ?? "";
    expect(html).toContain("<h3>8. studenoga 2026.</h3>");
    expect(html).not.toContain(' x"');
    expect(html).toContain('title="02:00, 80,00 €/MWh"></i><i></i><i');
    expect(
      pagesOf(
        today,
        today.map(() => 80),
      ).hr?.heading,
    ).toBe("Cijena struje na burzi, 8. studenoga 2026.");
  });

  it("says of tomorrow when it is cheapest and dearest, under its own date", () => {
    const { hr } = pagesOf(
      [...today, ...tomorrow],
      [...today.map((_, h) => 80 + h), ...tomorrow.map((_, h) => (h === 4 ? -5 : 60 + h))],
    );
    const html = hr?.sections[0]?.html ?? "";
    expect(html).toContain(
      "<h3>9. studenoga 2026.: cijena u Hrvatskoj najniža od 4 do 5\u00a0h, najviša od 23 do 24\u00a0h</h3>",
    );
    expect(html).toContain('class="p0 x"');
  });

  it("draws the days of 23 and 25 hours with a field for each", () => {
    const spring = hoursOf("2026-03-29").filter((_, h) => h !== 2);
    const autumn = hoursOf("2026-10-25");
    autumn.splice(3, 0, "2026-10-25T02:00:00+01:00");
    for (const hours of [spring, autumn]) {
      const { hr, live: one } = pagesOf(
        hours,
        hours.map((_, h) => 60 + h),
      );
      expect(cells(hr?.sections[0]?.html ?? "")).toBe(hours.length);
      const day = dayPrices(one, hours[0]?.slice(0, 10) ?? "");
      const zone = day.zones[0];
      if (!zone) throw new Error("no zone");
      expect(extremeHours(day, zone, "high")).toMatchObject({ from: 23, to: 24 });
    }
  });

  it("writes every price with two decimals, says whose Italy's is, and has a short name in the trail", () => {
    const prices = page("/cijene-struje/");
    const [, summary, hours] = prices.sections;
    for (const table of [summary?.html ?? "", hours?.html ?? ""]) {
      expect(table).toContain("Italija (sjever)");
      expect(table).not.toContain("IT_NORD");
      const cells = [...table.matchAll(/<td class="num">([^<]+)</g)].map(([, cell = ""]) => cell);
      expect(cells.length).toBeGreaterThan(0);
      for (const cell of cells) expect(cell).toMatch(/^−?[\d.]+,\d\d( \(\d\d:00\))?$/);
    }
    expect(page("/en/electricity-prices/").sections[1]?.html).toContain("Italy (north)");
    const html = renderPage(prices, site);
    expect(html).toContain('<li aria-current="page">Cijena struje danas</li>');
  });

  it("names the countries without a price from the data, not from memory", () => {
    const note = page("/cijene-struje/").sections.at(-1)?.html ?? "";
    expect(note).toContain(
      "ENTSO-E za taj dan nema cijenu za: Mađarska, Srbija, Bosna i Hercegovina, Crna Gora",
    );
    expect(note).not.toContain("nemaju burzu");
  });

  it("are announced in llms.txt", () => {
    const text = llmsTxt(site);
    expect(text).toContain("(https://karta.example/en/electricity-generation/)");
    expect(text).toContain("(https://karta.example/en/electricity-prices/)");
  });
});

describe("installed capacity (ENTSO-E)", () => {
  const plain = (value: string): string => value.replace(/\p{Zs}/gu, " ");
  const withInstalled = buildPages({ ...site, installed: INSTALLED });
  const at = (path: string): StaticPage => {
    const found = withInstalled.find((p) => p.path === path);
    if (!found) throw new Error(`no page ${path}`);
    return found;
  };
  const section = (path: string, heading: string): string =>
    plain(at(path).sections.find((each) => each.heading === heading)?.html ?? "");

  it("takes the country's latest year, its sources largest first, and the year five before", () => {
    const hr = installedCountry(INSTALLED, "HR");
    expect(hr?.latest.year).toBe(2026);
    expect(hr?.earlier?.year).toBe(2021);
    expect(hr?.sources.map((source) => source.tech)).toEqual([
      "hydro",
      "wind",
      "solar",
      "gas",
      "pumped_storage",
      "battery",
    ]);
    // a source the country did not have five years before grew from nothing, not from an unknown
    expect(hr?.sources.find((source) => source.tech === "battery")?.before).toBe(0);
    // Slovenia already has 2027, and nothing five years before it
    expect(installedCountry(INSTALLED, "SI")?.earlier).toBeNull();
    expect(installedCountry(INSTALLED, "IT")).toBeNull();
  });

  it("gets a section on the generation page, with the growth of sun and wind and where Krško is counted", () => {
    const html = section("/proizvodnja/hr/", "Instalirana snaga po izvoru");
    expect(html).toContain(
      "<p>Na početku 2026. u Hrvatskoj je bilo instalirano 4,64 GW elektrana, prema podacima koje operator prijenosnog sustava prijavljuje ENTSO-E-u. Najveći izvori: hidroelektrane 1,87 GW, vjetroelektrane 1,31 GW, sunčane elektrane 620 MW.</p>",
    );
    expect(html).toContain(
      "<p>U pet godina (od početka 2021.): sunčane elektrane s 85 MW na 620 MW, vjetroelektrane s 796 MW na 1,31 GW.</p>",
    );
    expect(html).toContain(
      "NE Krško nije u ovom zbroju: ENTSO-E cijelu njezinu snagu (700 MW) vodi u Sloveniji",
    );
    expect(html).toContain("oko 350 MW, pripada Hrvatskoj (HEP)");
    expect(html).toContain("Na početku 2021.");
    expect(html).toContain("novo"); // the battery
    expect(html).toContain('<th scope="row">2026</th>');
    expect(html.indexOf(">2026<")).toBeLessThan(html.indexOf(">2021<"));
    const si = section("/proizvodnja/si/", "Instalirana snaga po izvoru");
    expect(si).toContain("Na početku 2027. u Sloveniji je bilo instalirano 2,4 GW elektrana");
    expect(si).toContain("Nuklearna snaga je cijela NE Krško (700 MW)");
    expect(si).not.toContain("U pet godina");
    expect(section("/en/electricity-generation/hr/", "Installed capacity by source")).toContain(
      "At the start of 2026, Croatia had 4.64 GW of generation capacity installed",
    );
  });

  it("puts the section's first sentence in the FAQ and the variable in the Dataset", () => {
    const ld = at("/proizvodnja/hr/").jsonLd;
    const faq = ld.find((each) => each["@type"] === "FAQPage") as {
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(faq.mainEntity[0]?.name).toBe("Koliko je instalirane snage elektrana u Hrvatskoj?");
    expect(plain(faq.mainEntity[0]?.acceptedAnswer.text ?? "")).toMatch(/^Na početku 2026\. u Hrvatskoj/);
    expect(ld.find((each) => each["@type"] === "Dataset")?.variableMeasured).toContain(
      "instalirana snaga po izvoru (MW)",
    );
  });

  it("gets a tile and a sentence on the country page that say why it differs from the map", () => {
    const hr = at("/zemlja/hr/");
    expect(plain(hr.figures ?? "")).toContain("Instalirana snaga (ENTSO-E)");
    expect(plain(hr.figures ?? "")).toContain("na početku 2026., bez polovice NE Krško");
    const capacity = section("/zemlja/hr/", "Instalirana snaga po tehnologiji");
    expect(capacity).toContain("Prema ENTSO-E-u, na početku 2026. u Hrvatskoj je bilo instalirano 4,64 GW.");
    expect(capacity).toContain("ponegdje i male elektrane na krovovima, kojih na karti nema");
    expect(plain(at("/en/country/si/").figures ?? "")).toContain("at the start of 2027, with all of Krško");
  });

  it("is left out without the document", () => {
    expect(page("/proizvodnja/hr/").sections.map((each) => each.heading)).not.toContain(
      "Instalirana snaga po izvoru",
    );
    expect(page("/zemlja/hr/").figures ?? "").not.toContain("ENTSO-E");
  });
});

describe("the year in colour on a country's page", () => {
  const days = Array.from({ length: 365 }, (_, i) =>
    new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
  );
  const whole = days.map(() => 1);
  const file = (generation: Record<string, number[]>) => ({
    version: 1 as const,
    year: 2025,
    unit: "MWh" as const,
    days,
    countries: {
      HR: {
        generation,
        consumption: {},
        load: days.map(() => null),
        coverage: { generation: whole, load: whole },
      },
    },
  });
  const page = (site: SiteData): StaticPage | undefined =>
    buildPages(site).find((each) => each.path === "/proizvodnja/hr/");
  const base: SiteData = {
    siteUrl: "https://karta.example",
    dataBaseUrl: "https://podaci.example/",
    current,
    stats: { version: 1, voltageClasses: [], note: "", plants: {}, substations: {}, lineKm: {} },
    index: { version: 1, fields: ["id", "name", "layer", "country", "lon", "lat", "detail"], rows: [] },
    cities: null,
    diff: null,
    capacity: null,
    energy,
  };
  const mixed = file({ hydro: days.map(() => 70), gas: days.map(() => 30) });

  it("is there when the build has the days of the page's own year, and only then", () => {
    expect(shownYears(energy)).toEqual(["2025"]);
    expect(page({ ...base, energyDays: [mixed] })?.figures).toContain("u 365 od 365 dana");
    expect(page({ ...base, energyDays: [{ ...mixed, year: 2024 }] })?.figures).toBeUndefined();
    expect(page(base)?.figures).toBeUndefined();
  });

  it("is left out where the renewables are missing from the data (Kosovo)", () => {
    const hr = energy.countries.HR;
    if (!hr) throw new Error("no HR");
    const generation = { ...hr.years.generation, hydro: [6_000_000, null, null] };
    const dropped: Periods = {
      ...energy,
      countries: { HR: { ...hr, years: { ...hr.years, generation } } },
    };
    expect(page({ ...base, energy: dropped, energyDays: [mixed] })).toBeDefined();
    expect(page({ ...base, energy: dropped, energyDays: [mixed] })?.figures).toBeUndefined();
  });
});
