/**
 * The comparisons as a page with an address of its own (tasks/todo.md, „Statična stranica „Usporedbe””): what
 * the app's "Usporedbe" page (reports/CompareView.tsx) shows when nothing is chosen, said in words and tables,
 * so a search engine and a reader without scripts get it too. One page per language.
 *
 * Nothing is counted here: the choices are the app's own defaults (compare.ts `resolveChoice`), the sentences
 * its findings (compareFindings.ts) and the figures its rows, so the page and the app cannot say two things.
 * Each comparison links into the app set to that same comparison. No monthly data for Croatia, no page.
 */
import { krskoHalfOfPeriod, krskoNote } from "../data/krsko";
import { createI18n, type I18n } from "../i18n";
import {
  areaRows,
  countriesSide,
  countryPeriods,
  monthAcrossYears,
  monthNames,
  monthSpan,
  resolveChoice,
  sourceChange,
  usable,
  yearAgainstYear,
  type CountryRow,
  type YearPair,
} from "../reports/compare";
import { countriesFinding, monthFinding, yearsFinding, type Tile } from "../reports/compareFindings";
import { netImports, type NetImports, type Unranked } from "../reports/netImport";
import { duelHeadline, duelKrsko, resolveDuel } from "../reports/duel";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { ENERGY_AREAS, LANGS, type Lang } from "../state/url";
import { CHART_COPY, rankBars, shareColumns, sourceBars, tableBehind } from "./charts";
import { duelMarkup } from "./duelMarkup";
import { ENERGY_COPY } from "./energyCopy";
import { hasGenerationOverview, hasGenerationPage, largestSource, type PeriodRow } from "./energyPages";
import { KOSOVO_NOTE } from "./kosovo";
import { SOURCE_TERMS } from "./license";
import { callout, escapeHtml as e, linkedTable, list, table } from "./markup";
import { ogImage } from "./ogImages";
import { hasTradePage } from "./tradePages";
import { reportLinks, reportMonths, rowIntensity } from "./report";
import { monthName, REPORT_COPY } from "./reportCopy";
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

/** The section on electricity across the borders (reports/netImport.ts). */
interface BordersCopy {
  heading: string;
  /** Croatia's sentence, as a net importer or a net exporter */
  importer: (span: string, share: string, came: string, out: string) => string;
  exporter: (span: string, share: string, came: string, out: string) => string;
  chart: string;
  exports: string;
  detail: (came: string, out: string) => string;
  columns: string[];
  unranked: (list: string) => string;
  why: Record<Unranked, string>;
  physical: string;
}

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
  month: {
    heading: (month: string) => string;
    chart: string;
    year: string;
    report: (name: string) => string;
  };
  countries: { heading: (year: string) => string; chart: string; country: string; largest: string };
  /** what a tile compares: its name, the change, and the two figures */
  borders: BordersCopy;
  tiles: [string, string, string];
  incomplete: string;
  read: { heading: string; items: string[] };
  more: string;
  linkText: string;
  variables: string[];
}

