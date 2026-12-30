/**
 * The air pages (Faza Z, Z5 step 5): each city's winter air as text a search engine and an answer engine can
 * read. Until now those findings lived only inside the app, behind "?p=air".
 *
 * Every figure and every finding sentence is the app's own: the winters the story compares (air/story.ts), the
 * partial winters it sets apart (air/facts.ts), the glossary with its sources (air/glossary.ts). So a page and
 * the app cannot disagree. Only validated winters are here: today's hourly readings would be stale before the
 * next build, and the page sends the reader to the map for them. Nothing on a page moves with the daily data
 * run (the file's `generatedAt` is the page's date, not its text).
 *
 * A city without a whole winter has no page and is not in the overview; without air data there is no page.
 */
import { incompleteNote, isPartialWinter, WHOLE_WINTER_SHARE } from "../air/facts";
import { GLOSSARY } from "../air/glossary";
import {
  bandLabels,
  DAY_UNITS,
  stripePaths,
  WINTER_MONTH_STARTS,
  WINTER_WIDTH,
  winterHeadline,
} from "../air/winterDays";
import { storyLeads, wholeWinters, type Winter } from "../air/story";
import { winterGrid } from "../air/winterGrid";
import { airCityName } from "../data/airCityNames";
import { hasStats, type AirPatterns } from "../data/airPatterns";
import { isOneOf, SCOPE_COUNTRIES } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { CHART_COPY, roundUp, tableBehind, valueColumns } from "./charts";
import { KOSOVO_NOTE } from "./kosovo";
import { e, linkedTable, list, table } from "./markup";
import { ogImage } from "./ogImages";
import {
  home,
  mapLink,
  other,
  PATHS,
  publisher,
  type Crumb,
  type Section,
  type SiteData,
  type StaticPage,
} from "./site";

/** what the pages are made from: the patterns of every city the air data lists, in its order */
export interface AirSite {
  cities: readonly AirPatterns[];
}

interface AirCopy {
  hub: string;
  index: {
    title: string;
    description: string;
    lead: (cities: string) => string;
    heading: string;
    columns: [string, string, string, string, string];
    note: string;
    notRanked: string;
    grid: { heading: string; intro: string; note: (share: string) => string };
    overOf: (over: string, days: string) => string;
  };
  city: {
    heading: (name: string, season: string, median: string) => string;
    description: (name: string) => string;
    lead: (
      name: string,
      season: string,
      median: string,
      limit: string,
      over: string,
      days: string,
      through: string,
    ) => string;
    winters: { heading: string; columns: [string, string, string, string, string] };
    months: string;
    weather: string;
    episode: string;
    terms: string;
    sourceOf: string;
    onMap: { heading: string; intro: string; open: (name: string) => string; all: string };
    method: {
      heading: string;
      point: (point: string) => string;
      kind: Record<AirPatterns["basis"]["kind"], string>;
      winter: (months: string, share: string) => string;
      validated: (first: string, through: string) => string;
    };
    sources: string;
  };
  variables: string[];
}

