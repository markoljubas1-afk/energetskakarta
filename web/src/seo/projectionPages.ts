/**
 * "Projekcije": one page per country (plan P-3) with where solar, wind and hydro would stand at the end of the
 * horizon in three scenarios, from the projections the pipeline computes twice a year (data/projections.ts).
 * Each technology opens with a sentence that stands on its own (the base scenario, its range and where the
 * series starts), and those sentences are the page's FAQ, word for word. The page says what the model is:
 * a scenario, not a forecast or a guarantee.
 */
import {
  projectionRows,
  seriesFor,
  valueIn,
  type ProjectionRows,
  type Projections,
  type ProjectionSeries,
} from "../data/projections";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import {
  CHART_COPY,
  keyFigures,
  rangeColumns,
  roundUp,
  splitUnit,
  tableBehind,
  type KeyFigure,
  type RangeColumn,
} from "./charts";
import { pastHr } from "./grammar";
import { SOURCE_TERMS } from "./license";
import { e, list, table } from "./markup";
import { home, mapLink, other, PATHS, publisher, type Section, type SiteData, type StaticPage } from "./site";

type Drawn = "solar" | "wind" | "hydro";
const DRAWN: readonly Drawn[] = ["solar", "wind", "hydro"];

interface ProjectionCopy {
  title: (country: string, year: number) => string;
  heading: (country: string, year: number) => string;
  /** `figures`: the base scenario per technology, "sunce 2,68 GW" */
  description: (country: string, year: number, figures: string) => string;
  link: (country: string) => string;
  section: Record<Drawn | "battery", string>;
  /** the technology as the answer names it: "sunčanih elektrana", "solar" */
  what: Record<Drawn, string>;
  question: (what: string, country: string, year: number) => string;
  answer: (v: {
    country: string;
    year: number;
    what: string;
    base: string;
    start: number;
    measured: string;
    low: string;
    high: string;
  }) => string;
  generation: (v: {
    year: number;
    base: string;
    low: string;
    high: string;
    factor: string;
    years: string;
  }) => string;
  hydroNote: string;
  assumptions: (v: {
    trendYears: number;
    trend: string;
    construction: string;
    planned: string;
    late: string | null;
    from: number;
    year: number;
  }) => string;
  battery: (v: { mw: string; start: number; projects: string | null; year: number }) => string;
  figure: (tech: string, year: number) => string;
  range: (low: string, high: string) => string;
  columns: {
    year: string;
    measured: string;
    conservative: string;
    base: string;
    ambitious: string;
    generation: string;
  };
  legend: { measured: string; range: string; base: string };
  more: { heading: string; country: string; interactive: string };
  method: {
    heading: string;
    items: (v: { build: string; date: string; licences: string }) => string[];
  };
  scenarioRule: (trendYears: number, planned: string, from: number) => string;
  techName: Record<Drawn, string>;
  variables: string[];
}

const HR_YEAR = (year: number): string => `${String(year)}.`;

/** "2022.–2024.", "2022–2024": the years a factor was measured in */
const yearSpan = (ctx: { lang: Lang }, years: readonly number[]): string => {
  const name = (year: number): string => (ctx.lang === "hr" ? HR_YEAR(year) : String(year));
  const [first, last] = [years[0], years.at(-1)];
  if (first === undefined || last === undefined) return "";
  return first === last ? name(first) : `${name(first)}–${name(last)}`;
};

