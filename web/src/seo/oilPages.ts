/**
 * "Zalihe nafte" (plan in tasks/todo.md, 2026-12-27): how many days of net imports the emergency oil stocks of
 * Croatia and the countries around it equal, month by month, and how much oil is stored. Every figure is
 * Eurostat's and stands beside its month: the data come about three months late, so nothing here is today's
 * state. The page ranks no countries, judges none and gives no advice.
 */
import {
  newestIndex,
  OIL_STOCKS_KEY,
  type CountryOil,
  type OilSeries,
  type OilStocks,
} from "../data/oilStocks";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { CHART_COPY, keyFigures, monthLine } from "./charts";
import { gasLinks } from "./gasPages";
import { KOSOVO_NOTE } from "./kosovo";
import { SOURCE_TERMS } from "./license";
import { counted, e, linkedTable, list, table, type Forms } from "./markup";
import { oilSitesSection } from "./oilSiteTables";
import { inMonth, monthName } from "./reportCopy";
import {
  croatiaCrumb,
  downloadUrl,
  home,
  other,
  PATHS,
  publisher,
  type SiteData,
  type StaticPage,
} from "./site";
import { tradeLinks } from "./tradePages";

const HOME = "HR";
/** The axis of every chart: a line every 30 days, so the 90 the Directive asks for is one of them. */
const STEP = 30;
/** The months of Croatia's table. */
const MONTHS_SHOWN = 12;

const DIRECTIVE = "https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02009L0119-20200101";
const RELEASE = "https://narodne-novine.nn.hr/clanci/sluzbeni/2026_04_35_418.html";
const IEA =
  "https://www.iea.org/news/iea-member-countries-to-carry-out-largest-ever-oil-stock-release-amid-market-disruptions-from-middle-east-conflict";
const AGENCY = "https://azu.hr/hr-hr/obvezne-zalihe/";
/** The stretch the section about 2026 speaks of. */
const FALL = { from: "2026-01", to: "2026-07" };

interface OilCopy {
  title: string;
  heading: string;
  link: string;
  days: Forms;
  /** thousands of tonnes, as an object: "681 tisuću tona" */
  kilotonnes: Forms;
  description: (when: string, days: string) => string;
  lead: (when: string, days: string, minimum: string) => string;
  yearBefore: (days: string) => string;
  stored: (amount: string) => string;
  late: string;
  figures: {
    days: string;
    minimum: string;
    minimumNote: string;
    stored: string;
    against: (month: string) => string;
  };
  croatia: {
    heading: string;
    line: (minimum: string) => string;
    range: (high: string, highMonth: string, low: string, lowMonth: string) => string;
    tonnes: (now: string, before: string, daily: string, dailyBefore: string) => string;
    columns: string[];
    note: string;
  };
  meaning: { heading: string; items: string[] };
  fall: { heading: string; text: string[]; rest: (tonnes: string) => string; release: string; iea: string };
  countries: {
    heading: string;
    intro: string;
    begins: (month: string) => string;
    columns: string[];
    note: string;
    serbia: string;
    none: (names: string) => string;
  };
  tonnes: { heading: string; intro: string; columns: string[]; note: string };
  more: string;
  source: {
    heading: string;
    updated: (dataset: string, date: string) => string;
    items: string[];
    directive: string;
    agency: string;
    file: string;
  };
}

