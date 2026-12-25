/**
 * The comparisons as a page with an address of its own (tasks/todo.md, „Statična stranica „Usporedbe””): what
 * the app's "Usporedbe" page (reports/CompareView.tsx) shows when nothing is chosen, said in words and tables,
 * so a search engine and a reader without scripts get it too. One page per language.
 *
 * Nothing is counted here: the choices are the app's own defaults (compare.ts `resolveChoice`), the sentences
 * its findings (compareFindings.ts) and the figures its rows, so the page and the app cannot say two things.
 * Each comparison links into the app set to that same comparison. No monthly data for Croatia, no page.
 */
import { krskoHalfOfPeriod } from "../data/krsko";
import { createI18n, type I18n } from "../i18n";
import {
  areaRows,
  change,
  countriesSide,
  countryPeriods,
  monthAcrossYears,
  monthNames,
  monthSpan,
  resolveChoice,
  usable,
  yearAgainstYear,
  type CountryRow,
  type YearPair,
} from "../reports/compare";
import { countriesFinding, monthFinding, yearsFinding, type Tile } from "../reports/compareFindings";
import {
  duelFigure,
  duelHeadline,
  duelKrsko,
  duelSides,
  duelSourceName,
  resolveDuel,
  type DuelRow,
  type DuelValue,
} from "../reports/duel";
import { ENERGY_AREAS, LANGS, type Lang } from "../state/url";
import { ENERGY_COPY } from "./energyCopy";
import { hasGenerationOverview, hasGenerationPage, largestSource, type PeriodRow } from "./energyPages";
import { KOSOVO_NOTE } from "./kosovo";
import { SOURCE_TERMS } from "./license";
import { callout, escapeHtml as e, linkedTable, list, table } from "./markup";
import { ogImage } from "./ogImages";
import { reportLinks, reportMonths, rowIntensity } from "./report";
import { monthName } from "./reportCopy";
import {
  homeCrumb,
  mapLink,
  other,
  PATHS,
  publisher,
  type Section,
  type SiteData,
  type StaticPage,
} from "./site";

const ENTSOE_URL = "https://transparency.entsoe.eu/";
const HOME = "HR";

interface Copy {
  title: string;
  description: string;
  heading: string;
  lead: string;
  /** the door into the app, under the lead and under each comparison */
  open: { text: string; label: string; here: string };
  /** the heading when the duel has a finding is the finding itself; this is its caption */
  duel: { caption: string; scale: string };
  years: { heading: (later: string, earlier: string) => string; columns: [string, string] };
  month: { heading: (month: string) => string; year: string; report: (name: string) => string };
  countries: { heading: (year: string) => string; country: string; largest: string };
  /** what a tile compares: its name, the change, and the two figures */
  tiles: [string, string, string];
  incomplete: string;
  read: { heading: string; items: string[] };
  more: string;
  linkText: string;
  variables: string[];
}