export const COMPARE_COPY: Record<Lang, Copy> = {
  hr: {
    title: "Usporedbe struje: proizvodnja i razmjena u regiji",
    description:
      "Proizvodnja struje u Hrvatskoj godinu prema godini i isti mjesec kroz godine, a zemlje regije po obnovljivim izvorima, CO₂ i struji preko granice.",
    heading: "Usporedbe proizvodnje i razmjene struje",
    lead: "Zadnje potpune usporedbe, riječima, grafikonima i tablicama: Hrvatska godinu prema godini, isti mjesec kroz godine, zemlje regije jedna uz drugu i koliko struje svakoj dolazi preko granice. Brojke su mjesečni i godišnji zbrojevi s ENTSO-E Transparency platforme; ništa nije procijenjeno.",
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
      chart: "Udio obnovljivih izvora u proizvodnji, po godinama:",
      year: "Godina",
      report: (name) => `Mjesečni izvještaj: ${name}`,
    },
    countries: {
      heading: (year) => `Zemlje usporedno: ${year}.`,
      chart: "Udio obnovljivih izvora; ispod njega CO₂ po kilovatsatu, najveći izvor i ukupna proizvodnja:",
      country: "Zemlja",
      largest: "Najveći izvor",
    },
    borders: {
      heading: "Struja preko granice, prema potrošnji",
      importer: (span, share, came, out) =>
        `U dvanaest mjeseci (${span}) u Hrvatsku je preko granice ušlo ${came} struje, a izašlo ${out}. Razlika je jednaka ${share} hrvatske potrošnje.`,
      exporter: (span, share, came, out) =>
        `U dvanaest mjeseci (${span}) iz Hrvatske je preko granice izašlo ${out} struje, a ušlo ${came}. Razlika je jednaka ${share} hrvatske potrošnje.`,
      chart: "Neto uvoz (ušlo manje izašlo) kao udio potrošnje; ispod njega količine:",
      exports: "neto izvoz",
      detail: (came, out) => `ušlo ${came} · izašlo ${out}`,
      columns: ["Zemlja", "Neto uvoz, udio potrošnje", "Ušlo", "Izašlo", "Razlika", "Potrošnja"],
      unranked: (names) => `Nisu u poretku: ${names}.`,
      why: {
        flows: "tokovi preko granice nisu potpuni",
        generation: "proizvodnja nije potpuna",
        consumption: "potrošnja nije potpuna",
        balance: "proizvodnja i neto uvoz ne slažu se s potrošnjom",
      },
      physical:
        "To je struja koja je stvarno prešla granicu, a ne trgovina. Dio samo prolazi kroz zemlju, pa se gleda razlika između ulaza i izlaza.",
    },
    tiles: ["Pokazatelj", "Promjena", "Prije → sada"],
    incomplete: "nepotpuno",
    read: {
      heading: "Kako čitati usporedbe",
      items: [
        "Uspoređuju se samo razdoblja koja je ENTSO-E objavio u cijelosti (pokrivenost od najmanje 98 %). Godina koja još traje uspoređuje se s istim mjesecima druge godine, nikad s cijelom.",
        "Udio obnovljivih izvora je udio u proizvodnji, ne u potrošnji, i mijenja se u postotnim bodovima (p. b.).",
        "CO₂ je izračun iz proizvodnje po izvoru i faktora IPCC AR5 za cijeli životni vijek elektrane, ne mjerenje.",
        "Zemlja bez potpunih podataka za razdoblje nije u poretku; nijedna brojka nije dopunjena ni procijenjena.",
        "U poretku po struji preko granice zemlja je samo ako proizvodnja i neto uvoz zajedno daju 90 do 110 % njezine potrošnje. Veće odstupanje znači da neki podatak nedostaje ili nije točan.",
      ],
    },
    more: "Više",
    linkText: "Usporedbe proizvodnje i razmjene struje",
    variables: [
      "proizvodnja po izvoru",
      "udio obnovljivih izvora",
      "ugljični intenzitet (izračun)",
      "neto uvoz struje",
    ],
  },
  en: {
    title: "Electricity generation and exchange in the region compared",
    description:
      "Croatia's electricity year against year and by month, and the region's countries by renewable share, CO₂ and electricity across borders.",
    heading: "Electricity generation and exchange compared",
    lead: "The latest complete comparisons, in words, charts and tables: Croatia year against year, the same month across the years, the region's countries side by side, and how much electricity comes to each across its borders. The figures are monthly and yearly totals from the ENTSO-E Transparency Platform; nothing is estimated.",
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
      chart: "Renewable share of generation, by year:",
      year: "Year",
      report: (name) => `Monthly report: ${name}`,
    },
    countries: {
      heading: (year) => `The countries side by side: ${year}`,
      chart: "Renewable share; under it CO₂ per kilowatt-hour, the largest source and total generation:",
      country: "Country",
      largest: "Largest source",
    },
    borders: {
      heading: "Electricity across the borders, against consumption",
      importer: (span, share, came, out) =>
        `In twelve months (${span}), ${came} of electricity came into Croatia across its borders and ${out} went out. The difference equals ${share} of Croatia's consumption.`,
      exporter: (span, share, came, out) =>
        `In twelve months (${span}), ${out} of electricity left Croatia across its borders and ${came} came in. The difference equals ${share} of Croatia's consumption.`,
      chart: "Net import (in minus out) as a share of consumption; under it the amounts:",
      exports: "net export",
      detail: (came, out) => `in ${came} · out ${out}`,
      columns: ["Country", "Net import, share of consumption", "In", "Out", "Difference", "Consumption"],
      unranked: (names) => `Not in the ranking: ${names}.`,
      why: {
        flows: "flows across the borders are not complete",
        generation: "generation is not complete",
        consumption: "consumption is not complete",
        balance: "generation and net import do not add up to consumption",
      },
      physical:
        "This is electricity that actually crossed a border, not trade. Some of it only passes through a country, which is why the difference between in and out is shown.",
    },
    tiles: ["Measure", "Change", "Before → now"],
    incomplete: "incomplete",
    read: {
      heading: "How to read the comparisons",
      items: [
        "Only periods ENTSO-E reported in full are compared (coverage of at least 98%). A year still under way is compared with the same months of the other year, never with all of it.",
        "The renewable share is a share of generation, not of consumption, and changes in percentage points (pp).",
        "CO₂ is a calculation from generation by source and the IPCC AR5 life-cycle factors, not a measurement.",
        "A country without complete figures for a period is not in the ranking; no figure is filled in or estimated.",
        "A country is ranked by electricity across its borders only when generation and net import together come to 90 to 110% of its consumption. A larger gap means that some figure is missing or wrong.",
      ],
    },
    more: "More",
    linkText: "Electricity generation and exchange compared",
    variables: [
      "generation by source",
      "renewable share",
      "carbon intensity (calculated)",
      "net import of electricity",
    ],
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