const AIR_COPY: Record<Lang, AirCopy> = {
  hr: {
    hub: "Zimski zrak po gradovima",
    index: {
      title: "Zimski zrak po gradovima: PM2.5 zima po zima",
      description:
        "Lebdeće čestice PM2.5 zimi u gradovima Hrvatske i regije, iz validiranih mjerenja EEA: medijan zadnje cijele zime i broj dana iznad 25 µg/m³, grad po grad.",
      lead: (cities) =>
        `Gradovi na ovoj stranici: ${cities}. Za svaki je naveden medijan dnevnih vrijednosti PM2.5 u njegovoj zadnjoj cijeloj zimi i broj dana iznad 25 µg/m³, dnevne granične vrijednosti EU od 2030. Izvor su validirana mjerenja koja države prijavljuju Europskoj agenciji za okoliš (EEA).`,
      heading: "Gradovi",
      columns: ["Grad", "Zemlja", "Zadnja cijela zima", "Medijan PM2.5 (µg/m³)", "Dana iznad 25 µg/m³"],
      note: "Svaki grad predstavlja jedna mjerna točka, a jedna mjerna točka nije prosjek grada. Zadnja cijela zima nije svugdje ista, pa je navedena uz svaki grad.",
      notRanked:
        "Popis je po abecedi, nije ljestvica: s jednom mjernom točkom po gradu poredak gradova ne bi bio pouzdan.",
      overOf: (over, days) => `${over} od ${days}`,
      grid: {
        heading: "Svi gradovi, sve zime",
        intro: "Medijan dnevnog PM2.5 po zimi (µg/m³), za svaku zimu u kojoj grad ima mjerenja.",
        note: (share) =>
          `* Nepotpuna zima (mjereno manje od ${share} % njezinih dana): broj nije usporediv s cijelim zimama. Prazno polje: zima bez mjerenja. Prosjeka po državi nema: jedna mjerna točka nije prosjek grada.`,
      },
    },
    city: {
      heading: (name, season, median) => `${name}: zimi ${season} medijan PM2.5 bio je ${median} µg/m³`,
      description: (name) =>
        `${name}: lebdeće čestice PM2.5 zima po zima iz validiranih mjerenja EEA. Medijan, dani iznad 25 µg/m³, najgori mjeseci i tjedan te kakvo je tada bilo vrijeme.`,
      lead: (name, season, median, limit, over, days, through) =>
        `${name}, zima ${season}: medijan dnevnih vrijednosti PM2.5 bio je ${median} µg/m³. Iznad ${limit} µg/m³, dnevne granične vrijednosti EU od 2030., bilo je ${over} od ${days} dana s mjerenjem. Mjerenja su validirana do ${through} (izvor: EEA).`,
      winters: {
        heading: "Kako se zimski zrak mijenjao iz zime u zimu?",
        columns: [
          "Zima",
          "Medijan (µg/m³)",
          "90. percentil (µg/m³)",
          "Dana iznad 25 µg/m³",
          "Dana s mjerenjem",
        ],
      },
      months: "Koji su mjeseci u godini najgori?",
      weather: "Kakvo je vrijeme kad je zrak loš?",
      episode: "Koji je bio najgori zimski tjedan?",
      terms: "Što znače pojmovi i granice?",
      sourceOf: "Izvor",
      onMap: {
        heading: "Zrak sada i grafikoni",
        intro:
          "Ova stranica pokazuje validirane zime. Satne vrijednosti iz zadnjih dana i grafikoni su u karti:",
        open: (name) => `${name}: zimski zrak u karti, s grafikonima`,
        all: "Svi gradovi",
      },
      method: {
        heading: "Mjerenje i metoda",
        point: (point) => `Mjerna točka: ${point} (oznaka iz podataka EEA).`,
        kind: {
          day: "Vrijednosti su dnevna mjerenja PM2.5.",
          hourMean: "Vrijednosti su dnevni prosjeci satnih mjerenja PM2.5.",
        },
        winter: (months, share) =>
          `Zima su mjeseci ${months}. Cijela je zima ona s mjerenjem u najmanje ${share} % dana; ostale nisu u usporedbama.`,
        validated: (first, through) =>
          `Niz počinje ${first} i validiran je do ${through}; novija mjerenja još nisu provjerena i nisu na ovoj stranici.`,
      },
      sources: "Izvori",
    },
    variables: ["PM2.5, medijan dnevnih vrijednosti zimi", "dani iznad 25 µg/m³", "90. percentil"],
  },
  en: {
    hub: "Winter air by city",
    index: {
      title: "Winter air by city: PM2.5, winter by winter",
      description:
        "Winter fine particles (PM2.5) in the cities of Croatia and the region: the median of the last whole winter and the days above 25 µg/m³. City by city, from EEA's validated measurements.",
      lead: (cities) =>
        `The cities on this page: ${cities}. For each, the median of daily PM2.5 in its last whole winter and its days above 25 µg/m³, the EU's daily limit value from 2030. The source is the validated measurements the countries report to the European Environment Agency (EEA).`,
      heading: "Cities",
      columns: ["City", "Country", "Last whole winter", "Median PM2.5 (µg/m³)", "Days above 25 µg/m³"],
      note: "Each city stands for one sampling point, and one sampling point is not a city average. The last whole winter is not the same everywhere, so it is given with each city.",
      notRanked:
        "The list is alphabetical, not a ranking: with one sampling point per city, an order of cities would not be reliable.",
      overOf: (over, days) => `${over} of ${days}`,
      grid: {
        heading: "Every city, every winter",
        intro: "Median daily PM2.5 by winter (µg/m³), for every winter a city has measurements for.",
        note: (share) =>
          `* Partial winter (measured on fewer than ${share} % of its days): the figure is not comparable with whole winters. Empty cell: a winter without measurements. There is no average per country: one sampling point is not a city average.`,
      },
    },
    city: {
      heading: (name, season, median) => `${name}: in winter ${season} the median PM2.5 was ${median} µg/m³`,
      description: (name) =>
        `${name}: fine particles (PM2.5) winter by winter from EEA's validated measurements. The median, days above 25 µg/m³, the worst months and week, and the weather at the time.`,
      lead: (name, season, median, limit, over, days, through) =>
        `${name}, winter ${season}: the median of daily PM2.5 was ${median} µg/m³. ${over} of ${days} measured days were above ${limit} µg/m³, the EU's daily limit value from 2030. Source: EEA, validated measurements to ${through}.`,
      winters: {
        heading: "How has the winter air changed from winter to winter?",
        columns: [
          "Winter",
          "Median (µg/m³)",
          "90th percentile (µg/m³)",
          "Days above 25 µg/m³",
          "Days measured",
        ],
      },
      months: "Which months of the year are the worst?",
      weather: "What is the weather like when the air is bad?",
      episode: "Which was the worst winter week?",
      terms: "What do the terms and limits mean?",
      sourceOf: "Source",
      onMap: {
        heading: "The air now, and the charts",
        intro:
          "This page shows validated winters. The hourly readings of the last days and the charts are in the map:",
        open: (name) => `${name}: winter air in the map, with charts`,
        all: "All cities",
      },
      method: {
        heading: "Measurement and method",
        point: (point) => `Sampling point: ${point} (the name in EEA's data).`,
        kind: {
          day: "The values are daily measurements of PM2.5.",
          hourMean: "The values are daily means of hourly PM2.5 measurements.",
        },
        winter: (months, share) =>
          `Winter is the months ${months}. A whole winter is one measured on at least ${share} % of its days; the others are left out of comparisons.`,
        validated: (first, through) =>
          `The series starts on ${first} and is validated to ${through}. Newer measurements are not yet verified and are not on this page.`,
      },
      sources: "Sources",
    },
    variables: ["PM2.5, median of daily values in winter", "days above 25 µg/m³", "90th percentile"],
  },
};