export const COMPARE_COPY: Record<Lang, Copy> = {
  hr: {
    title: "Usporedbe proizvodnje struje: Hrvatska i regija",
    description:
      "Proizvodnja struje u Hrvatskoj godinu prema godini i isti mjesec kroz godine, te zemlje regije usporedno. Udio obnovljivih izvora i CO₂, prema podacima ENTSO-E-a.",
    heading: "Usporedbe proizvodnje struje",
    lead: "Zadnje potpune usporedbe proizvodnje struje, riječima i u tablicama: Hrvatska godinu prema godini, isti mjesec kroz godine i zemlje regije jedna uz drugu. Brojke su mjesečni i godišnji zbrojevi s ENTSO-E Transparency platforme; ništa nije procijenjeno.",
    open: {
      text: "Složite vlastitu usporedbu: druga zemlja, drugi mjesec ili druge godine, s grafovima koje možete podijeliti.",
      label: "Otvori usporedbe",
      here: "Otvori ovu usporedbu u aplikaciji",
    },
    duel: {
      caption: "Udio izvora u proizvodnji",
      scale:
        "Crtica znači da zemlja taj izvor ne prijavljuje. U aplikaciji možete birati obje zemlje i svaki mjesec.",
    },
    years: {
      heading: (later, earlier) => `Hrvatska: ${later}. prema ${earlier}.`,
      columns: ["Izvor", "Promjena"],
    },
    month: {
      heading: (month) => `Hrvatska: ${month} kroz godine`,
      year: "Godina",
      report: (name) => `Mjesečni izvještaj: ${name}`,
    },
    countries: {
      heading: (year) => `Zemlje usporedno: ${year}.`,
      country: "Zemlja",
      largest: "Najveći izvor",
    },
    tiles: ["Pokazatelj", "Promjena", "Prije → sada"],
    incomplete: "nepotpuno",
    read: {
      heading: "Kako čitati usporedbe",
      items: [
        "Uspoređuju se samo razdoblja koja je ENTSO-E objavio u cijelosti (pokrivenost od najmanje 98 %). Godina koja još traje uspoređuje se s istim mjesecima druge godine, nikad s cijelom.",
        "Udio obnovljivih izvora je udio u proizvodnji, ne u potrošnji, i mijenja se u postotnim bodovima (p. b.).",
        "CO₂ je izračun iz proizvodnje po izvoru i faktora IPCC AR5 za cijeli životni vijek elektrane, ne mjerenje.",
        "Zemlja bez potpunih podataka za razdoblje nije u tablici; nijedna brojka nije dopunjena ni procijenjena.",
      ],
    },
    more: "Više",
    linkText: "Usporedbe proizvodnje struje",
    variables: ["proizvodnja po izvoru", "udio obnovljivih izvora", "ugljični intenzitet (izračun)"],
  },
  en: {
    title: "Electricity generation compared: Croatia and the region",
    description:
      "Croatia's electricity generation year against year and the same month across the years, and the region's countries side by side. The renewable share and CO₂, from ENTSO-E data.",
    heading: "Electricity generation compared",
    lead: "The latest complete comparisons of electricity generation, in words and tables: Croatia year against year, the same month across the years, and the region's countries side by side. The figures are monthly and yearly totals from the ENTSO-E Transparency Platform; nothing is estimated.",
    open: {
      text: "Make your own comparison: another country, another month or other years, with charts you can share.",
      label: "Open the comparisons",
      here: "Open this comparison in the app",
    },
    duel: {
      caption: "Share of each source in generation",
      scale:
        "A dash means the country does not report that source. In the app you can choose both countries and any month.",
    },
    years: {
      heading: (later, earlier) => `Croatia: ${later} against ${earlier}`,
      columns: ["Source", "Change"],
    },
    month: {
      heading: (month) => `Croatia: ${month} across the years`,
      year: "Year",
      report: (name) => `Monthly report: ${name}`,
    },
    countries: {
      heading: (year) => `The countries side by side: ${year}`,
      country: "Country",
      largest: "Largest source",
    },
    tiles: ["Measure", "Change", "Before → now"],
    incomplete: "incomplete",
    read: {
      heading: "How to read the comparisons",
      items: [
        "Only periods ENTSO-E reported in full are compared (coverage of at least 98%). A year still under way is compared with the same months of the other year, never with all of it.",
        "The renewable share is a share of generation, not of consumption, and changes in percentage points (pp).",
        "CO₂ is a calculation from generation by source and the IPCC AR5 life-cycle factors, not a measurement.",
        "A country without complete figures for a period is not in the table; no figure is filled in or estimated.",
      ],
    },
    more: "More",
    linkText: "Electricity generation compared",
    variables: ["generation by source", "renewable share", "carbon intensity (calculated)"],
  },
};