export const PROJECTION_COPY: Record<Lang, ProjectionCopy> = {
  hr: {
    title: (country, year) => `${country}: projekcije sunca, vjetra i hidra do ${HR_YEAR(year)}`,
    heading: (country, year) => `${country}: projekcije do ${HR_YEAR(year)}`,
    description: (country, year, figures) =>
      `${country} krajem ${HR_YEAR(year)} prema osnovnom scenariju: ${figures}. Scenarij, ne prognoza. Tri scenarija snage i proizvodnje iz Eurostatovih podataka i planiranih projekata s godinom.`,
    link: (country) => `${country}: projekcije sunca, vjetra i hidra`,
    section: {
      solar: "Sunčane elektrane",
      wind: "Vjetroelektrane",
      hydro: "Hidroelektrane",
      battery: "Baterije",
    },
    what: { solar: "sunčanih elektrana", wind: "vjetroelektrana", hydro: "hidroelektrana" },
    question: (what, country, year) => `Koliko će ${what} imati ${country} ${HR_YEAR(year)}?`,
    answer: (v) =>
      `Prema osnovnom scenariju, ${v.country} bi krajem ${HR_YEAR(v.year)} ${pastHr(v.country, "imala")} ${v.base} ${v.what} (krajem ${HR_YEAR(v.start)}: ${v.measured}); ${v.low === v.high ? "sva tri scenarija daju isto" : `raspon scenarija je od ${v.low} do ${v.high}`}.`,
    generation: (v) =>
      `Proizvodnja bi u ${HR_YEAR(v.year)} bila ${v.base} u osnovnom scenariju (${v.low} – ${v.high}), uz faktor iskorištenja ${v.factor} (prosjek ${v.years}).`,
    hydroNote:
      "Hidro ovisi o kiši: proizvodnja je prosječna godina, a raspon scenarija ne pokriva sušnu ni kišnu godinu. Reverzibilne elektrane nisu uključene.",
    assumptions: (v) =>
      `Prosječni neto prirast u zadnje ${String(v.trendYears)} godine: ${v.trend} godišnje. Projekti s poznatom godinom do ${HR_YEAR(v.year)}: ${v.construction} u gradnji i ${v.planned} planirano${
        v.late ? `; od toga ${v.late} kasni i broji se od ${HR_YEAR(v.from)} nadalje` : ""
      }.`,
    battery: (v) =>
      `ENTSO-E za ovu zemlju prijavljuje ${v.mw} baterija (krajem ${HR_YEAR(v.start)}). Trenda nema jer podatak postoji samo za jednu godinu, pa scenariji rastu samo za projekte s javnim izvorom, snagom i godinom${
        v.projects ? ` (${v.projects} do ${HR_YEAR(v.year)})` : "; takvih zasad nema"
      }. Za baterije se proizvodnja ne računa.`,
    figure: (tech, year) => `${tech} ${HR_YEAR(year)}, osnovni scenarij`,
    range: (low, high) => `raspon ${low} – ${high}`,
    columns: {
      year: "Godina",
      measured: "Izmjereno",
      conservative: "Konzervativni",
      base: "Osnovni",
      ambitious: "Ambiciozni",
      generation: "Proizvodnja, osnovni",
    },
    legend: { measured: "Izmjereno", range: "Raspon: konzervativni – ambiciozni", base: "Osnovni scenarij" },
    more: {
      heading: "Više",
      country: "Stranica zemlje",
      interactive: "Interaktivni graf s izborom scenarija",
    },
    method: {
      heading: "Kako je izračunato",
      items: (v) => [
        "Ovo je scenarijski model, a ne prognoza ni jamstvo: pokazuje kamo bi se stiglo istim tempom gradnje i s projektima kojima je poznata godina. Projekti bez godine nisu raspoređeni.",
        "Snaga i proizvodnja su Eurostatove (nrg_inf_epcrw, nrg_bal_peh), s krovnim elektranama, pa se razlikuju od ENTSO-E-ovih na stranicama proizvodnje. Brojke nakon zadnje izmjerene godine, navedene uz svaku tehnologiju, procjena su modela.",
        "Proizvodnja = snaga (prosjek početka i kraja godine) × izmjereni faktor iskorištenja (prosjek zadnje tri godine) × 8.760 sati.",
        `Planirani projekti: Global Energy Monitor, OpenStreetMap i EMODnet (izdanje karte ${v.build}); baterije: ENTSO-E i ručni popis s izvorima. Model izračunat ${v.date}; ponovno se računa 1. lipnja i 1. prosinca.`,
        `Licence izvora: ${v.licences}.`,
      ],
    },
    scenarioRule: (trendYears, planned, from) =>
      `Konzervativni scenarij dodaje pola prosječnog godišnjeg prirasta u zadnje ${String(trendYears)} godine, osnovni cijeli prirast, a ambiciozni još i projekte s poznatom godinom: one u gradnji u cijelosti, planirane sa ${planned}. Projekt koji je trebao biti gotov, a nije, broji se od ${HR_YEAR(from)} nadalje`,
    techName: { solar: "Sunce", wind: "Vjetar", hydro: "Hidro" },
    variables: ["Instalirana snaga (MW)", "Proizvodnja (GWh)", "Scenarij"],
  },
  en: {
    title: (country, year) => `${country}: solar, wind and hydro projections to ${String(year)}`,
    heading: (country, year) => `${country}: projections to ${String(year)}`,
    description: (country, year, figures) =>
      `${country} at the end of ${String(year)} in the base scenario: ${figures}. A scenario, not a forecast. Three scenarios of capacity and generation, from Eurostat's figures and planned projects with a known year.`,
    link: (country) => `${country}: solar, wind and hydro projections`,
    section: { solar: "Solar", wind: "Wind", hydro: "Hydro", battery: "Batteries" },
    what: { solar: "solar", wind: "wind", hydro: "hydro" },
    question: (what, country, year) => `How much ${what} capacity will ${country} have in ${String(year)}?`,
    answer: (v) =>
      `In the base scenario, ${v.country} would have ${v.base} of ${v.what} capacity at the end of ${String(v.year)} (${v.measured} at the end of ${String(v.start)}); ${v.low === v.high ? "all three scenarios give the same figure" : `the scenarios range from ${v.low} to ${v.high}`}.`,
    generation: (v) =>
      `Generation in ${String(v.year)} would be ${v.base} in the base scenario (${v.low} – ${v.high}), at the capacity factor of ${v.factor} (mean of ${v.years}).`,
    hydroNote:
      "Hydro depends on rain: generation is an average year, and the range of the scenarios covers neither a dry nor a wet year. Pumped storage is not included.",
    assumptions: (v) =>
      `Average net addition over the last ${String(v.trendYears)} years: ${v.trend} a year. Projects with a known year up to ${String(v.year)}: ${v.construction} under construction and ${v.planned} planned${
        v.late ? `; of these, ${v.late} are late and count from ${String(v.from)}` : ""
      }.`,
    battery: (v) =>
      `ENTSO-E reports ${v.mw} of batteries for this country (at the end of ${String(v.start)}). There is no trend, as the figure exists for one year only, so the scenarios grow only by projects with a public source, a capacity and a year${
        v.projects ? ` (${v.projects} by ${String(v.year)})` : "; there are none yet"
      }. No generation is calculated for batteries.`,
    figure: (tech, year) => `${tech} ${String(year)}, base scenario`,
    range: (low, high) => `range ${low} – ${high}`,
    columns: {
      year: "Year",
      measured: "Measured",
      conservative: "Conservative",
      base: "Base",
      ambitious: "Ambitious",
      generation: "Generation, base",
    },
    legend: { measured: "Measured", range: "Range: conservative – ambitious", base: "Base scenario" },
    more: { heading: "More", country: "Country page", interactive: "Interactive chart with the scenarios" },
    method: {
      heading: "How it is calculated",
      items: (v) => [
        "This is a scenario model, not a forecast or a guarantee: it shows where the same pace of building, and the projects with a known year, would lead. Projects without a year are not placed.",
        "Capacity and generation are Eurostat's (nrg_inf_epcrw, nrg_bal_peh), rooftop plants included, so they differ from ENTSO-E's on the generation pages. The figures after the last measured year, given with each technology, are the model's estimate.",
        "Generation = capacity (the mean of the year's start and end) × the measured capacity factor (mean of the last three years) × 8,760 hours.",
        `Planned projects: Global Energy Monitor, OpenStreetMap and EMODnet (map release ${v.build}); batteries: ENTSO-E and a hand-kept list with sources. Model computed ${v.date}; it is computed again on 1 June and 1 December.`,
        `Source licences: ${v.licences}.`,
      ],
    },
    scenarioRule: (trendYears, planned, from) =>
      `The conservative scenario adds half the average yearly addition of the last ${String(trendYears)} years, the base scenario all of it, and the ambitious one also the projects with a known year: those under construction in full, planned ones at ${planned}. A project not finished when it was due counts from ${String(from)}`,
    techName: { solar: "Solar", wind: "Wind", hydro: "Hydro" },
    variables: ["Installed capacity (MW)", "Generation (GWh)", "Scenario"],
  },
};