interface City {
  /** the patterns with the city's name in the reader's language, so every sentence says the same name */
  patterns: AirPatterns;
  whole: Winter[];
  last: Winter;
}

/** the cities that get a page, in the reader's alphabet */
function cities(air: AirSite, lang: Lang): City[] {
  const collator = new Intl.Collator(lang);
  return air.cities
    .flatMap((raw) => {
      const patterns = { ...raw, city: { ...raw.city, name: airCityName(lang, raw.city) } };
      const whole = wholeWinters(patterns);
      const last = whole.at(-1);
      return last ? [{ patterns, whole, last }] : [];
    })
    .sort((a, b) => collator.compare(a.patterns.city.name, b.patterns.city.name));
}

const hasKosovo = (list: readonly City[]): boolean =>
  list.some((city) => city.patterns.city.country === "XK");

const countryName = (i18n: I18n, code: string): string =>
  isOneOf(SCOPE_COUNTRIES, code) ? i18n.country(code) : code;

const hubCrumb = (lang: Lang): Crumb => ({ name: AIR_COPY[lang].hub, path: PATHS[lang].air });

const paragraph = (text: string): string => `<p>${e(text)}</p>`;

/** a phone's chart has room for about this many labels under its columns */
const CHART_LABELS = 7;

/**
 * A winter's label under its column: "24/25", and in a long series only every second or third one, counted
 * from the newest, so that the labels fit a phone (measured: 14 winters ran 300 px past a 412 px screen). The
 * table under the chart names every winter in full.
 */
export function chartLabel(season: string, index: number, count: number): string {
  const step = Math.ceil(count / CHART_LABELS);
  return (count - 1 - index) % step === 0 ? season.slice(2) : "";
}