/** What the page compares: the app's own defaults, worked out from the same rows. */
interface Shown {
  /** Croatia's months, oldest first */
  months: PeriodRow[];
  month: number | null;
  pair: YearPair | null;
  /** the latest year at least two countries reported in full */
  year: string | null;
  countries: CountryRow[];
}

function shown(site: SiteData): Shown | null {
  const periods = site.energy;
  if (!periods?.countries[HOME]) return null;
  const months = areaRows(periods, HOME, "month");
  if (!months?.some(usable)) return null;
  const choice = resolveChoice(
    { month: null, years: null, period: null },
    months,
    countryPeriods(periods, "year"),
  );
  const pair = choice.years ? yearAgainstYear(months, choice.years[0], choice.years[1]) : null;
  const year = choice.period;
  return {
    months,
    month: choice.month,
    pair,
    year,
    countries: year === null ? [] : countriesSide(periods, "year", year, null),
  };
}

/** Whether the page is built (links to it ask first). */
export const hasComparePage = (site: SiteData): boolean => shown(site) !== null;

const tilesTable = (tiles: readonly Tile[], copy: Copy): string =>
  table(
    [...copy.tiles],
    tiles.map((tile) => [tile.label, tile.headline, tile.detail]),
  );

/** The door from one comparison into the app set to it: a link, so the lead's call is not said four times. */
const openHere = (lang: Lang, params: Record<string, string>): string =>
  list([`<a href="${e(mapLink(lang, params))}">${e(COMPARE_COPY[lang].open.here)}</a>`]);

const signed = (value: number | null, i18n: I18n): string =>
  value === null ? "" : `${value > 0 ? "+" : value < 0 ? "−" : ""}${i18n.percent(Math.abs(value), true)}`;

/** The app's duel at its defaults: Croatia against Slovenia, the latest month both reported in full. */
function duelSection(site: SiteData, lang: Lang, i18n: I18n): Section | null {
  const periods = site.energy;
  if (!periods) return null;
  const areas = ENERGY_AREAS.filter((area) => area in periods.countries);
  const { duel, shown: choice } = resolveDuel(periods, HOME, areas, {
    vs: null,
    period: null,
    measure: "share",
  });
  const period = choice.period;
  const pair = duel && period !== null ? duel.at(period) : null;
  const heading = duel && period !== null ? duelHeadline(duel, period, i18n) : null;
  if (!duel || !pair || period === null || heading === null) return null;
  const copy = COMPARE_COPY[lang].duel;
  const [a, b] = duelSides(duel, period, i18n);
  // one month stands here, so its own largest bar is the scale; the app's slider needs one for all months
  const max = Math.max(...pair.rows.flatMap((row) => [row.a?.share ?? 0, row.b?.share ?? 0]));
  const bar = (row: DuelRow, value: DuelValue | null, mirrored: boolean): string => {
    const length = value === null ? 0 : Math.round((value.share / max) * 1000);
    return `<svg viewBox="0 0 1000 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="t-${row.tech ?? "other"}" x="${String(mirrored ? 1000 - length : 0)}" width="${String(length)}" height="10"/></svg>`;
  };
  const rows = pair.rows.map(
    (row) =>
      `<tr><td>${bar(row, row.a, true)}<span>${e(duelFigure(row.a, "share", i18n))}</span></td><th scope="row">${e(duelSourceName(row, i18n))}</th><td><span>${e(duelFigure(row.b, "share", i18n))}</span>${bar(row, row.b, false)}</td></tr>`,
  );
  const note = duelKrsko(periods, duel, period, i18n);
  return {
    heading,
    html:
      `<table class="duel"><caption>${e(copy.caption)}</caption><thead><tr><th scope="col">${e(a)}</th><td></td><th scope="col">${e(b)}</th></tr></thead><tbody>${rows.join("")}</tbody></table>` +
      `<p>${e(copy.scale)}</p>` +
      (note === null ? "" : `<p>${e(note)}</p>`) +
      openHere(lang, { p: "compare", cd: `${choice.vs ?? ""},${period}` }),
  };
}