interface Context {
  doc: Projections;
  code: CountryCode;
  lang: Lang;
  i18n: I18n;
  copy: ProjectionCopy;
  country: string;
}

interface Built {
  section: Section;
  question: string;
  answer: string;
  figure: KeyFigure | null;
  /** the base scenario in the horizon's year, for the description: "sunce 2,68 GW" */
  told: string;
}

const mw = (ctx: Context, value: number): string => ctx.i18n.power(value);
const gwh = (ctx: Context, value: number): string => ctx.i18n.energy(value * 1000);

function chart(ctx: Context, rows: ProjectionRows): string {
  const columns: RangeColumn[] = rows.years.map((year, index) => {
    const measured = rows.measured[index] ?? null;
    const low = rows.conservative[index] ?? null;
    const base = rows.base[index] ?? null;
    const high = rows.ambitious[index] ?? null;
    return {
      label: String(year),
      measured: year <= rows.start ? measured : null,
      range: year > rows.start && low !== null && base !== null && high !== null ? { low, base, high } : null,
      minor: (rows.years.length - 1 - index) % 2 === 1,
    };
  });
  const top = Math.max(...columns.map((column) => Math.max(column.measured ?? 0, column.range?.high ?? 0)));
  const max = roundUp(top, "fine");
  return rangeColumns(columns, max, [mw(ctx, max), mw(ctx, max / 2), mw(ctx, 0)], ctx.copy.legend);
}

