/**
 * "Za novinare i istraživače" (tasks/todo.md, plan of that name): figures ready to quote, where to find the rest,
 * and on what terms, one page per language.
 *
 * Every finding is a sentence the target page's own module composes, so the two can never disagree; next to it
 * stands what the figure does not say. A finding without its data is left out. Nothing here is dated by the build:
 * the page's hash (prerender.ts) must change only when a figure does. The page gives no permission in the name of
 * a source: it says whose the data is and links to the terms.
 */
import { createI18n } from "../i18n";
import { citations } from "../share/cite";
import { LANGS, type Lang } from "../state/url";
import { airCityFinding, hasAirPages } from "./airPages";
import { chargerPages } from "./chargerPages";
import { AUTHOR, COPY } from "./copy";
import { hasGenerationOverview, hasPrices } from "./energyPages";
import { hasGasPage } from "./gasPages";
import { DATA_LICENSE, SOURCE_TERMS } from "./license";
import { e, linkedTable, list } from "./markup";
import { motorwayFinding } from "./motorwayPages";
import { oilPages } from "./oilPages";
import { croatianPromises } from "./promisePages";
import { cardLinks, latestFinding } from "./report";
import { home, other, PATHS, SOURCE_REPOSITORY, type Section, type SiteData, type StaticPage } from "./site";
import { hasTradePage } from "./tradePages";
import { hasTransition, officialFinding } from "./transition";
import { unionPages } from "./unionPages";

/** The city whose winter is quoted: a fixed one, because /zrak/ explains why its cities must not be ranked. */
const AIR_CITY = "zagreb";

type FindingKey = "month" | "promises" | "official" | "air" | "motorways";
type TopicKey =
  | "generation"
  | "prices"
  | "official"
  | "gas"
  | "oil"
  | "trade"
  | "air"
  | "plants"
  | "union"
  | "promises"
  | "chargers";

interface PressCopy {
  title: string;
  description: string;
  lead: string[];
  findings: {
    heading: string;
    /** each finding's topic, what its figure does not say, and whose data it is */
    of: Record<FindingKey, { heading: string; not: string; source: string }>;
    not: string;
    source: string;
    more: string;
  };
  topics: {
    heading: string;
    columns: [string, string];
    of: Record<TopicKey, [name: string, often: string]>;
  };
  pictures: { heading: string; cards: string; cardTerms: string; terms: string; own: string[] };
  data: {
    heading: string;
    text: string;
    columns: [string, string];
    terms: string;
    database: string;
    promises: string;
    own: string;
    links: { database: string; csv: string; api: string };
  };
  cite: { heading: string; text: string; where: string };
  limits: { heading: string; items: string[] };
  contact: { heading: string; text: string; mail: string; or: string; issue: string };
}

