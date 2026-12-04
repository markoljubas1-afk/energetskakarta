/**
 * The LNG terminals on the pages (plan "LNG", step LNG-4): a section of the Krk terminal's page with what the
 * terminal itself reports, and a page of the region's terminals (Croatia and Italy).
 *
 * The figures are the operators' own reports as GIE's ALSI platform publishes them (`gas/lng.json`, the same
 * document the map's bar reads). GIE lets them be used on one condition: that GIE (ALSI) is named wherever they
 * are shown, so every part of a page that shows one names it. The utilization, the days until the tanks are
 * empty and the monthly sums are our calculation from those reports, and the pages say so.
 */
import { balance } from "../data/gasFlows";
import {
  lngMonths,
  lngReadings,
  lngTotal,
  monthBefore,
  type Lng,
  type LngMonth,
  type Terminal,
  type TerminalReading,
} from "../data/lngTerminals";
import { createI18n, type I18n } from "../i18n";
import { periodName } from "../share/sourcesText";
import { LANGS, type Lang } from "../state/url";
import { SOURCE_TERMS } from "./license";
import { e, list, table } from "./markup";
import { ogImage } from "./ogImages";
import {
  croatiaCrumb,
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

const HOME = "HR";
/** The Krk terminal, by its code on the platform. */
export const KRK = "31W-0000-G-000-Z";
/** Months shown in a table: a year and the month before it, so the same month last year is in the table too. */
const MONTHS_SHOWN = 13;

interface LngCopy {
  hub: string;
  krk: {
    heading: string;
    said: (
      date: string,
      sent: string,
      share: string | null,
      stored: string | null,
      capacity: string | null,
    ) => string;
    lasts: (days: string) => string;
    yearAgo: (date: string, value: string) => string;
    months: string;
  };
  region: {
    title: string;
    description: string;
    heading: string;
    said: (date: string, count: string, sent: string, share: string | null) => string;
    krkShare: (sent: string, share: string) => string;
    terminals: { heading: string; columns: string[] };
    months: { heading: string; total: string };
    method: { heading: string; items: string[] };
    map: { heading: string; link: string; picture: string; krk: string; back: string };
  };
  monthColumns: string[];
  incomplete: string;
  calculation: string;
  source: string;
  estimated: string;
}

const COPY: Record<Lang, LngCopy> = {
  hr: {
    hub: "Plin u Hrvatskoj",
    krk: {
      heading: "Što terminal sam javlja: isporuka, spremnici i isti dan lani",
      said: (date, sent, share, stored, capacity) =>
        `Plinskog dana ${date} LNG terminal na Krku isporučio je u mrežu ${sent} GWh plina` +
        (share === null ? "" : `, ${share} % kapaciteta isporuke koji je operator deklarirao`) +
        (stored === null
          ? "."
          : `; u spremnicima je bilo ${stored} tisuća m³ LNG-a${capacity === null ? "" : ` od najviše ${capacity}`}.`),
      lasts: (days) =>
        `Uz takvu isporuku i bez novog tereta zaliha bi trajala oko ${days} dana (naš izračun, ne podatak operatora).`,
      yearAgo: (date, value) => `Istog dana lani (${date}) isporučeno je ${value} GWh.`,
      months: "Koliko je terminal na Krku isporučio po mjesecima?",
    },
    region: {
      title: "LNG terminali u Hrvatskoj i Italiji: koliko isporučuju",
      description:
        "Koliko plina LNG terminali na Krku i u Italiji isporučuju u mrežu po plinskom danu i mjesecu, koliki im je dio deklariranog kapaciteta i koliko LNG-a imaju u spremnicima, prema podacima operatora na platformi GIE ALSI.",
      heading: "LNG terminali u Hrvatskoj i Italiji",
      said: (date, count, sent, share) =>
        `Plinskog dana ${date} ${count} LNG terminala u Hrvatskoj i Italiji isporučilo je u mrežu ukupno ${sent} GWh plina` +
        (share === null ? "." : `, ${share} % kapaciteta isporuke koji su operatori deklarirali.`),
      krkShare: (sent, share) => `Terminal na Krku isporučio je ${sent} GWh, ${share} % od toga.`,
      terminals: {
        heading: "Koliko je koji terminal isporučio zadnjeg dana?",
        columns: [
          "Terminal",
          "Zemlja",
          "Plinski dan",
          "Isporuka (GWh/dan)",
          "Iskorištenost",
          "Spremnici",
          "Isti dan lani (GWh/dan)",
        ],
      },
      months: { heading: "Koliko su terminali isporučili po mjesecima?", total: "Ukupno (GWh)" },
      method: {
        heading: "Odakle su brojke i što znače?",
        items: [
          "Brojke su dnevna izvješća operatora terminala na platformi GIE ALSI (Gas Infrastructure Europe): isporuka u mrežu (GWh po plinskom danu), LNG u spremnicima na kraju dana (tisuće m³) i dva deklarirana kapaciteta, najveća zaliha i isporuka.",
          "Iskorištenost je isporuka podijeljena s deklariranim kapacitetom isporuke istog dana; mjesečna je zbroj isporuke podijeljen sa zbrojem deklariranog kapaciteta istih dana. To je naš izračun.",
          "Zbroj više terminala računa se samo za dan koji su svi prijavili, da ne miješa dva dana.",
          "Mjesec u kojem nedostaje dan označen je kao nepotpun i ne uspoređuje se s lanjskim.",
          "Operator ponekad prvo objavi procjenu i ispravi je idući dan; stranica se gradi iz zadnjeg objavljenog stanja.",
        ],
      },
      map: {
        heading: "Gdje su terminali i kako podijeliti brojke?",
        link: "LNG terminali na karti, uz sloj plina",
        picture: "Slika za dijeljenje: LNG terminali",
        krk: "LNG terminal na Krku: dnevni ulaz u hrvatski sustav",
        back: "Plin u Hrvatskoj: dnevna slika cijelog sustava",
      },
    },
    monthColumns: ["Mjesec", "Isporuka (GWh)", "Iskorištenost", "Isti mjesec lani (GWh)"],
    incomplete: "nepotpun",
    calculation: "naš izračun",
    source: "Izvor: GIE ALSI (Gas Infrastructure Europe), kojem podatke javljaju operatori terminala.",
    estimated: "Podatak za taj dan još je procjena platforme.",
  },
  en: {
    hub: "Gas in Croatia",
    krk: {
      heading: "What the terminal itself reports: send-out, tanks and the same day last year",
      said: (date, sent, share, stored, capacity) =>
        `On the gas day of ${date} the LNG terminal on Krk sent ${sent} GWh of gas into the grid` +
        (share === null ? "" : `, ${share}% of the send-out capacity its operator declared`) +
        (stored === null
          ? "."
          : `; its tanks held ${stored} thousand m³ of LNG${capacity === null ? "" : ` out of at most ${capacity}`}.`),
      lasts: (days) =>
        `At that send-out and without a new cargo the stock would last about ${days} days (our calculation, not the operator's figure).`,
      yearAgo: (date, value) => `On the same day last year (${date}) ${value} GWh was sent out.`,
      months: "How much did the Krk terminal send out per month?",
    },
    region: {
      title: "LNG terminals in Croatia and Italy: how much they send out",
      description:
        "How much gas the LNG terminals on Krk and in Italy send into the grid per gas day and month, what share of their declared capacity that is and how much LNG they hold in their tanks, as the operators report to GIE ALSI.",
      heading: "LNG terminals in Croatia and Italy",
      said: (date, count, sent, share) =>
        `On the gas day of ${date} the ${count} LNG terminals in Croatia and Italy sent ${sent} GWh of gas into the grid in all` +
        (share === null ? "." : `, ${share}% of the send-out capacity their operators declared.`),
      krkShare: (sent, share) => `The terminal on Krk sent out ${sent} GWh, ${share}% of that.`,
      terminals: {
        heading: "How much did each terminal send out on its last day?",
        columns: [
          "Terminal",
          "Country",
          "Gas day",
          "Send-out (GWh/d)",
          "Utilization",
          "Tanks",
          "Same day last year (GWh/d)",
        ],
      },
      months: { heading: "How much did the terminals send out per month?", total: "Total (GWh)" },
      method: {
        heading: "Where are the figures from and what do they mean?",
        items: [
          "The figures are the terminal operators' daily reports on GIE's ALSI platform (Gas Infrastructure Europe): the send-out into the grid (GWh per gas day), the LNG in the tanks at the end of the day (thousand m³) and two declared capacities, the maximum inventory and the send-out.",
          "Utilization is the send-out divided by the declared send-out capacity of the same day; for a month it is the sum of the send-out over the sum of the declared capacity of the same days. That is our calculation.",
          "Several terminals are added up only on a day every one of them reported, so a total never mixes two days.",
          "A month with a day missing is marked incomplete and not compared with last year.",
          "An operator sometimes publishes an estimate first and corrects it the next day; the page is built from the latest published state.",
        ],
      },
      map: {
        heading: "Where are the terminals, and how can the figures be shared?",
        link: "The LNG terminals on the map, with the gas layer",
        picture: "Picture to share: LNG terminals",
        krk: "The LNG terminal on Krk: its daily inflow into Croatia's system",
        back: "Gas in Croatia: the day's picture of the whole system",
      },
    },
    monthColumns: ["Month", "Send-out (GWh)", "Utilization", "Same month last year (GWh)"],
    incomplete: "incomplete",
    calculation: "our calculation",
    source: "Source: GIE ALSI (Gas Infrastructure Europe), to which the terminal operators report.",
    estimated: "The figure for that day is still the platform's estimate.",
  },
};

export const LNG_PATHS: Record<Lang, string> = {
  hr: "/plin/lng-terminali/",
  en: "/en/gas/lng-terminals/",
};

const monthName = (month: string, i18n: I18n): string => periodName({ unit: "month", period: month }, i18n);

/** A month's send-out, marked when the month is not whole. */
const monthCell = (month: LngMonth | undefined, lang: Lang, i18n: I18n): string =>
  month ? `${i18n.number(month.sendOutGwh, 0)}${month.complete ? "" : ` (${COPY[lang].incomplete})`}` : "–";

/** The monthly table of one terminal, newest month first. */
function monthsTable(lng: Lng, terminal: Terminal, lang: Lang, i18n: I18n): string {
  const months = lngMonths(lng, terminal);
  const byMonth = new Map(months.map((each) => [each.month, each]));
  return table(
    COPY[lang].monthColumns,
    months
      .slice(-MONTHS_SHOWN)
      .reverse()
      .map((each) => {
        const before = byMonth.get(monthBefore(each.month));
        return [
          monthName(each.month, i18n),
          monthCell(each, lang, i18n),
          each.utilization === null ? "–" : `${i18n.number(each.utilization, 0)} %`,
          each.complete && before?.complete ? i18n.number(before.sendOutGwh, 0) : "–",
        ];
      }),
  );
}

/** The sentence the Krk page answers with: the last day, the tanks, how long they last, a year before. */
function krkSaid(reading: TerminalReading, lang: Lang, i18n: I18n): string {
  const copy = COPY[lang].krk;
  const parts = [
    copy.said(
      i18n.date(reading.day),
      i18n.number(reading.sendOut, 1),
      reading.utilization === null ? null : i18n.number(reading.utilization, 0),
      reading.inventoryLng === null ? null : i18n.number(reading.inventoryLng, 1),
      reading.dtmiLng === null ? null : i18n.number(reading.dtmiLng, 0),
    ),
  ];
  if (reading.daysToEmpty !== null) parts.push(copy.lasts(i18n.number(reading.daysToEmpty, 0)));
  if (reading.yearAgo) {
    parts.push(copy.yearAgo(i18n.date(reading.yearAgo.day), i18n.number(reading.yearAgo.sendOut, 1)));
  }
  if (reading.estimated) parts.push(COPY[lang].estimated);
  return parts.join(" ");
}

export interface KrkPart {
  section: Section;
  /** a question and its answer for the page's FAQ */
  faq: [string, string];
  /** the platform's address, for the page's Dataset */
  sourceUrl: string;
}

/** The Krk page's section from ALSI; null without the terminal in the data. */
export function krkPart(lng: Lng, lang: Lang): KrkPart | null {
  const i18n = createI18n(lang);
  const reading = lngReadings(lng).find((each) => each.terminal.id === KRK);
  if (!reading) return null;
  const copy = COPY[lang];
  const said = krkSaid(reading, lang, i18n);
  return {
    section: {
      heading: copy.krk.heading,
      html:
        `<p>${e(said)}</p>` +
        `<h3>${e(copy.krk.months)}</h3>` +
        monthsTable(lng, reading.terminal, lang, i18n) +
        `<p>${e(copy.source)} <a href="${e(lng.sourceUrl)}">${e(lng.attribution)}</a>.</p>` +
        list([`<a href="${e(LNG_PATHS[lang])}">${e(copy.region.heading)}</a>`]),
    },
    faq: [copy.krk.heading, said],
    sourceUrl: lng.sourceUrl,
  };
}

const trail = (lang: Lang): Crumb[] => [
  home(lang),
  croatiaCrumb(lang),
  { name: COPY[lang].hub, path: PATHS[lang].gas },
];

/** Each country's monthly sums, newest month first: a month is whole only when every terminal's is. */
function countryMonths(lng: Lng, countries: readonly string[], lang: Lang, i18n: I18n): string {
  const sums = new Map<string, Map<string, { sent: number; complete: boolean }>>();
  for (const terminal of lng.terminals) {
    for (const month of lngMonths(lng, terminal)) {
      const row = sums.get(month.month) ?? new Map<string, { sent: number; complete: boolean }>();
      const cell = row.get(terminal.country) ?? { sent: 0, complete: true };
      cell.sent += month.sendOutGwh;
      cell.complete &&= month.complete;
      row.set(terminal.country, cell);
      sums.set(month.month, row);
    }
  }
  const months = [...sums.keys()].sort().slice(-MONTHS_SHOWN).reverse();
  return table(
    [
      COPY[lang].monthColumns[0] ?? "",
      ...countries.map((code) => i18n.country(code)),
      COPY[lang].region.months.total,
    ],
    months.map((month) => {
      const row = sums.get(month);
      const cells = countries.map((code) => row?.get(code));
      const whole = cells.every((cell) => cell?.complete === true);
      const sent = cells.reduce((sum, cell) => sum + (cell?.sent ?? 0), 0);
      return [
        monthName(month, i18n),
        ...cells.map((cell) =>
          cell ? `${i18n.number(cell.sent, 0)}${cell.complete ? "" : ` (${COPY[lang].incomplete})`}` : "–",
        ),
        `${i18n.number(sent, 0)}${whole ? "" : ` (${COPY[lang].incomplete})`}`,
      ];
    }),
  );
}

function regionPage(site: SiteData, lng: Lng, lang: Lang): StaticPage | null {
  const i18n = createI18n(lang);
  const total = lngTotal(lng, null);
  if (!total) return null;
  const copy = COPY[lang];
  const countries = [...new Set(total.terminals.map((terminal) => terminal.country))].sort((a, b) =>
    a === HOME ? -1 : b === HOME ? 1 : a.localeCompare(b),
  );
  const at = lng.days.indexOf(total.day);
  const krk = total.terminals.find((terminal) => terminal.id === KRK);
  const krkSent = krk ? krk.sendOutGwh[at] : null;
  const said = [
    copy.region.said(
      i18n.date(total.day),
      i18n.number(total.terminals.length),
      i18n.number(total.sendOut, 1),
      total.utilization === null ? null : i18n.number(total.utilization, 0),
    ),
    ...(krkSent != null && total.sendOut > 0
      ? [copy.region.krkShare(i18n.number(krkSent, 1), i18n.number((krkSent / total.sendOut) * 100, 0))]
      : []),
    ...(total.estimated ? [copy.estimated] : []),
  ].join(" ");
  const attribution = `<p>${e(copy.source)} <a href="${e(lng.sourceUrl)}">${e(lng.attribution)}</a>.</p>`;
  const readings = lngReadings(lng, HOME);
  // the day has a column of its own only when the terminals' last days differ; the sentence above names it
  const oneDay = readings.every((reading) => reading.day === total.day);
  const columns = copy.region.terminals.columns.filter((_, index) => !oneDay || index !== 2);
  const rows = readings.map((reading) => [
    reading.terminal.name,
    i18n.country(reading.terminal.country),
    ...(oneDay ? [] : [i18n.date(reading.day)]),
    i18n.number(reading.sendOut, 1),
    reading.utilization === null ? "–" : `${i18n.number(reading.utilization, 0)} %`,
    reading.fill === null ? "–" : `${i18n.number(reading.fill, 0)} %`,
    reading.yearAgo ? i18n.number(reading.yearAgo.sendOut, 1) : "–",
  ]);
  const path = LNG_PATHS[lang];
  return {
    path,
    lang,
    alternatePath: LNG_PATHS[other(lang)],
    title: copy.region.title,
    description: copy.region.description,
    heading: copy.region.heading,
    lead: `<p>${e(said)}</p>`,
    sections: [
      {
        heading: copy.region.terminals.heading,
        html: `<p>${e(said)}</p>` + table(columns, rows) + attribution,
      },
      {
        heading: copy.region.months.heading,
        html: countryMonths(lng, countries, lang, i18n) + attribution,
      },
      { heading: copy.region.method.heading, html: list(copy.region.method.items.map((item) => e(item))) },
      {
        heading: copy.region.map.heading,
        html: list([
          `<a href="${e(mapLink(lang, { l: "gas", v: "44.4,12.6,6" }))}">${e(copy.region.map.link)}</a>`,
          `<a href="${e(mapLink(lang, { pic: "lng" }))}">${e(copy.region.map.picture)}</a>`,
          `<a href="${e(KRK_PATHS[lang])}">${e(copy.region.map.krk)}</a>`,
          `<a href="${e(PATHS[lang].gas)}">${e(copy.region.map.back)}</a>`,
        ]),
      },
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.region.title,
        description: copy.region.description,
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: `${lng.days[0] ?? total.day}/${total.day}`,
        dateModified: lng.generatedAt,
        spatialCoverage: countries.map((code) => ({ "@type": "Place", name: i18n.country(code) })),
        isBasedOn: [lng.sourceUrl],
        license: SOURCE_TERMS.gieAlsi,
        creditText: lng.attribution,
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: [
          {
            "@type": "Question",
            name: copy.region.terminals.heading,
            acceptedAnswer: { "@type": "Answer", text: said },
          },
        ],
      },
    ],
    lastModified: lng.generatedAt,
    image: ogImage("gas", lang),
    breadcrumbs: trail(lang),
  };
}

/** The Krk page's address, repeated here so the two modules do not import each other (gasPlaces.ts). */
const KRK_PATHS: Record<Lang, string> = {
  hr: "/plin/lng-terminal-krk/",
  en: "/en/gas/krk-lng-terminal/",
};

/** The region's page, while there is an LNG document and a gas page to hang under. */
export function lngPages(site: SiteData): StaticPage[] {
  const { lng, gasFlows } = site;
  if (!lng || !gasFlows || !balance(gasFlows, HOME)) return [];
  return LANGS.flatMap((lang) => {
    const page = regionPage(site, lng, lang);
    return page ? [page] : [];
  });
}

/** A link to the region's page, for the gas page's list; none while the page does not exist. */
export function lngLinks(site: SiteData, lang: Lang): string[] {
  return lngPages(site)
    .filter((page) => page.lang === lang)
    .map((page) => `<a href="${e(page.path)}">${e(page.heading)}</a>`);
}