function yearsSection(lang: Lang, i18n: I18n, pair: YearPair): Section {
  const copy = COMPARE_COPY[lang];
  const { t } = i18n;
  // the later year is the one the sentence is about, whichever way the pair was given
  const [earlier, later] = pair.a < pair.b ? (["a", "b"] as const) : (["b", "a"] as const);
  const span = monthSpan(pair.months, monthNames(i18n), t("compareAnd"));
  const spanText =
    span.kind === "all" ? "" : span.kind === "but" ? t("compareAllBut", { months: span.text }) : span.text;
  const finding = yearsFinding(pair, i18n.country(HOME), spanText, i18n);
  const rows = pair.rows.map((row) => [
    i18n.technology(row.tech),
    i18n.energy(row[earlier]),
    i18n.energy(row[later]),
    signed(change(row[earlier], row[later]), i18n),
  ]);
  rows.push([
    t("energyTotal"),
    i18n.energy(pair.total[earlier]),
    i18n.energy(pair.total[later]),
    signed(change(pair.total[earlier], pair.total[later]), i18n),
  ]);
  return {
    heading: copy.years.heading(pair[later], pair[earlier]),
    html:
      `<p>${e(finding.sentence)}</p>` +
      tilesTable(finding.tiles, copy) +
      `<p>${e(spanText ? t("compareYearsMonths", { months: spanText }) : t("compareYearsAll"))}</p>` +
      table([copy.years.columns[0], pair[earlier], pair[later], copy.years.columns[1]], rows) +
      openHere(lang, { p: "compare", cy: `${pair.a},${pair.b}` }),
  };
}

function monthSection(site: SiteData, lang: Lang, i18n: I18n, all: Shown, month: number): Section | null {
  const copy = COMPARE_COPY[lang];
  const { t } = i18n;
  const rows = monthAcrossYears(all.months, month);
  const finding = monthFinding(rows, i18n.country(HOME), i18n);
  if (!finding) return null;
  const newest = rows.filter(usable).at(-1)?.period ?? null;
  const body = [...rows].reverse().map((row) => {
    const co2 = rowIntensity(row);
    return [
      // a month reported in part is shown and marked, never compared
      row.period.slice(0, 4) + (row.complete ? "" : ` (${copy.incomplete})`),
      i18n.energy(row.total ?? 0),
      row.share === null ? "" : i18n.percent(row.share),
      co2 === null ? "" : i18n.number(Math.round(co2)),
    ];
  });
  const report =
    newest !== null && reportMonths(site).includes(newest)
      ? list([`<a href="${PATHS[lang].report(newest)}">${e(copy.month.report(monthName(lang, newest)))}</a>`])
      : "";
  return {
    heading: copy.month.heading(monthNames(i18n)[month - 1] ?? String(month)),
    html:
      `<p>${e(finding.sentence)}</p>` +
      tilesTable(finding.tiles, copy) +
      table([copy.month.year, t("energyTotal"), t("compareRenewable"), t("compareCo2")], body) +
      report +
      openHere(lang, { p: "compare", cm: String(month) }),
  };
}