const PRESS_COPY: Record<Lang, PressCopy> = {
  hr: {
    title: "Za novinare i istraživače",
    description:
      "Brojke o energiji u Hrvatskoj spremne za navođenje: svaka s razdobljem, izvorom i napomenom što ne znači, uz podatke, slike i način navođenja.",
    lead: [
      "Brojke o struji, projektima, zraku i punionicama, svaka s razdobljem, izvorom i napomenom što ne znači. Računaju se iz istih podataka kao i stranice na koje vode.",
    ],
    findings: {
      heading: "Brojke za navođenje",
      of: {
        month: {
          heading: "Obnovljiva struja u zadnjem potpunom mjesecu",
          not: "To je udio u proizvodnji, a ne u potrošnji. Krovne sunčane elektrane za vlastitu potrošnju većinom nisu uključene. ENTSO-E brojke naknadno ispravlja.",
          source: "ENTSO-E Transparency Platform",
        },
        promises: {
          heading: "Najavljeni rokovi novih elektrana",
          not: "Popis je izbor projekata, pa se iz njega ne može izračunati koliki ih dio kasni. „Rok prošao” znači da nismo našli potvrdu da elektrana radi, a ne da nije izgrađena.",
          source: "stranice investitora, tijela i medija, navedene uz svaki projekt",
        },
        official: {
          heading: "Službeni udio obnovljivih izvora",
          not: "Obuhvaća svu energiju: struju, grijanje i hlađenje te promet. Nije isto što i udio obnovljivih izvora u proizvodnji struje.",
          source: "Eurostat",
        },
        air: {
          heading: "Zimski zrak u Zagrebu",
          not: "Jedna mjerna točka nije prosjek grada i po njoj se gradovi ne mogu poredati. Granična vrijednost od 25 µg/m³ vrijedi od 2030., pa ti dani nisu prekršaj današnjeg propisa.",
          source: "Europska agencija za okoliš (EEA)",
        },
        motorways: {
          heading: "Punionice na autocestama",
          not: "Broje se samo punionice na odmorištima za koje znamo da su brze. Podatak ne govori je li punionica slobodna ni radi li.",
          source: "OpenStreetMap i ručni popis, s izvorom uz svaku punionicu",
        },
      },
      not: "Što ovo ne znači",
      source: "Izvor",
      more: "Cijeli prikaz",
    },
    topics: {
      heading: "Gdje je brojka za vašu temu?",
      columns: ["Tema", "Koliko se često osvježava"],
      of: {
        generation: ["Proizvodnja struje po zemljama i izvorima", "svaki dan"],
        prices: ["Cijene struje danas i sutra", "svaki dan"],
        official: ["Zelena tranzicija i službeni udio obnovljivih izvora", "službeni udio jednom godišnje"],
        gas: ["Plin: dobava, potrošnja i skladišta", "svaki dan"],
        oil: ["Zalihe nafte", "kad Eurostat objavi novi mjesec"],
        trade: ["Uvoz i izvoz struje, plina i nafte", "kad izvori objave nove podatke"],
        air: ["Zimski zrak po gradovima", "kad EEA objavi nova validirana mjerenja"],
        plants: ["Najveće elektrane", "jednom tjedno"],
        union: ["Planirani projekti s popisa EU-a", "kad se promijeni popis"],
        promises: ["Obećano i izgrađeno: rokovi novih elektrana", "ručni popis, pregled svaka tri mjeseca"],
        chargers: ["Punionice za električna vozila", "jednom tjedno"],
      },
    },
    pictures: {
      heading: "Slike",
      cards: "Gotove kartice s brojkama za Hrvatsku:",
      cardTerms:
        "Kartice se temelje na podacima platforme ENTSO-E. Uz objavu navedite izvor ispisan na slici i provjerite",
      terms: "uvjete te platforme",
      own: [
        "Slika karte: na karti otvorite „Podijeli”, zatim „Preuzmi sliku (PNG)”.",
        "Izvori ispisani na slici moraju ostati na njoj. Na karti mogu biti i podaci koji su slobodni samo za nekomercijalnu upotrebu, pa prije objave u komercijalnom mediju provjerite uvjete izvora ispisanih na slici.",
      ],
    },
    data: {
      heading: "Podaci i uvjeti korištenja",
      text: "GridAtlas ne može dati dopuštenje umjesto izvora. Za svaki skup vrijede uvjeti onoga tko ga objavljuje:",
      columns: ["Podaci", "Uvjeti"],
      terms: "uvjeti korištenja",
      database: "Baza elektrana, vodova i drugih objekata",
      promises: "Obećano i izgrađeno (tablica)",
      own: "ODbL 1.0, uz navođenje izvora",
      links: {
        database: "Preuzimanje baze i popis izvora",
        csv: "Rokovi novih elektrana (CSV)",
        api: "Otvoreni JSON: adrese i pravila",
      },
    },
    cite: {
      heading: "Kako navesti izvor",
      text: "Navedite GridAtlas i onoga čiji su podaci, a poveznicu stavite na stranicu s brojkom, ne na ovu. Na primjer:",
      where: "Rečenica s datumom podataka, za objavu i u obliku APA, stoji na dnu svake stranice s podacima.",
    },
    limits: {
      heading: "Što podaci ne pokazuju?",
      items: [
        "Karta nije službeni registar. Podaci dolaze iz otvorenih izvora i mogu kasniti za stanjem na terenu.",
        "Snaga elektrane je ona upisana u izvorima, a zbroj je donja granica.",
        "Elektrana je označena kao da radi tek kad to potvrdi izvor.",
        "ENTSO-E naknadno ispravlja objavljene brojke, pa se i naše mogu promijeniti. Uz brojku navedite dan kad ste je preuzeli.",
      ],
    },
    contact: {
      heading: "Pitanja i ispravci",
      text: "Nešto ne štima ili trebate objašnjenje brojke? Javite se",
      mail: "e-poštom",
      or: "ili",
      issue: "na GitHubu",
    },
  },
  en: {
    title: "For journalists and researchers",
    description:
      "Energy figures for Croatia, ready to quote: each with its period, source and what it does not mean, plus data, pictures and how to cite.",
    lead: [
      "Figures on electricity, projects, air and charging stations, each with its period, its source and a note on what it does not mean. They are worked out from the same data as the pages they lead to.",
    ],
    findings: {
      heading: "Figures to quote",
      of: {
        month: {
          heading: "Renewable electricity in the latest complete month",
          not: "This is a share of generation, not of consumption. Most rooftop solar for own use is not included. ENTSO-E corrects its figures afterwards.",
          source: "ENTSO-E Transparency Platform",
        },
        promises: {
          heading: "Announced dates of new power plants",
          not: "The list is a choice of projects, so it cannot tell what share of them is late. “Date passed” means we found no confirmation that the plant runs, not that it was not built.",
          source: "pages of investors, authorities and media, named with each project",
        },
        official: {
          heading: "The official renewable share",
          not: "It covers all energy: electricity, heating and cooling, and transport. It is not the renewable share of electricity generation.",
          source: "Eurostat",
        },
        air: {
          heading: "Winter air in Zagreb",
          not: "One sampling point is not a city average, and cities cannot be ranked by it. The limit value of 25 µg/m³ applies from 2030, so these days are not a breach of today's rules.",
          source: "European Environment Agency (EEA)",
        },
        motorways: {
          heading: "Charging on the motorways",
          not: "Only stations at rest areas that are known to be fast count. The figure does not say whether a station is free or working.",
          source: "OpenStreetMap and a list kept by hand, with a source for each station",
        },
      },
      not: "What this does not mean",
      source: "Source",
      more: "Full page",
    },
    topics: {
      heading: "Where is the figure for your topic?",
      columns: ["Topic", "How often it is refreshed"],
      of: {
        generation: ["Electricity generation by country and source", "every day"],
        prices: ["Electricity prices today and tomorrow", "every day"],
        official: ["Energy transition and the official renewable share", "the official share once a year"],
        gas: ["Gas: supply, consumption and storage", "every day"],
        oil: ["Oil stocks", "when Eurostat publishes a new month"],
        trade: ["Imports and exports of electricity, gas and oil", "when the sources publish new data"],
        air: ["Winter air by city", "when the EEA publishes new validated measurements"],
        plants: ["Largest power plants", "once a week"],
        union: ["Planned projects on the EU's list", "when the list changes"],
        promises: [
          "Promised and built: dates of new power plants",
          "kept by hand, reviewed every three months",
        ],
        chargers: ["Charging stations for electric vehicles", "once a week"],
      },
    },
    pictures: {
      heading: "Pictures",
      cards: "Ready-made cards with Croatia's figures:",
      cardTerms:
        "The cards are based on data from the ENTSO-E platform. When you publish one, name the source printed on it and check",
      terms: "that platform's terms",
      own: [
        "A picture of the map: open “Share” on the map, then “Download picture (PNG)”.",
        "The sources printed on the picture must stay on it. The map can also show data that is free for non-commercial use only, so before publishing in a commercial outlet check the terms of the sources printed on the picture.",
      ],
    },
    data: {
      heading: "Data and terms of use",
      text: "GridAtlas cannot give permission on behalf of a source. For each data set, the terms of its publisher apply:",
      columns: ["Data", "Terms"],
      terms: "terms of use",
      database: "Database of power plants, lines and other objects",
      promises: "Promised and built (table)",
      own: "ODbL 1.0, with attribution",
      links: {
        database: "Download the database, and the list of sources",
        csv: "Dates of new power plants (CSV)",
        api: "Open JSON: addresses and rules",
      },
    },
    cite: {
      heading: "How to name the source",
      text: "Name GridAtlas and whoever the data belongs to, and link to the page with the figure, not to this one. For example:",
      where:
        "A sentence with the date of the data, for publication and in APA style, is at the bottom of every page with data.",
    },
    limits: {
      heading: "What does the data not show?",
      items: [
        "The map is not an official register. The data comes from open sources and may lag behind the situation on the ground.",
        "A plant's capacity is the one recorded in the sources, and a total is a lower bound.",
        "A plant is marked as running only once a source confirms it.",
        "ENTSO-E corrects figures after publishing them, so ours can change too. Give the day you took the figure.",
      ],
    },
    contact: {
      heading: "Questions and corrections",
      text: "Is something wrong, or do you need a figure explained? Get in touch",
      mail: "by email",
      or: "or",
      issue: "on GitHub",
    },
  },
};