function wintersSection(city: City, lang: Lang, i18n: I18n, lead: string | null): Section {
  const copy = AIR_COPY[lang].city.winters;
  const { patterns } = city;
  const mark = (winter: { season: string; days: number }): string =>
    isPartialWinter(winter, patterns.basis) ? `${winter.season}*` : winter.season;
  const medians = patterns.winters.flatMap((winter) => (hasStats(winter) ? [winter.median] : []));
  const max = roundUp(Math.max(...medians, patterns.basis.dailyLimit));
  const count = patterns.winters.length;
  const chart = valueColumns(
    patterns.winters.map((winter, index) => ({
      label: chartLabel(mark(winter), index, count),
      value: hasStats(winter) ? winter.median : null,
      ...(winter.season === city.last.season ? { mark: "now" as const } : {}),
    })),
    max,
    [`${i18n.number(max)} µg/m³`, i18n.number(max / 2), "0"],
    // a winter without a median is a partial one: its "*" and the note under the chart say so, and a phone
    // has no room for more words under the last column
    "",
    "neutral",
  );
  const rows = patterns.winters.map((winter) => [
    mark(winter),
    hasStats(winter) ? i18n.number(winter.median, 1) : "–",
    hasStats(winter) ? i18n.number(winter.p90, 1) : "–",
    i18n.number(winter.daysOver),
    i18n.number(winter.days),
  ]);
  const incomplete = incompleteNote([patterns], i18n);
  return {
    heading: copy.heading,
    html:
      (lead ? paragraph(lead) : "") +
      chart +
      tableBehind(CHART_COPY[lang].table, table([...copy.columns], rows)) +
      (incomplete ? paragraph(incomplete) : ""),
  };
}

/** Every winter day as a stripe, as the app opens with it; none for a file from before the days were published. */
function daysSection(city: City, i18n: I18n): Section | null {
  const { patterns } = city;
  const winters = patterns.winterDays;
  const finding = winterHeadline(patterns, i18n);
  if (!winters?.length || finding === null) return null;
  // short: a 320 px phone has no room for the whole names side by side
  const month = new Intl.DateTimeFormat(i18n.locale, { month: "short", timeZone: "UTC" });
  const months = WINTER_MONTH_STARTS.map(
    ({ month: number }) => `<span>${e(month.format(Date.UTC(2001, number - 1, 1)))}</span>`,
  );
  const rows = winters.map((winter) => {
    const paths = stripePaths(winter.pm25, "pm25").map((d, band) =>
      d === "" ? "" : `<path class="d${String(band)}" d="${d}"/>`,
    );
    const counted = patterns.winters.find((each) => each.season === winter.season);
    const over = counted?.daysOver ?? 0;
    const mark = counted && isPartialWinter(counted, patterns.basis) ? "*" : "";
    return `<div><span>${e(winter.season)}${mark}</span><svg viewBox="0 0 ${String(WINTER_WIDTH)} 10" preserveAspectRatio="none" shape-rendering="crispEdges" focusable="false">${paths.join("")}</svg><b>${e(i18n.number(over))}</b></div>`;
  });
  const key = bandLabels("pm25", i18n).map(
    (label, band) => `<span><i class="d${String(band)}"></i>${e(label)}</span>`,
  );
  return {
    heading: i18n.t("airDaysTitle"),
    // the counts are in the table of the next section, so the picture is for the eye only
    html: `${paragraph(`${finding}.`)}<div class="days" aria-hidden="true"><div class="mon"><span></span>${months.join("")}<span></span></div>${rows.join("")}<div class="key">${key.join("")}<span>${e(DAY_UNITS.pm25)}</span></div></div>${paragraph(
      i18n.t("airDaysNotePage", {
        limit: i18n.number(patterns.basis.dailyLimit),
        through: i18n.date(`${patterns.basis.validatedThrough}T12:00:00Z`),
      }),
    )}`,
  };
}

function termsSection(lang: Lang, i18n: I18n): Section {
  const copy = AIR_COPY[lang].city;
  const entries = GLOSSARY.map((term) => {
    const sources = term.sources
      .map((source) => `<a href="${e(source.url)}" rel="noopener">${e(source.name)}</a>`)
      .join("; ");
    return `<dt>${e(i18n.t(term.name))}</dt><dd>${e(i18n.t(term.text))}${
      sources ? ` <small>${e(copy.sourceOf)}: ${sources}</small>` : ""
    }</dd>`;
  });
  return { heading: copy.terms, html: `<dl>${entries.join("")}</dl>` };
}