function yearsTable(ctx: Context, rows: ProjectionRows, generation: ProjectionRows | null): string {
  const { columns } = ctx.copy;
  const cell = (value: number | null, format: (v: number) => string): string =>
    value === null ? "–" : format(value);
  return table(
    [
      columns.year,
      `${columns.measured} (MW)`,
      `${columns.conservative} (MW)`,
      `${columns.base} (MW)`,
      `${columns.ambitious} (MW)`,
      ...(generation ? [`${columns.generation} (GWh)`] : []),
    ],
    rows.years.map((year, index) => {
      const projected = year > rows.start;
      const pick = (column: (number | null)[]): number | null => (projected ? (column[index] ?? null) : null);
      return [
        String(year),
        cell(year <= rows.start ? (rows.measured[index] ?? null) : null, (v) => mw(ctx, v)),
        cell(pick(rows.conservative), (v) => mw(ctx, v)),
        cell(pick(rows.base), (v) => mw(ctx, v)),
        cell(pick(rows.ambitious), (v) => mw(ctx, v)),
        ...(generation
          ? [
              cell(
                year <= generation.start
                  ? valueIn(generation, generation.measured, year)
                  : valueIn(generation, generation.base, year),
                (v) => gwh(ctx, v),
              ),
            ]
          : []),
      ];
    }),
  );
}

function assumptions(ctx: Context, series: ProjectionSeries): string {
  const { projects } = series;
  return ctx.copy.assumptions({
    trendYears: ctx.doc.assumptions.trendYears,
    trend: mw(ctx, series.trendMw),
    construction: mw(ctx, projects.constructionMw),
    planned: mw(ctx, projects.plannedMw),
    late: projects.lateMw > 0 ? mw(ctx, projects.lateMw) : null,
    from: ctx.doc.horizon[0],
    year: ctx.doc.horizon[1],
  });
}