/** Whose data it is and where its publisher states the terms (checked 2026-12-29, tasks/todo.md). */
const TERMS: readonly [data: Record<Lang, string>, publisher: string, url: string][] = [
  [
    { hr: "Proizvodnja, potrošnja i cijene struje", en: "Electricity generation, consumption and prices" },
    "ENTSO-E",
    SOURCE_TERMS.entsoe,
  ],
  [{ hr: "Tokovi plina", en: "Gas flows" }, "ENTSOG", SOURCE_TERMS.entsog],
  [{ hr: "Skladišta plina", en: "Gas storage" }, "GIE AGSI", SOURCE_TERMS.gieAgsi],
  [
    {
      hr: "Službeni udio obnovljivih, uvoz i izvoz, zalihe nafte",
      en: "Official renewable share, trade, oil stocks",
    },
    "Eurostat",
    "https://ec.europa.eu/eurostat/help/copyright-notice",
  ],
  [{ hr: "Kvaliteta zraka", en: "Air quality" }, "EEA", "https://www.eea.europa.eu/en/legal-notice"],
];

interface Finding {
  key: FindingKey;
  /** the sentence as the target page's module composes it, as HTML paragraphs */
  html: string;
  href: string;
}

const paragraph = (text: string): string => `<p>${e(text)}</p>`;