/** The city's last whole winter in a sentence: the lead of its page. */
function winterSentence({ patterns, last }: City, lang: Lang, i18n: I18n): string {
  return AIR_COPY[lang].city.lead(
    patterns.city.name,
    last.season,
    i18n.number(last.median, 1),
    i18n.number(patterns.basis.dailyLimit),
    i18n.number(last.daysOver),
    i18n.number(last.days),
    i18n.date(patterns.basis.validatedThrough),
  );
}

function cityPage(site: SiteData, city: City, lang: Lang): StaticPage {
  const copy = AIR_COPY[lang].city;
  const i18n = createI18n(lang);
  const { patterns, last } = city;
  const { id, name, country } = patterns.city;
  const leads = storyLeads([patterns], i18n);
  const said = winterSentence(city, lang, i18n);
  const faq: [string, string][] = [];
  const answered = (heading: string, answer: string | null): string => {
    if (answer === null) return "";
    faq.push([heading, answer]);
    return paragraph(answer);
  };

  const days = daysSection(city, i18n);
  const sections: Section[] = [...(days ? [days] : []), wintersSection(city, lang, i18n, leads.winters)];
  faq.push([copy.winters.heading, leads.winters ?? said]);
  if (leads.months) sections.push({ heading: copy.months, html: answered(copy.months, leads.months) });
  if (leads.regimes || leads.wind) {
    sections.push({
      heading: copy.weather,
      html:
        answered(copy.weather, leads.regimes ?? leads.wind) +
        (leads.regimes && leads.wind ? paragraph(leads.wind) : "") +
        paragraph(`${i18n.t("airNotCause")} ${i18n.t("airWintersWeather")}`),
    });
  }
  if (leads.episode) sections.push({ heading: copy.episode, html: answered(copy.episode, leads.episode) });
  sections.push(termsSection(lang, i18n));
  sections.push({
    heading: copy.onMap.heading,
    html:
      paragraph(copy.onMap.intro) +
      list(
        [
          `<a href="${e(mapLink(lang, { p: "air", grad: id }))}">${e(copy.onMap.open(name))}</a>`,
          `<a href="${e(PATHS[lang].air)}">${e(copy.onMap.all)}</a>`,
        ],
        "links",
      ),
  });
  const monthName = new Intl.DateTimeFormat(i18n.locale, { month: "long", timeZone: "UTC" });
  const months = patterns.basis.winterMonths
    .map((month) => monthName.format(Date.UTC(2001, month - 1, 1)))
    .join(", ");
  sections.push({
    heading: copy.method.heading,
    html:
      list(
        [
          copy.method.point(patterns.basis.samplingPoint),
          copy.method.kind[patterns.basis.kind],
          copy.method.winter(months, i18n.number(WHOLE_WINTER_SHARE * 100)),
          copy.method.validated(
            i18n.date(patterns.basis.firstDay),
            i18n.date(patterns.basis.validatedThrough),
          ),
          i18n.t("airOnePoint"),
        ].map(e),
      ) + (country === "XK" ? paragraph(KOSOVO_NOTE[lang]) : ""),
  });
  sections.push({
    heading: copy.sources,
    html: list(
      patterns.sources.map(
        (source) =>
          `<a href="${e(source.url)}" rel="noopener">${e(source.name)}</a>${
            source.license ? ` (${e(source.license)})` : ""
          }`,
      ),
    ),
  });

  const heading = copy.heading(name, last.season, i18n.number(last.median, 1));
  const path = PATHS[lang].airCity(id);
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].airCity(id),
    title: heading,
    description: copy.description(name),
    heading,
    lead: paragraph(`${said} ${i18n.t("airOnePoint")}`),
    sections,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: heading,
        description: copy.description(name),
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: `${patterns.basis.firstDay}/${patterns.basis.validatedThrough}`,
        dateModified: patterns.generatedAt,
        spatialCoverage: { "@type": "Place", name: `${name}, ${countryName(i18n, country)}` },
        variableMeasured: AIR_COPY[lang].variables.map((variable) => ({
          "@type": "PropertyValue",
          name: variable,
        })),
        // no `license`: the terms of EEA's air data set are not ours to state (tasks/todo.md, Z5 step 2)
        isBasedOn: patterns.sources.map((source) => source.url),
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
      // the opening sentence of each section, word for word: structured data never says more than the page
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: faq.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
    image: ogImage("air", lang),
    lastModified: patterns.generatedAt,
    breadcrumbs: [home(lang), hubCrumb(lang)],
  };
}