function countriesSection(site: SiteData, lang: Lang, i18n: I18n, all: Shown, year: string): Section | null {
  const copy = COMPARE_COPY[lang];
  const { t } = i18n;
  const sentence = countriesFinding(all.countries, t("compareSaidYear", { year }), i18n);
  if (sentence === null) return null;
  const rows = all.countries.map((each): [string, ...string[]] => {
    const largest = largestSource(each.row);
    // Kosovo carries the EU's footnote wherever it is named in a table
    const name = e(i18n.country(each.code)) + (each.code === "XK" ? "*" : "");
    return [
      hasGenerationPage(site, each.code)
        ? `<a href="${PATHS[lang].generationCountry(each.code.toLowerCase())}">${name}</a>`
        : name,
      each.row.share === null ? "" : i18n.percent(each.row.share),
      each.intensity === null ? "" : i18n.number(Math.round(each.intensity)),
      largest === null ? "" : i18n.technology(largest),
      i18n.energy(each.row.total ?? 0),
    ];
  });
  const half = site.energy ? krskoHalfOfPeriod(site.energy, "year", year) : null;
  const notes = [
    ...(all.countries.some((each) => each.code === "XK") ? [`* ${KOSOVO_NOTE[lang]}`] : []),
    ...(all.countries.some((each) => each.code === "HR" || each.code === "SI")
      ? [
          t("krskoCountryHr") +
            (half === null ? "" : ` ${t("compareKrskoFigures", { list: `${year}: ${i18n.energy(half)}` })}`),
        ]
      : []),
  ];
  return {
    heading: copy.countries.heading(year),
    html:
      `<p>${e(sentence)}</p>` +
      linkedTable(
        [
          copy.countries.country,
          t("compareRenewable"),
          t("compareCo2"),
          copy.countries.largest,
          t("energyTotal"),
        ],
        rows,
      ) +
      notes.map((note) => `<p>${e(note)}</p>`).join("") +
      openHere(lang, { p: "compare", cu: "year", cp: year }),
  };
}

function comparePage(site: SiteData, lang: Lang, all: Shown): StaticPage {
  const copy = COMPARE_COPY[lang];
  const i18n = createI18n(lang);
  const sections: Section[] = [];
  const duel = duelSection(site, lang, i18n);
  if (duel) sections.push(duel);
  if (all.pair) sections.push(yearsSection(lang, i18n, all.pair));
  const month = all.month === null ? null : monthSection(site, lang, i18n, all, all.month);
  if (month) sections.push(month);
  const countries = all.year === null ? null : countriesSection(site, lang, i18n, all, all.year);
  if (countries) sections.push(countries);
  sections.push({ heading: copy.read.heading, html: list(copy.read.items.map((item) => e(item))) });
  const more = [
    ...reportLinks(site, lang, { latest: true }),
    ...(hasGenerationOverview(site)
      ? [`<a href="${PATHS[lang].generation}">${e(ENERGY_COPY[lang].generation.linkText)}</a>`]
      : []),
    `<a href="${ENTSOE_URL}" rel="noopener">ENTSO-E Transparency Platform</a>`,
  ];
  sections.push({ heading: copy.more, html: list(more) });
  const complete = all.months.filter(usable);
  const path = PATHS[lang].compare;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].compare,
    title: copy.title,
    description: copy.description,
    heading: copy.heading,
    lead:
      `<p>${e(copy.lead)}</p>` +
      callout(copy.open.text, { href: mapLink(lang, { p: "compare" }), label: copy.open.label }),
    sections,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title,
        description: copy.description,
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: `${complete[0]?.period ?? ""}/${complete.at(-1)?.period ?? ""}`,
        spatialCoverage: { "@type": "Place", name: i18n.country(HOME) },
        variableMeasured: copy.variables.map((variable) => ({ "@type": "PropertyValue", name: variable })),
        isBasedOn: [ENTSOE_URL],
        license: SOURCE_TERMS.entsoe,
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
    ],
    lastModified: site.energyUpdatedAt ?? site.current.createdAt,
    image: ogImage("report", lang),
    breadcrumbs: [homeCrumb(lang)],
  };
}

/** The page in both languages; nothing without Croatia's monthly data. */
export function comparePages(site: SiteData): StaticPage[] {
  const all = shown(site);
  return all ? LANGS.map((lang) => comparePage(site, lang, all)) : [];
}

/** A link to the page for other pages; empty when it is not built. */
export function compareLinks(site: SiteData, lang: Lang): string[] {
  return hasComparePage(site)
    ? [`<a href="${PATHS[lang].compare}">${e(COMPARE_COPY[lang].linkText)}</a>`]
    : [];
}