function technologySection(ctx: Context, tech: Drawn): Built | null {
  const found = seriesFor(ctx.doc, ctx.code, tech)[0];
  const rows = projectionRows(ctx.doc, ctx.code, tech, "mw");
  if (!found || !rows) return null;
  const { series } = found;
  const year = ctx.doc.horizon[1];
  const at = (column: (number | null)[]): number | null => valueIn(rows, column, year);
  const [measured, low, base, high] = [
    valueIn(rows, rows.measured, rows.start),
    at(rows.conservative),
    at(rows.base),
    at(rows.ambitious),
  ];
  if (measured === null || low === null || base === null || high === null) return null;
  const what = ctx.copy.what[tech];
  const answer = ctx.copy.answer({
    country: ctx.country,
    year,
    what,
    base: mw(ctx, base),
    start: rows.start,
    measured: mw(ctx, measured),
    low: mw(ctx, low),
    high: mw(ctx, high),
  });
  const generation = projectionRows(ctx.doc, ctx.code, tech, "gwh");
  const parts = [`<p>${e(answer)}</p>`];
  if (generation && series.factor !== null) {
    const g = (column: (number | null)[]): string => {
      const value = valueIn(generation, column, year);
      return value === null ? "–" : gwh(ctx, value);
    };
    parts.push(
      `<p>${e(
        ctx.copy.generation({
          year,
          base: g(generation.base),
          low: g(generation.conservative),
          high: g(generation.ambitious),
          factor: ctx.i18n.percent(series.factor),
          years: yearSpan(ctx, series.factorYears),
        }),
      )}</p>`,
    );
  }
  if (tech === "hydro") parts.push(`<p>${e(ctx.copy.hydroNote)}</p>`);
  parts.push(chart(ctx, rows));
  parts.push(`<p>${e(assumptions(ctx, series))}</p>`);
  parts.push(tableBehind(CHART_COPY[ctx.lang].table, yearsTable(ctx, rows, generation)));
  const [value, unit] = splitUnit(mw(ctx, base));
  return {
    section: { heading: ctx.copy.section[tech], html: parts.join("") },
    question: ctx.copy.question(what, ctx.country, year),
    answer,
    told: `${ctx.copy.techName[tech].toLocaleLowerCase(ctx.lang)} ${mw(ctx, base)}`,
    figure: {
      label: ctx.copy.figure(ctx.copy.techName[tech], year),
      value,
      unit,
      // a range of one figure (no pace, no dated project) is not a range
      ...(mw(ctx, low) === mw(ctx, high) ? {} : { note: ctx.copy.range(mw(ctx, low), mw(ctx, high)) }),
    },
  };
}

function batterySection(ctx: Context): Section | null {
  const series = seriesFor(ctx.doc, ctx.code, "battery")[0]?.series;
  const start = series?.measured.at(-1);
  if (!series || !start) return null;
  const added = series.projects.constructionMw + series.projects.plannedMw;
  return {
    heading: ctx.copy.section.battery,
    html: `<p>${e(
      ctx.copy.battery({
        mw: mw(ctx, start.mw),
        start: start.year,
        projects: added > 0 ? mw(ctx, added) : null,
        year: ctx.doc.horizon[1],
      }),
    )}</p>`,
  };
}

/** The licences the document's sources carry, each named once. */
function licences(doc: Projections): string {
  const names = doc.sources
    .filter((source) => !source.name.startsWith("overrides/"))
    .map((source) => `${source.name.replace(/ \(.*\)$/, "")}: ${source.license}`);
  return [...new Set(names)].join("; ");
}

export function hasProjectionPage(site: SiteData, code: CountryCode): boolean {
  return Boolean(site.projections?.countries[code]?.length);
}