/** The findings this release has data for, in the page's order. */
export function pressFindings(site: SiteData, lang: Lang): Finding[] {
  const paths = PATHS[lang];
  const month = latestFinding(site, lang);
  const promises = croatianPromises(site, lang);
  const official = site.renewables && hasTransition(site) ? officialFinding(site.renewables, lang) : null;
  const air = airCityFinding(site, lang, AIR_CITY);
  const motorways = motorwayFinding(site, lang);
  return [
    ...(month
      ? [{ key: "month" as const, html: paragraph(month.text), href: paths.report(month.month) }]
      : []),
    ...(promises ? [{ key: "promises" as const, html: paragraph(promises), href: paths.promises }] : []),
    ...(official ? [{ key: "official" as const, html: official, href: paths.transition }] : []),
    ...(air ? [{ key: "air" as const, html: paragraph(air), href: paths.airCity(AIR_CITY) }] : []),
    ...(motorways ? [{ key: "motorways" as const, html: paragraph(motorways), href: paths.motorways }] : []),
  ];
}

function findingsSection(site: SiteData, lang: Lang): Section[] {
  const copy = PRESS_COPY[lang].findings;
  const found = pressFindings(site, lang);
  if (found.length === 0) return [];
  return [
    {
      heading: copy.heading,
      html: found
        .map(({ key, html, href }) => {
          const { heading, not, source } = copy.of[key];
          return (
            `<h3>${e(heading)}</h3>${html}` +
            `<p><strong>${e(copy.not)}:</strong> ${e(not)}</p>` +
            `<p>${e(`${copy.source}: ${source}.`)} <a href="${e(href)}">${e(copy.more)}</a></p>`
          );
        })
        .join(""),
    },
  ];
}

/** Only topics whose page this release has. */
function topicsSection(site: SiteData, lang: Lang): Section {
  const copy = PRESS_COPY[lang].topics;
  const paths = PATHS[lang];
  const topics: [TopicKey, string, boolean][] = [
    ["generation", paths.generation, hasGenerationOverview(site)],
    ["prices", paths.prices, hasPrices(site)],
    ["official", paths.transition, hasTransition(site) && Boolean(site.renewables)],
    ["gas", paths.gas, hasGasPage(site)],
    ["oil", paths.oil, oilPages(site).length > 0],
    ["trade", paths.trade("hr"), hasTradePage(site, "HR")],
    ["air", paths.air, hasAirPages(site)],
    ["plants", paths.largest, true],
    ["union", paths.union, unionPages(site).length > 0],
    ["promises", paths.promises, croatianPromises(site, lang) !== null],
    ["chargers", paths.chargers, chargerPages(site).length > 0],
  ];
  const rows = topics.flatMap(([key, href, exists]): [string, ...string[]][] =>
    exists ? [[`<a href="${e(href)}">${e(copy.of[key][0])}</a>`, copy.of[key][1]]] : [],
  );
  return { heading: copy.heading, html: linkedTable([...copy.columns], rows) };
}