const COPY: Record<Lang, OilCopy> = {
  hr: {
    title: "Zalihe nafte u Hrvatskoj i susjedstvu: dani i tone",
    heading: "Zalihe nafte u Hrvatskoj i susjedstvu",
    link: "Zalihe nafte u Hrvatskoj i susjedstvu",
    days: ["dan", "dana", "dana"],
    kilotonnes: ["tisuću tona", "tisuće tona", "tisuća tona"],
    description: (when, days) =>
      `${when} obvezne zalihe nafte u Hrvatskoj iznosile su ${days} neto uvoza. Kretanje od 2013., tone i podaci za susjedne zemlje.`,
    lead: (when, days, minimum) =>
      `${when} obvezne zalihe nafte u Hrvatskoj iznosile su ${days} prosječnog neto uvoza, a Direktiva EU-a traži najmanje ${minimum}.`,
    yearBefore: (days) => `Godinu ranije iznosile su ${days}.`,
    stored: (amount) =>
      `Krajem tog mjeseca Hrvatska je na svojem području imala ukupno ${amount} nafte i naftnih derivata, bez obzira na to čiji su.`,
    late: "Podatke objavljuje Eurostat s oko tri mjeseca zaostatka, pa ovo nije današnje stanje.",
    figures: {
      days: "Obvezne zalihe",
      minimum: "Najmanje prema Direktivi",
      minimumNote: "prosječnog neto uvoza",
      stored: "Sve zalihe u Hrvatskoj",
      against: (month) => `prema ${month}`,
    },
    croatia: {
      heading: "Kako su se mijenjale obvezne zalihe Hrvatske?",
      line: (minimum) => `Dani prosječnog neto uvoza po mjesecima. Isprekidana crta je na ${minimum}.`,
      range: (high, highMonth, low, lowMonth) =>
        `U zadnjih dvanaest mjeseci s podacima najviše je bilo ${high} (${highMonth}), a najmanje ${low} (${lowMonth}).`,
      tonnes: (now, before, daily, dailyBefore) =>
        `Obvezne zalihe u zadnjem su mjesecu iznosile ${now}, a godinu ranije ${before}. Dnevni neto uvoz prema kojem se određuje obveza iznosio je ${daily}, a godinu ranije ${dailyBefore}.`,
      columns: [
        "Mjesec",
        "Dana",
        "Obvezne zalihe, tis. t",
        "Najmanje, tis. t",
        "Sve zalihe u zemlji, tis. t",
      ],
      note: "Broj dana prenosimo od Eurostata, ne računamo ga. Dijeljenjem tona s dnevnim uvozom dobije se drukčiji broj, jer se pri izračunu dana primjenjuju pravila Direktive, među njima odbitak od 10\u00a0%.",
    },
    meaning: {
      heading: "Što znači broj dana?",
      items: [
        "Broj dana uspoređuje obvezne zalihe s prosječnim dnevnim neto uvozom nafte i derivata, dakle uvozom umanjenim za izvoz.",
        "To nije broj dana do nestanka goriva. Uvoz, domaća proizvodnja i rad rafinerija ne prestaju, a uz obvezne zalihe postoje i one koje tvrtke drže za svoje poslovanje.",
        "Direktiva traži zalihe za 90 dana neto uvoza ili za 61 dan potrošnje, ovisno o tome što je više. Za sve zemlje na ovoj stranici koje imaju podatak o danima mjerodavno je 90 dana.",
        "Zalihe smiju privremeno pasti ispod najmanje količine kad se puste na tržište zbog poremećaja u opskrbi. Rok za obnovu tada određuje Europska komisija.",
        "U Hrvatskoj za obvezne zalihe odgovara Agencija za ugljikovodike.",
      ],
    },
    fall: {
      heading: "Zašto su se zalihe Hrvatske smanjile 2026.?",
      text: [
        "Međunarodna agencija za energiju objavila je 11. ožujka 2026. zajedničko puštanje zaliha zbog poremećaja u opskrbi s Bliskog istoka.",
        "Hrvatska nije njezina članica, ali se pridružila: Vlada je 1. travnja 2026. odlučila pustiti na tržište 35.000 tona dizela iz obveznih zaliha.",
      ],
      rest: (tonnes) =>
        `Od siječnja do srpnja 2026. obvezne zalihe smanjile su se za ${tonnes}, pa ta odluka objašnjava samo dio smanjenja. Službeno objašnjenje za ostatak nismo pronašli.`,
      release: "Odluka Vlade, Narodne novine 35/2026",
      iea: "Objava Međunarodne agencije za energiju, 11. ožujka 2026. (na engleskom)",
    },
    countries: {
      heading: "Obvezne zalihe u susjedstvu",
      intro: "Isto mjerilo za svaku zemlju: dani prosječnog neto uvoza, a isprekidana crta je na 90 dana.",
      begins: (month) => `podaci počinju: ${month}`,
      columns: ["Zemlja", "Mjesec", "Dana", "Obvezne zalihe, tis. t", "Najmanje, tis. t"],
      note: "Ovo nije poredak zemalja. Obvezne zalihe mogu se držati i u drugoj zemlji, a zemlje ih ne drže na isti način: negdje su državne, a negdje kod naftnih tvrtki.",
      serbia: "Srbija nije članica EU-a. Obvezne zalihe uvodi kao ugovorna stranka Energetske zajednice.",
      none: (names) =>
        `Bez podatka o danima: ${names}. Ako Eurostat za neku od njih navodi nulu, ovdje se ne prikazuje, jer znači da podatka nema, a ne da nema zaliha.`,
    },
    tonnes: {
      heading: "Koliko je nafte uskladišteno?",
      intro:
        "Sve zalihe na području zemlje krajem mjeseca, bez obzira na to čije su, u tisućama tona. Uključuju i obvezne zalihe koje se drže u toj zemlji.",
      columns: ["Zemlja", "Mjesec", "Ukupno", "Sirova nafta", "Naftni derivati"],
      note: "Sirova nafta i derivati ne daju točno ukupan iznos, jer on uključuje i poluproizvode za rafinerije.",
    },
    more: "Više",
    source: {
      heading: "Odakle su podaci?",
      updated: (dataset, date) => `Eurostat, ${dataset} (CC BY 4.0), zadnje ažuriranje: ${date}`,
      items: [
        "Eurostat naknadno ispravlja mjesece, pa se brojke mogu promijeniti. Podaci se preuzimaju jednom tjedno.",
        "Koliko je popunjen pojedini terminal ili skladište ne objavljuje se, pa toga ovdje nema.",
      ],
      directive: "Direktiva Vijeća 2009/119/EZ, pročišćeni tekst (na engleskom)",
      agency: "Agencija za ugljikovodike: obvezne zalihe",
      file: "Podaci ove stranice kao JSON",
    },
  },
  en: {
    title: "Oil stocks in Croatia and its neighbours: days and tonnes",
    heading: "Oil stocks in Croatia and its neighbourhood",
    link: "Oil stocks in Croatia and its neighbourhood",
    days: ["day", "days", "days"],
    kilotonnes: ["thousand tonnes", "thousand tonnes", "thousand tonnes"],
    description: (when, days) =>
      `${when} Croatia’s emergency oil stocks equalled ${days} of net imports. The trend since 2013, tonnes and figures for the countries nearby.`,
    lead: (when, days, minimum) =>
      `${when} Croatia’s emergency oil stocks equalled ${days} of average net imports; the EU Directive asks for at least ${minimum}.`,
    yearBefore: (days) => `A year earlier they equalled ${days}.`,
    stored: (amount) =>
      `At the end of that month ${amount} of oil and oil products were stored in Croatia in all, whoever owns them.`,
    late: "Eurostat publishes the data about three months late, so this is not today’s state.",
    figures: {
      days: "Emergency stocks",
      minimum: "The Directive’s minimum",
      minimumNote: "of average net imports",
      stored: "All stocks in Croatia",
      against: (month) => `against ${month}`,
    },
    croatia: {
      heading: "How have Croatia’s emergency stocks changed?",
      line: (minimum) => `Days of average net imports by month. The dashed line is at ${minimum}.`,
      range: (high, highMonth, low, lowMonth) =>
        `Over the last twelve months with data, the highest was ${high} (${highMonth}) and the lowest ${low} (${lowMonth}).`,
      tonnes: (now, before, daily, dailyBefore) =>
        `The emergency stocks were ${now} in the latest month and ${before} a year earlier. The daily net imports that set the obligation were ${daily}, and ${dailyBefore} a year earlier.`,
      columns: ["Month", "Days", "Emergency stocks, kt", "Minimum, kt", "All stocks in the country, kt"],
      note: "The number of days is Eurostat’s, not our calculation. Dividing the tonnes by the daily imports gives a different number, because the days are worked out by the Directive’s rules, a 10% deduction among them.",
    },
    meaning: {
      heading: "What does the number of days mean?",
      items: [
        "The number of days compares the emergency stocks with the average daily net imports of oil and oil products: imports less exports.",
        "It is not the number of days until fuel runs out. Imports, domestic production and refineries do not stop, and companies also hold stocks for their own business.",
        "The Directive asks for 90 days of net imports or 61 days of consumption, whichever is more. For every country on this page with a figure in days, the 90 days apply.",
        "Stocks may fall below the minimum for a time when they are released to the market because of a supply disruption. The European Commission then sets the time for rebuilding them.",
        "In Croatia the Croatian Hydrocarbon Agency is responsible for the emergency stocks.",
      ],
    },
    fall: {
      heading: "Why did Croatia’s stocks shrink in 2026?",
      text: [
        "On 11 March 2026 the International Energy Agency announced a joint release of stocks because of the supply disruption in the Middle East.",
        "Croatia is not a member of the agency but joined in: on 1 April 2026 the Government decided to release 35,000 tonnes of diesel from the emergency stocks.",
      ],
      rest: (tonnes) =>
        `From January to July 2026 the emergency stocks shrank by ${tonnes}, so that decision explains only part of it. We have found no official explanation for the rest.`,
      release: "The Government’s decision, Official Gazette 35/2026 (in Croatian)",
      iea: "Announcement of the International Energy Agency, 11 March 2026",
    },
    countries: {
      heading: "Emergency stocks in the countries nearby",
      intro:
        "The same scale for every country: days of average net imports, with the dashed line at 90 days.",
      begins: (month) => `data begin: ${month}`,
      columns: ["Country", "Month", "Days", "Emergency stocks, kt", "Minimum, kt"],
      note: "This is not a ranking of countries. Emergency stocks may be held in another country, and countries hold them differently: some through the state, others through oil companies.",
      serbia:
        "Serbia is not an EU member. It is introducing emergency stocks as a contracting party of the Energy Community.",
      none: (names) =>
        `No figure in days: ${names}. Where Eurostat gives a zero for one of them, it is not shown here: it means there is no figure, not that there are no stocks.`,
    },
    tonnes: {
      heading: "How much oil is stored?",
      intro:
        "All stocks on the country’s territory at the end of the month, whoever owns them, in thousand tonnes. They include the emergency stocks held in that country.",
      columns: ["Country", "Month", "Total", "Crude oil", "Oil products"],
      note: "Crude oil and products do not add up exactly to the total, which also includes feedstocks for refineries.",
    },
    more: "More",
    source: {
      heading: "Where is the data from?",
      updated: (dataset, date) => `Eurostat, ${dataset} (CC BY 4.0), last updated ${date}`,
      items: [
        "Eurostat revises past months, so the figures may change. The data are read once a week.",
        "How full a single terminal or depot is, nobody publishes, so it is not here.",
      ],
      directive: "Council Directive 2009/119/EC, consolidated text",
      agency: "Croatian Hydrocarbon Agency: emergency stocks (in Croatian)",
      file: "This page’s data as JSON",
    },
  },
};