/** Every city against every winter (air/winterGrid.ts), as a plain table: the app's grid colours the same cells. */
function gridSection(shown: readonly City[], lang: Lang, i18n: I18n): Section {
  const copy = AIR_COPY[lang].index;
  const grid = winterGrid(
    shown.map((city) => city.patterns),
    i18n,
  );
  const rows = grid.groups.flatMap((group) =>
    group.rows.map((row): [string, ...string[]] => [
      `<a href="${e(PATHS[lang].airCity(row.id))}">${e(row.name)}</a>`,
      group.name,
      ...row.cells.map((cell) =>
        cell === null
          ? ""
          : `${cell.median === null ? "" : i18n.number(cell.median, 1)}${cell.partial ? "*" : ""}`,
      ),
    ]),
  );
  return {
    heading: copy.grid.heading,
    html:
      paragraph(copy.grid.intro) +
      linkedTable([copy.columns[0], copy.columns[1], ...grid.seasons], rows) +
      paragraph(copy.grid.note(i18n.number(WHOLE_WINTER_SHARE * 100))),
  };
}

function indexPage(site: SiteData, shown: readonly City[], lang: Lang): StaticPage {
  const copy = AIR_COPY[lang].index;
  const i18n = createI18n(lang);
  const names = new Intl.ListFormat(lang, { type: "conjunction" }).format(
    shown.map((city) => city.patterns.city.name),
  );
  const rows = shown.map((city): [string, ...string[]] => {
    const { id, name, country } = city.patterns.city;
    return [
      `<a href="${e(PATHS[lang].airCity(id))}">${e(name)}</a>`,
      countryName(i18n, country),
      city.last.season,
      i18n.number(city.last.median, 1),
      copy.overOf(i18n.number(city.last.daysOver), i18n.number(city.last.days)),
    ];
  });
  const path = PATHS[lang].air;
  const newest =
    shown
      .map((city) => city.patterns.generatedAt)
      .sort()
      .at(-1) ?? site.current.createdAt;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].air,
    title: copy.title,
    description: copy.description,
    heading: copy.title,
    lead: paragraph(copy.lead(names)),
    sections: [
      {
        heading: copy.heading,
        html:
          linkedTable([...copy.columns], rows) +
          paragraph(`${copy.note} ${copy.notRanked}`) +
          (hasKosovo(shown) ? paragraph(KOSOVO_NOTE[lang]) : ""),
      },
      gridSection(shown, lang, i18n),
      termsSection(lang, i18n),
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title,
        description: copy.description,
        inLanguage: lang,
        isAccessibleForFree: true,
        dateModified: newest,
        variableMeasured: AIR_COPY[lang].variables.map((variable) => ({
          "@type": "PropertyValue",
          name: variable,
        })),
        isBasedOn: [...new Set(shown.flatMap((city) => city.patterns.sources.map((source) => source.url)))],
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
    ],
    image: ogImage("air", lang),
    lastModified: newest,
    breadcrumbs: [home(lang)],
  };
}

export function hasAirPages(site: SiteData): boolean {
  return site.air?.cities.some((patterns) => wholeWinters(patterns).length > 0) ?? false;
}

export function airPages(site: SiteData): StaticPage[] {
  const air = site.air;
  if (!air) return [];
  return LANGS.flatMap((lang) => {
    const shown = cities(air, lang);
    if (shown.length === 0) return [];
    return [indexPage(site, shown, lang), ...shown.map((city) => cityPage(site, city, lang))];
  });
}

/** One city's last whole winter, as its page opens with it; null for a city without a page. */
export function airCityFinding(site: SiteData, lang: Lang, id: string): string | null {
  const city = site.air && cities(site.air, lang).find(({ patterns }) => patterns.city.id === id);
  return city ? winterSentence(city, lang, createI18n(lang)) : null;
}

/** A link to the air overview for other pages' lists; nothing when the pages do not exist. */
export const airLinks = (site: SiteData, lang: Lang): string[] =>
  hasAirPages(site) ? [`<a href="${e(PATHS[lang].air)}">${e(AIR_COPY[lang].hub)}</a>`] : [];

/** Whether this city has a page of its own: only one with at least one whole winter does. */
export const hasAirPage = (site: SiteData, id: string): boolean =>
  site.air?.cities.some((patterns) => patterns.city.id === id && wholeWinters(patterns).length > 0) ?? false;