function picturesSection(site: SiteData, lang: Lang): Section {
  const copy = PRESS_COPY[lang].pictures;
  const cards = cardLinks(site, lang);
  return {
    heading: copy.heading,
    html:
      (cards.length > 0
        ? paragraph(copy.cards) +
          list(cards) +
          `<p>${e(copy.cardTerms)} <a href="${e(SOURCE_TERMS.entsoe)}">${e(copy.terms)}</a>.</p>`
        : "") + copy.own.map(paragraph).join(""),
  };
}

function dataSection(site: SiteData, lang: Lang): Section {
  const copy = PRESS_COPY[lang].data;
  const paths = PATHS[lang];
  const listed = croatianPromises(site, lang) !== null;
  const terms = (name: string, url: string): string => `<a href="${e(url)}">${e(name)}</a>`;
  const rows: [string, string][] = [
    ...TERMS.map(([data, publisher, url]): [string, string] => [
      e(data[lang]),
      terms(`${publisher}: ${copy.terms}`, url),
    ]),
    ...(listed ? [[e(copy.promises), terms(copy.own, DATA_LICENSE.url)] as [string, string]] : []),
  ];
  return {
    heading: copy.heading,
    html:
      paragraph(copy.text) +
      termsTable(copy.columns, rows) +
      `<h3>${e(copy.database)}</h3>` +
      paragraph(COPY[lang].about.downloadsNote) +
      list(
        [
          `<a href="${paths.about}">${e(copy.links.database)}</a>`,
          ...(listed ? [`<a href="${paths.promisesCsv}" download>${e(copy.links.csv)}</a>`] : []),
          `<a href="${paths.api}">${e(copy.links.api)}</a>`,
        ],
        "links",
      ),
  };
}

/** `linkedTable` has its links in the first column; here the terms, in the last one, are the links. */
const termsTable = (columns: readonly string[], rows: readonly [string, string][]): string =>
  `<table><thead><tr>${columns.map((column) => `<th scope="col">${e(column)}</th>`).join("")}</tr></thead><tbody>${rows
    .map(([data, link]) => `<tr><th scope="row">${data}</th><td>${link}</td></tr>`)
    .join("")}</tbody></table>`;

/** The example cites the latest report, as its own page would, without a date that moves with every build. */
function citeSection(site: SiteData, lang: Lang): Section {
  const copy = PRESS_COPY[lang].cite;
  const month = latestFinding(site, lang);
  const path = month ? PATHS[lang].report(month.month) : PATHS[lang].about;
  const cite = citations({
    lang,
    site: createI18n(lang).t("appName"),
    title: month ? month.title : COPY[lang].about.title,
    url: site.siteUrl ? site.siteUrl + path : path,
    sources: month ? [PRESS_COPY[lang].findings.of.month.source] : [],
    dataDate: null,
    accessed: null,
    ...(month ? {} : { kind: "text" as const }),
  });
  return {
    heading: copy.heading,
    html: paragraph(copy.text) + list([e(cite.text)]) + paragraph(copy.where),
  };
}

function pressPage(site: SiteData, lang: Lang): StaticPage {
  const copy = PRESS_COPY[lang];
  const { contact } = copy;
  return {
    path: PATHS[lang].press,
    lang,
    alternatePath: PATHS[other(lang)].press,
    title: copy.title,
    description: copy.description,
    heading: copy.title,
    lead: copy.lead.map(paragraph).join(""),
    sections: [
      ...findingsSection(site, lang),
      topicsSection(site, lang),
      picturesSection(site, lang),
      dataSection(site, lang),
      citeSection(site, lang),
      { heading: copy.limits.heading, html: list(copy.limits.items.map(e)) },
      {
        heading: contact.heading,
        html: `<p>${e(contact.text)} <a href="mailto:${e(AUTHOR.email)}">${e(contact.mail)}</a> ${e(contact.or)} <a href="${SOURCE_REPOSITORY}/issues">${e(contact.issue)}</a>.</p>`,
      },
    ],
    jsonLd: [],
    lastModified: site.energyUpdatedAt ?? site.current.createdAt,
    breadcrumbs: [home(lang)],
    // readers should cite the page with the figure; the section above says how
    citable: false,
  };
}

/** The page in both languages; it stands without any finding too. */
export const pressPages = (site: SiteData): StaticPage[] => LANGS.map((lang) => pressPage(site, lang));