const valueAt = (country: CountryOil, name: OilSeries, index: number): number | null =>
  country[name]?.[index] ?? null;

interface OilSite {
  doc: OilStocks;
  croatia: CountryOil;
  /** the newest month with Croatia's days, as its place in the months */
  index: number;
  days: number;
}

/** What the page needs; without Croatia's days there is no page and nothing links to it. */
function oilSite(site: SiteData): OilSite | null {
  const doc = site.oilStocks;
  const croatia = doc?.countries[HOME];
  const index = croatia ? newestIndex(croatia.days) : null;
  const days = croatia && index !== null ? valueAt(croatia, "days", index) : null;
  return doc && croatia && index !== null && days !== null ? { doc, croatia, index, days } : null;
}

const each = (doc: OilStocks): { code: CountryCode; country: CountryOil }[] =>
  SCOPE_COUNTRIES.flatMap((code) => {
    const country = doc.countries[code];
    return country ? [{ code, country }] : [];
  });

function oilPage(site: SiteData, { doc, croatia, index, days }: OilSite, lang: Lang): StaticPage {
  const i18n: I18n = createI18n(lang);
  const copy = COPY[lang];
  const month = (at: number): string => monthName(lang, doc.months[at] ?? "");
  const kt = (value: number | null): string => (value === null ? "–" : i18n.number(value));
  const inTonnes = (value: number, digits = 0): string => counted(lang, value, copy.kilotonnes, digits);
  const inDays = (value: number, digits = 0): string => counted(lang, value, copy.days, digits);
  const countryLink = (code: CountryCode): string =>
    `<a href="${e(PATHS[lang].country(code.toLowerCase()))}">${e(i18n.country(code))}</a>`;

  const when = inMonth(lang, doc.months[index] ?? "");
  const minimum = inDays(doc.minimumDays);
  const before = index >= 12 ? valueAt(croatia, "days", index - 12) : null;
  const stored = valueAt(croatia, "stocks", index);
  const description = copy.description(when, inDays(days));
  const lead = [
    copy.lead(when, inDays(days), minimum),
    ...(before === null ? [] : [copy.yearBefore(inDays(before))]),
    ...(stored === null ? [] : [copy.stored(inTonnes(stored))]),
  ].join(" ");

  // the change between the two numbers the reader sees, so it never contradicts them
  const change = before === null ? null : Math.round(days) - Math.round(before);
  const dayUnit = (value: number): string => counted(lang, value, copy.days).split(" ").at(-1) ?? "";
  // "U rujnu 2025." / "In September 2025," after a preposition of its own
  const against = doc.months[index - 12];
  const yearAgo =
    against === undefined
      ? ""
      : lang === "hr"
        ? inMonth(lang, against).replace(/^U /, "")
        : monthName(lang, against);

  const tops = each(doc).flatMap(({ country }) => (country.days ?? []).map((value) => value ?? 0));
  const scale = {
    top: Math.ceil(Math.max(doc.minimumDays, ...tops) / STEP) * STEP,
    step: STEP,
    reference: doc.minimumDays,
  };
  const chart = (country: CountryOil, every: number): string =>
    monthLine(doc.months[0] ?? "", country.days ?? [], scale, every);

  const recent = Array.from({ length: MONTHS_SHOWN }, (_, back) => index - back).flatMap((at) => {
    const value = at < 0 ? null : valueAt(croatia, "days", at);
    return value === null ? [] : [{ at, value }];
  });
  const byDays = [...recent].sort((a, b) => a.value - b.value);
  const [low, high] = [byDays[0], byDays.at(-1)];
  const range =
    low && high && recent.length === MONTHS_SHOWN
      ? copy.croatia.range(inDays(high.value, 1), month(high.at), inDays(low.value, 1), month(low.at))
      : null;
  const [held, heldBefore, daily, dailyBefore] = [
    valueAt(croatia, "emergency", index),
    valueAt(croatia, "emergency", index - 12),
    valueAt(croatia, "dailyNetImports", index),
    valueAt(croatia, "dailyNetImports", index - 12),
  ];
  const tonnes =
    held === null || heldBefore === null || daily === null || dailyBefore === null
      ? null
      : copy.croatia.tonnes(
          inTonnes(held),
          inTonnes(heldBefore),
          inTonnes(daily, 2),
          inTonnes(dailyBefore, 2),
        );
  const trend = [range, tonnes].filter((text) => text !== null).join(" ");

  const [fallFrom, fallTo] = [FALL.from, FALL.to].map((each) =>
    valueAt(croatia, "emergency", doc.months.indexOf(each)),
  );
  const fell = fallFrom != null && fallTo != null ? Math.round(fallFrom - fallTo) : 0;

  const withDays = each(doc).flatMap(({ code, country }) => {
    const at = newestIndex(country.days);
    const value = at === null ? null : valueAt(country, "days", at);
    return at === null || value === null ? [] : [{ code, country, at, value }];
  });
  const withStocks = each(doc).flatMap(({ code, country }) => {
    const at = newestIndex(country.stocks);
    return at === null ? [] : [{ code, country, at }];
  });
  const without = SCOPE_COUNTRIES.filter((code) => !withDays.some((one) => one.code === code));
  const panels = withDays
    .filter(({ code }) => code !== HOME)
    .map(({ code, country, at, value }) => {
      const first = (country.days ?? []).findIndex((one) => one !== null);
      const begins = first > 0 ? `; ${copy.countries.begins(month(first))}` : "";
      return `<figure><figcaption><b>${e(i18n.country(code))}</b>: ${e(inDays(value, 1))} <span>(${e(month(at) + begins)})</span></figcaption>${chart(country, 3)}</figure>`;
    })
    .join("");

  const path = PATHS[lang].oil;
  const faq: [string, string][] = [
    [copy.meaning.heading, copy.meaning.items.join(" ")],
    ...(trend === "" ? [] : [[copy.croatia.heading, trend] satisfies [string, string]]),
  ];
  const datasets = Object.values(doc.datasets);
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].oil,
    title: copy.title,
    description,
    heading: copy.heading,
    lead: `<p>${e(lead)}</p><p>${e(copy.late)}</p>`,
    figures: keyFigures(
      [
        {
          label: `${copy.figures.days}, ${month(index)}`,
          value: i18n.number(days),
          unit: dayUnit(days),
          ...(change === null
            ? {}
            : {
                change: {
                  value: change,
                  text: inDays(Math.abs(change)),
                  against: copy.figures.against(yearAgo),
                  rise: "neutral" as const,
                },
              }),
        },
        {
          label: copy.figures.minimum,
          value: i18n.number(doc.minimumDays),
          unit: dayUnit(doc.minimumDays),
          note: copy.figures.minimumNote,
        },
        ...(stored === null
          ? []
          : [
              {
                label: `${copy.figures.stored}, ${month(index)}`,
                value: i18n.number(stored / 1000, 2),
                unit: lang === "hr" ? "mil. t" : "Mt",
              },
            ]),
      ],
      CHART_COPY[lang].figures,
    ),
    sections: [
      {
        heading: copy.croatia.heading,
        html:
          `<p>${e(copy.croatia.line(minimum))}</p>${chart(croatia, 1)}` +
          (trend === "" ? "" : `<p>${e(trend)}</p>`) +
          table(
            copy.croatia.columns,
            recent.map(({ at, value }) => [
              month(at),
              i18n.number(value, 1),
              kt(valueAt(croatia, "emergency", at)),
              kt(valueAt(croatia, "minimum", at)),
              kt(valueAt(croatia, "stocks", at)),
            ]),
          ) +
          `<p>${e(copy.croatia.note)}</p>`,
      },
      { heading: copy.meaning.heading, html: list(copy.meaning.items.map((item) => e(item))) },
      ...(fell > 0
        ? [
            {
              heading: copy.fall.heading,
              html:
                `<p>${e([...copy.fall.text, copy.fall.rest(inTonnes(fell))].join(" "))}</p>` +
                list([
                  `<a href="${RELEASE}">${e(copy.fall.release)}</a>`,
                  `<a href="${IEA}">${e(copy.fall.iea)}</a>`,
                ]),
            },
          ]
        : []),
      {
        heading: copy.countries.heading,
        html:
          `<p>${e(copy.countries.intro)}</p><div class="multiples">${panels}</div>` +
          linkedTable(
            copy.countries.columns,
            withDays.map(({ code, country, at, value }) => [
              countryLink(code),
              month(at),
              i18n.number(value, 1),
              kt(valueAt(country, "emergency", at)),
              kt(valueAt(country, "minimum", at)),
            ]),
          ) +
          `<p>${e(copy.countries.note)}</p>` +
          (withDays.some(({ code }) => code === "RS") ? `<p>${e(copy.countries.serbia)}</p>` : "") +
          (without.length > 0
            ? `<p>${e(copy.countries.none(without.map((code) => i18n.country(code)).join(", ")))}</p>`
            : "") +
          (without.includes("XK") ? `<p>${e(i18n.country("XK"))}: ${e(KOSOVO_NOTE[lang])}</p>` : ""),
      },
      {
        heading: copy.tonnes.heading,
        html:
          `<p>${e(copy.tonnes.intro)}</p>` +
          linkedTable(
            copy.tonnes.columns,
            withStocks.map(({ code, country, at }) => [
              countryLink(code),
              month(at),
              kt(valueAt(country, "stocks", at)),
              kt(valueAt(country, "crude", at)),
              kt(valueAt(country, "products", at)),
            ]),
          ) +
          `<p>${e(copy.tonnes.note)}</p>`,
      },
      ...(site.oilSites ? [oilSitesSection(site.oilSites, lang)] : []),
      {
        heading: copy.more,
        html: list([...tradeLinks(site, lang, HOME), ...gasLinks(site, lang), countryLink(HOME)]),
      },
      {
        heading: copy.source.heading,
        html: list([
          ...datasets.map(
            (one) =>
              `<a href="${e(one.url)}">${e(copy.source.updated(one.dataset, one.updated ? i18n.date(one.updated) : "–"))}</a>`,
          ),
          ...copy.source.items.map((item) => e(item)),
          `<a href="${DIRECTIVE}">${e(copy.source.directive)}</a>`,
          `<a href="${AGENCY}">${e(copy.source.agency)}</a>`,
          `<a href="${e(downloadUrl(site, OIL_STOCKS_KEY))}">${e(copy.source.file)}</a>`,
        ]),
      },
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.heading,
        description,
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: `${doc.months[0] ?? ""}/${doc.months[index] ?? ""}`,
        dateModified: doc.retrievedAt,
        spatialCoverage: withStocks.map(({ code }) => ({ "@type": "Place", name: i18n.country(code) })),
        isBasedOn: datasets.map((one) => one.url),
        license: SOURCE_TERMS.ccBy,
        creditText: datasets.map((one) => `Eurostat, ${one.dataset}`).join("; "),
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: faq.map(([name, text]) => ({
          "@type": "Question",
          name,
          acceptedAnswer: { "@type": "Answer", text },
        })),
      },
    ],
    lastModified: doc.retrievedAt,
    breadcrumbs: [home(lang), croatiaCrumb(lang)],
  };
}

export function oilPages(site: SiteData): StaticPage[] {
  const data = oilSite(site);
  return data ? LANGS.map((lang) => oilPage(site, data, lang)) : [];
}

/** The link to the page for other pages' lists; none while the bucket has no such data. */
export function oilLinks(site: SiteData, lang: Lang): string[] {
  return oilSite(site) ? [`<a href="${e(PATHS[lang].oil)}">${e(COPY[lang].link)}</a>`] : [];
}