function projectionPage(site: SiteData, doc: Projections, code: CountryCode, lang: Lang): StaticPage | null {
  const i18n = createI18n(lang);
  const copy = PROJECTION_COPY[lang];
  const ctx: Context = { doc, code, lang, i18n, copy, country: i18n.country(code) };
  const built = DRAWN.map((tech) => technologySection(ctx, tech)).filter(
    (each): each is Built => each !== null,
  );
  if (built.length === 0) return null;
  const [from, to] = doc.horizon;
  const path = PATHS[lang].projections(code.toLowerCase());
  const battery = batterySection(ctx);
  const planned = i18n.percent(doc.assumptions.scenarios.ambitious[2]);
  const sections: Section[] = [
    ...built.map((each) => each.section),
    ...(battery ? [battery] : []),
    {
      heading: copy.more.heading,
      html: list([
        `<a href="${e(mapLink(lang, { p: "energy", ea: code }))}#projections">${e(copy.more.interactive)}</a>`,
        `<a href="${e(PATHS[lang].country(code.toLowerCase()))}">${e(copy.more.country)}: ${e(ctx.country)}</a>`,
        ...SCOPE_COUNTRIES.filter((each) => each !== code && hasProjectionPage(site, each)).map(
          (each) =>
            `<a href="${e(PATHS[lang].projections(each.toLowerCase()))}">${e(copy.link(i18n.country(each)))}</a>`,
        ),
      ]),
    },
    {
      heading: copy.method.heading,
      html: list(
        [
          copy.scenarioRule(doc.assumptions.trendYears, planned, from) + ".",
          ...copy.method.items({
            build: doc.buildId,
            date: i18n.date(doc.generatedAt),
            licences: licences(doc),
          }),
        ].map((item) => e(item)),
      ),
    },
  ];
  const description = copy.description(ctx.country, to, built.map((each) => each.told).join(", "));
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].projections(code.toLowerCase()),
    title: copy.title(ctx.country, to),
    description,
    heading: copy.heading(ctx.country, to),
    lead: `<p>${e(built.map((each) => each.answer).join(" "))}</p>`,
    figures: keyFigures(
      built.flatMap((each) => (each.figure ? [each.figure] : [])),
      CHART_COPY[lang].figures,
    ),
    sections,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title(ctx.country, to),
        description,
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: `${String(from)}/${String(to)}`,
        dateModified: doc.generatedAt,
        spatialCoverage: { "@type": "Place", name: ctx.country },
        variableMeasured: copy.variables.map((variable) => ({ "@type": "PropertyValue", name: variable })),
        isBasedOn: doc.sources.filter((source) => /^https?:/.test(source.url)).map((source) => source.url),
        license: [SOURCE_TERMS.ccBy, SOURCE_TERMS.entsoe],
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: built.map((each) => ({
          "@type": "Question",
          name: each.question,
          acceptedAnswer: { "@type": "Answer", text: each.answer },
        })),
      },
    ],
    lastModified: doc.generatedAt,
    breadcrumbs: [home(lang), { name: ctx.country, path: PATHS[lang].country(code.toLowerCase()) }],
  };
}

export function projectionPages(site: SiteData): StaticPage[] {
  const doc = site.projections;
  if (!doc) return [];
  return LANGS.flatMap((lang) =>
    SCOPE_COUNTRIES.flatMap((code) => {
      const page = hasProjectionPage(site, code) ? projectionPage(site, doc, code, lang) : null;
      return page ? [page] : [];
    }),
  );
}

/** A link to a country's projections page for other pages' lists; nothing when the page does not exist. */
export const projectionLinks = (site: SiteData, lang: Lang, code: CountryCode): string[] =>
  hasProjectionPage(site, code)
    ? [
        `<a href="${e(PATHS[lang].projections(code.toLowerCase()))}">${e(PROJECTION_COPY[lang].link(createI18n(lang).country(code)))}</a>`,
      ]
    : [];