const tilesTable = (tiles: readonly Tile[], copy: Copy, name: string): string =>
  table(
    [...copy.tiles],
    tiles.map((tile) => [tile.label, tile.headline, tile.detail]),
    name,
  );

/** The door from one comparison into the app set to it: a link, so the lead's call is not said four times. */
const openHere = (lang: Lang, params: Record<string, string>): string =>
  list([`<a href="${e(mapLink(lang, params))}">${e(COMPARE_COPY[lang].open.here)}</a>`]);

/** A source's change (compare.ts `sourceChange`): "−4,9 %", or "+16 GWh" for one that gave next to nothing. */
function signedChange(before: number, now: number, total: number, i18n: I18n): string {
  const { value, unit } = sourceChange(before, now, total);
  const size = Math.abs(value);
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${unit === "share" ? i18n.percent(size, true) : i18n.energy(size)}`;
}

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
  const heading = duel && period !== null ? duelHeadline(duel, period, i18n) : null;
  if (!duel || period === null || heading === null) return null;
  const copy = COMPARE_COPY[lang].duel;
  const note = duelKrsko(periods, duel, period, i18n);
  return {
    heading,
    html:
      duelMarkup(duel, period, i18n, copy.caption) +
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
  const base = pair.total[earlier];
  const changed = (before: number, now: number): string => signedChange(before, now, base, i18n);
  const rows = pair.rows.map((row) => [
    i18n.technology(row.tech),
    i18n.energy(row[earlier]),
    i18n.energy(row[later]),
    changed(row[earlier], row[later]),
  ]);
  rows.push([
    t("energyTotal"),
    i18n.energy(pair.total[earlier]),
    i18n.energy(pair.total[later]),
    changed(base, pair.total[later]),
  ]);
  // the later year leads, so its order is the one that reads; the earlier year is the thin bar under it
  const bars = [...pair.rows]
    .sort((x, y) => y[later] - x[later])
    .map((row) => ({
      tech: row.tech,
      name: i18n.technology(row.tech),
      amount: i18n.energy(row[later]),
      share: pair.total[later] > 0 ? i18n.percent(row[later] / pair.total[later]) : "",
      value: row[later],
      before: row[earlier],
      change: changed(row[earlier], row[later]),
    }));
  const small = pair.rows.some((row) => sourceChange(row[earlier], row[later], base).unit === "energy");
  return {
    heading: copy.years.heading(pair[later], pair[earlier]),
    html:
      `<p>${e(finding.sentence)}</p>` +
      tilesTable(finding.tiles, copy, copy.years.heading(pair[later], pair[earlier])) +
      `<p>${e(spanText ? t("compareYearsMonths", { months: spanText }) : t("compareYearsAll"))}</p>` +
      sourceBars(bars, { now: pair[later], before: pair[earlier] }) +
      (small ? `<p>${e(t("compareSmallBase"))}</p>` : "") +
      tableBehind(
        CHART_COPY[lang].table,
        table([copy.years.columns[0], pair[earlier], pair[later], copy.years.columns[1]], rows),
      ) +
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
  const columns = rows.map((row) => ({
    label: row.period.slice(0, 4),
    // a month reported in part is a gap, not a low column
    value: usable(row) ? row.share : null,
    ...(row.period === newest ? { mark: "now" as const } : {}),
  }));
  const report =
    newest !== null && reportMonths(site).includes(newest)
      ? list([`<a href="${PATHS[lang].report(newest)}">${e(copy.month.report(monthName(lang, newest)))}</a>`])
      : "";
  return {
    heading: copy.month.heading(monthNames(i18n)[month - 1] ?? String(month)),
    html:
      `<p>${e(finding.sentence)}</p>` +
      tilesTable(finding.tiles, copy, copy.month.heading(monthNames(i18n)[month - 1] ?? String(month))) +
      `<p>${e(copy.month.chart)}</p>` +
      shareColumns(columns, copy.incomplete, i18n) +
      tableBehind(
        CHART_COPY[lang].table,
        table([copy.month.year, t("energyTotal"), t("compareRenewable"), t("compareCo2")], body),
      ) +
      report +
      openHere(lang, { p: "compare", cm: String(month) }),
  };
}

function countriesSection(site: SiteData, lang: Lang, i18n: I18n, all: Shown, year: string): Section | null {
  const copy = COMPARE_COPY[lang];
  const { t } = i18n;
  const sentence = countriesFinding(all.countries, t("compareSaidYear", { year }), i18n);
  if (sentence === null) return null;
  // Kosovo carries the EU's footnote wherever it is named
  const named = (code: CountryCode): string => i18n.country(code) + (code === "XK" ? "*" : "");
  const shownRows = all.countries.map((each) => {
    const largest = largestSource(each.row);
    const name = e(named(each.code));
    return {
      code: each.code,
      name: hasGenerationPage(site, each.code)
        ? `<a href="${PATHS[lang].generationCountry(each.code.toLowerCase())}">${name}</a>`
        : name,
      value: each.row.share ?? 0,
      share: each.row.share === null ? "" : i18n.percent(each.row.share),
      grams: each.intensity === null ? "" : i18n.number(Math.round(each.intensity)),
      largest: largest === null ? "" : i18n.technology(largest),
      total: i18n.energy(each.row.total ?? 0),
    };
  });
  const ranking = rankBars(
    shownRows.map((row) => ({
      name: row.name,
      value: row.value,
      text: row.share,
      detail: [row.grams && `${row.grams} g/kWh`, row.largest, row.total].filter(Boolean).join(" · "),
      own: row.code === HOME,
    })),
    true,
  );
  const rows = shownRows.map((row): [string, ...string[]] => [
    row.name,
    row.share,
    row.grams,
    row.largest,
    row.total,
  ]);
  const missing = SCOPE_COUNTRIES.filter((code) => !all.countries.some((each) => each.code === code));
  const half = site.energy ? krskoHalfOfPeriod(site.energy, "year", year) : null;
  const notes = [
    ...(missing.length > 0 ? [REPORT_COPY[lang].region.missing(missing.map(named).join(", "))] : []),
    // always named: among the countries shown or among those left out
    `* ${KOSOVO_NOTE[lang]}`,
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
      `<p>${e(copy.countries.chart)}</p>` +
      ranking +
      tableBehind(
        CHART_COPY[lang].table,
        linkedTable(
          [
            copy.countries.country,
            t("compareRenewable"),
            t("compareCo2"),
            copy.countries.largest,
            t("energyTotal"),
          ],
          rows,
        ),
      ) +
      notes.map((note) => `<p>${e(note)}</p>`).join("") +
      openHere(lang, { p: "compare", cu: "year", cp: year }),
  };
}

/** The countries by net import of electricity over twelve months, as a share of consumption. */
function bordersSection(site: SiteData, lang: Lang, i18n: I18n, all: NetImports, footnote: boolean): Section {
  const copy = COMPARE_COPY[lang].borders;
  const named = (code: CountryCode): string => i18n.country(code) + (code === "XK" ? "*" : "");
  const amount = (gwh: number): string => i18n.energy(gwh * 1000);
  const signed = (gwh: number): string => `${gwh < 0 ? "−" : "+"}${amount(Math.abs(gwh))}`;
  const span = `${monthName(lang, all.from)} – ${monthName(lang, all.to)}`;
  const rows = all.ranked.map((each) => {
    const name = e(named(each.code));
    return {
      code: each.code,
      name: hasTradePage(site, each.code)
        ? `<a href="${PATHS[lang].trade(each.code.toLowerCase())}">${name}</a>`
        : name,
      value: each.share,
      share: each.share < 0 ? `${copy.exports} ${i18n.percent(-each.share)}` : i18n.percent(each.share),
      came: amount(each.imported),
      out: amount(each.exported),
      net: signed(each.imported - each.exported),
      consumption: amount(each.consumption),
    };
  });
  const home = all.ranked.find((each) => each.code === HOME);
  const said = home
    ? (home.share < 0 ? copy.exporter : copy.importer)(
        span,
        i18n.percent(Math.abs(home.share)),
        amount(home.imported),
        amount(home.exported),
      )
    : null;
  const krsko =
    home && all.krskoHalf !== null
      ? krskoNote(i18n, HOME, amount(all.krskoHalf), i18n.percent(all.krskoHalf / home.consumption))
      : i18n.t("krskoCountryHr");
  const notes = [
    copy.physical,
    ...(all.unranked.length > 0
      ? [copy.unranked(all.unranked.map(({ code, why }) => `${named(code)} (${copy.why[why]})`).join(", "))]
      : []),
    ...(footnote ? [`* ${KOSOVO_NOTE[lang]}`] : []),
  ];
  return {
    heading: copy.heading,
    html:
      // Croatia's half of Krško stands right under the share it is part of
      [said, krsko].map((text) => (text === null ? "" : `<p>${e(text)}</p>`)).join("") +
      `<p>${e(copy.chart)}</p>` +
      rankBars(
        rows.map((row) => ({
          name: row.name,
          value: Math.min(1, Math.max(0, row.value)),
          text: row.share,
          detail: copy.detail(row.came, row.out),
          own: row.code === HOME,
        })),
        true,
      ) +
      tableBehind(
        CHART_COPY[lang].table,
        linkedTable(
          copy.columns,
          rows.map((row): [string, ...string[]] => [
            row.name,
            row.share,
            row.came,
            row.out,
            row.net,
            row.consumption,
          ]),
        ),
      ) +
      notes.map((note) => `<p>${e(note)}</p>`).join(""),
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
  const borders = site.exchange && site.energy ? netImports(site.exchange, site.energy) : null;
  // the countries' section carries the footnote on Kosovo for the whole page
  if (borders) sections.push(bordersSection(site, lang, i18n, borders, countries === null));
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
