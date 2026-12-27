/**
 * "Uvoz i izvoz": one page per country (R-3), with what it imported and exported of electricity, natural gas
 * and oil, and from and to whom. Every figure is Eurostat's (data/trade.ts): electricity by year, gas and oil
 * by month where Eurostat has the month, otherwise by year. Each section opens with a sentence that stands on
 * its own (a figure, its period and its source), and those sentences are the page's FAQ, word for word.
 * The lead holds one conclusion per commodity; the page opens with the borders month by month (borderMonths.ts).
 *
 * What a partner is differs by commodity and is said where it is shown: the neighbour across whose border
 * the electricity came; the country of origin of gas and crude oil, where the reporting country knows it;
 * mostly the country oil products were shipped from. A page exists when the document has the country.
 */
import {
  countryMonths,
  latestComplete,
  yearEarlier,
  type CountryMonth,
  type Exchange,
  type NeighbourFlow,
} from "../data/exchange";
import { borderMonths, yearFinding } from "./borderMonths";
import { KRSKO_HOST, KRSKO_PARTNER, krskoHalfOfPeriod } from "../data/krsko";
import { hasGenerationPage } from "./energyPages";
import { pastHr } from "./grammar";
import {
  lastTwelveMonths,
  latest,
  partnerName,
  partnersAt,
  seriesOf,
  yearBefore,
  type Commodity,
  type Period,
  type Share,
  type Trade,
  type TradeSeries,
} from "../data/trade";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import {
  CHART_COPY,
  keyFigures,
  rankBars,
  roundUp,
  tableBehind,
  valueColumns,
  type KeyFigure,
} from "./charts";
import { SOURCE_TERMS } from "./license";
import { e, list, table } from "./markup";
import { monthName, shortMonth } from "./reportCopy";
import { oilLinks } from "./oilPages";
import { home, other, PATHS, publisher, type Section, type SiteData, type StaticPage } from "./site";

/** partners named in a sentence */
const NAMED = 3;
/** partners drawn as bars; the rest are in the table behind them */
const BARS = 8;
/** months drawn as columns */
const MONTHS_DRAWN = 24;
/**
 * Gas exports of at least this share of the imports over the same twelve months make a transit country (Faza
 * AX). Eurostat's monthly figures to autumn 2026: Albania 0.99 (the TAP pipeline, Greece to Italy), Serbia
 * 0.78 (towards Hungary); Austria 0.60, Hungary 0.38, Croatia 0.35, Slovenia 0.12, Italy 0.02. A single month
 * is no measure: Austria's reaches 1.66 and Croatia's 0.61 (storage). Without the sentence Albania reads as a
 * larger gas importer than Croatia.
 */
export const TRANSIT_SHARE = 0.7;

interface TradeCopy {
  title: (country: string) => string;
  description: (country: string) => string;
  heading: (country: string) => string;
  /** "U 2024." / "In 2024," and "U listopadu 2026." / "In October 2026," */
  inPeriod: (period: string) => string;
  /** "2024." / "2024", "listopad 2026." / "October 2026" */
  period: (period: string) => string;
  kt: string;
  imported: (country: string, amount: string, what: string) => string;
  exported: (country: string, amount: string) => string;
  nothing: (period: string, country: string, what: string) => string;
  most: (list: string) => string;
  provisional: string;
  yearBefore: (amount: string) => string;
  ofWhichLng: (amount: string) => string;
  /** gas mostly passes through (twelve months' exports at least TRANSIT_SHARE of imports); `net` null when
   * nothing stayed */
  transit: (from: string, to: string, exported: string, net: string | null) => string;
  /** the tile's note of a transit country */
  transitTile: string;
  twelve: (from: string, to: string, amount: string, list: string) => string;
  net: (amount: string, way: "import" | "export") => string;
  electricity: { heading: string; what: string; note: string; krskoHr: string; krskoSi: string };
  krskoAmount: (year: string, amount: string) => string;
  flows: {
    heading: string;
    question: (country: string) => string;
    came: (inPeriod: string, amount: string, largest: string, out: string) => string;
    before: (period: string, came: string, out: string) => string;
    columns: { month: string; came: string; out: string; net: string };
    chart: string;
    note: string;
    method: string;
  };
  questions: Record<"electricity" | "gas" | "oil", (country: string) => string>;
  gas: { heading: string; what: string; note: string };
  oil: {
    heading: string;
    crude: string;
    products: string;
    productsSentence: (period: string) => string;
    note: string;
  };
  imports: string;
  exports: string;
  columns: {
    partner: string;
    imports: string;
    exports: string;
    year: string;
    net: string;
    lng: string;
    crudeIn: string;
    crudeOut: string;
    productsIn: string;
    productsOut: string;
  };
  monthsLabel: string;
  /** the lead: who the imports mostly come from, "(studeni 2025. – listopad 2026.)" or "(2024.)" */
  mostFrom: (what: string, when: string, partner: string, share: string) => string;
  /** the lead when there are no monthly flows: Eurostat's year */
  yearNet: (inPeriod: string, country: string, amount: string, way: "import" | "export") => string;
  figures: { flows: string; electricity: string; gas: string; crude: string; against: () => string };
  more: { heading: string; country: string; generation: string };
  method: { heading: string; items: (updated: string) => string[] };
  variables: string[];
}

const HR_YEAR = (period: string): string => `${period}.`;

export const TRADE_COPY: Record<Lang, TradeCopy> = {
  hr: {
    title: (country) => `${country}: uvoz i izvoz struje, plina i nafte`,
    description: (country) =>
      `Koliko je ${country} ${pastHr(country, "uvezla")} i ${pastHr(country, "izvezla")} struje, plina i nafte, od koga i kome: Eurostat, po godini i mjesecu, s usporedbom s godinom ranije.`,
    heading: (country) => `${country}: uvoz i izvoz energije`,
    inPeriod: (period) =>
      period.length === 4
        ? `U ${period}.`
        : `U ${monthName("hr", period).replace(/^\S+/, (m) => IN_MONTH_HR[m] ?? m)}`,
    period: (period) => (period.length === 4 ? HR_YEAR(period) : monthName("hr", period)),
    kt: "tis. t",
    imported: (country, amount, what) => `${country} je ${pastHr(country, "uvezla")} ${amount} ${what}`,
    exported: (country, amount) => `a ${pastHr(country, "izvezla")} ${amount}`,
    nothing: (period, country, what) =>
      `${period} ${country} prema Eurostatu nije ${pastHr(country, "imala")} ni uvoza ni izvoza ${what}.`,
    most: (names) => ` (najviše: ${names})`,
    provisional: "Brojka je privremena.",
    yearBefore: (amount) => `Godinu ranije uvoz je bio ${amount}.`,
    ofWhichLng: (amount) => `Od uvoza je ${amount} stiglo kao ukapljeni plin (UPP).`,
    transit: (from, to, exported, net) =>
      `Veći dio tog plina samo prolazi kroz zemlju: u zadnjih dvanaest mjeseci (${from} – ${to}) izvezeno je ${exported}, ${net === null ? "više nego što je uvezeno" : `a u zemlji je ostalo neto ${net}`}.`,
    transitTile: "većinom tranzit",
    twelve: (from, to, amount, names) =>
      `Zadnjih dvanaest mjeseci (${from} – ${to}): uvoz ${amount}; ${names}.`,
    net: (amount, way) => (way === "import" ? `Neto uvoz: ${amount}.` : `Neto izvoz: ${amount}.`),
    electricity: {
      heading: "Struja",
      what: "struje",
      note: "Eurostat bilježi struju koja je prešla granicu, prema susjedu preko čije je granice prešla; to ne kaže tko ju je proizveo ni kupio. Godišnji podaci.",
      krskoHr:
        "Dio uvoza iz Slovenije je polovica proizvodnje Nuklearne elektrane Krško koja pripada HEP-u: elektrana je u Sloveniji, pa se ta struja vodi kao uvoz.",
      krskoSi:
        "Dio izvoza u Hrvatsku je hrvatska polovica proizvodnje Nuklearne elektrane Krško (HEP): elektrana je u Sloveniji, pa se ta struja vodi kao izvoz.",
    },
    krskoAmount: (year, amount) => `U ${year}. ta je polovica bila oko ${amount}.`,
    flows: {
      heading: "Struja po mjesecima: tokovi preko granica",
      question: (country) => `${country}: koliko je struje mjesečno ušlo i izašlo preko granica?`,
      came: (inPeriod, amount, largest, out) =>
        `${inPeriod} preko granica je u zemlju ušlo ${amount} struje${largest}, a izašlo ${out}.`,
      before: (period, came, out) =>
        `Istog mjeseca godinu ranije (${period}) ušlo je ${came}, a izašlo ${out}.`,
      columns: {
        month: "Mjesec",
        came: "Ušlo",
        out: "Izašlo",
        net: "Neto (ušlo − izašlo)",
      },
      chart: "Struja koja je ušla, po mjesecu",
      note: "Izvor: ENTSO-E Transparency Platform, fizički tokovi (A11) koje mjere operatori prijenosnih sustava, po granici i smjeru. To je struja koja je stvarno prešla granicu, ne ugovorena trgovina: ugovor između dvije zemlje može se isporučiti preko treće, pa se ove brojke na nekim granicama razlikuju od Eurostatovih godišnjih. Mjesec se prikazuje kad su sve granice zemlje izmjerene za barem 98 % sati u oba smjera.",
      method:
        "Mjesečna struja: ENTSO-E Transparency Platform, fizički tokovi po granici (A11), od 2015.; ažurira se svaki dan za tekući i prošli mjesec. Uvjeti korištenja ENTSO-E Transparency Platforme.",
    },
    questions: {
      electricity: (country) =>
        `Koliko je struje ${pastHr(country, "uvezla")} i ${pastHr(country, "izvezla")} ${country}, i od koga?`,
      gas: (country) => `Koliko je plina ${pastHr(country, "uvezla")} ${country}, i odakle?`,
      oil: (country) => `Koliko je sirove nafte ${pastHr(country, "uvezla")} ${country}, i odakle?`,
    },
    gas: {
      heading: "Prirodni plin",
      what: "plina",
      note: "Partner je zemlja podrijetla plina kad je zemlja koja izvještava zna; inače zemlja iz koje je plin stigao. Eurostat plin daje u TJ gornje ogrjevne vrijednosti, ovdje preračunato u GWh (1 GWh = 3,6 TJ).",
    },
    oil: {
      heading: "Nafta",
      crude: "sirove nafte",
      products: "naftnih derivata",
      productsSentence: (period) => `Naftni derivati u ${period}`,
      note: "Za sirovu naftu partner je zemlja podrijetla; za derivate uglavnom zemlja iz koje su otpremljeni. U tisućama tona.",
    },
    imports: "Uvoz",
    exports: "Izvoz",
    columns: {
      partner: "Partner",
      imports: "Uvoz",
      exports: "Izvoz",
      year: "Godina",
      net: "Neto (uvoz − izvoz)",
      lng: "Od toga UPP",
      crudeIn: "Uvoz sirove nafte",
      crudeOut: "Izvoz sirove nafte",
      productsIn: "Uvoz derivata",
      productsOut: "Izvoz derivata",
    },
    monthsLabel: "Uvoz po mjesecu",
    mostFrom: (what, when, partner, share) =>
      `Najveći partner u uvozu ${what} (${when}): ${partner}, ${share} uvoza.`,
    yearNet: (inPeriod, country, amount, way) =>
      way === "import"
        ? `${inPeriod} ${country} je ${pastHr(country, "uvezla")} ${amount} struje više nego što je ${pastHr(country, "izvezla")}.`
        : `${inPeriod} ${country} je ${pastHr(country, "izvezla")} ${amount} struje više nego što je ${pastHr(country, "uvezla")}.`,
    figures: {
      flows: "Struja koja je ušla",
      electricity: "Uvoz struje",
      gas: "Uvoz plina",
      crude: "Uvoz sirove nafte",
      against: () => "u odnosu na godinu ranije",
    },
    more: { heading: "Više", country: "Stranica zemlje", generation: "Proizvodnja struje" },
    method: {
      heading: "Izvori i metoda",
      items: (updated) => [
        `Eurostat, skupovi podataka o uvozu (nrg_ti_*) i izvozu (nrg_te_*) energije po partneru: struja godišnje, plin i nafta godišnje i mjesečno. Zadnje Eurostatovo ažuriranje: ${updated}`,
        "Zbroj partnera jednak je ukupnom uvozu ili izvozu; skupine zemalja (npr. EU) izostavljene su da se ništa ne broji dvaput. „Ostale … zemlje” i „nije navedeno” su Eurostatovi ostaci.",
        "Privremene brojke (oznaka „p”) Eurostat još mijenja; zadnji mjeseci se čitaju iznova svaki tjedan.",
        "Licenca: CC BY 4.0, izvor Eurostat. Podaci za Srbiju, Bosnu i Hercegovinu i Crnu Goru (zemlje kandidatkinje) obuhvaćeni su istim uvjetima.",
      ],
    },
    variables: [
      "uvoz struje",
      "izvoz struje",
      "uvoz plina",
      "izvoz plina",
      "uvoz sirove nafte",
      "uvoz i izvoz naftnih derivata",
    ],
  },
  en: {
    title: (country) => `${country}: imports and exports of electricity, gas and oil`,
    description: (country) =>
      `How much electricity, gas and oil ${country} imported and exported, from and to whom, by year and month. Eurostat's figures, compared with a year earlier.`,
    heading: (country) => `${country}: energy imports and exports`,
    inPeriod: (period) => (period.length === 4 ? `In ${period},` : `In ${monthName("en", period)},`),
    period: (period) => (period.length === 4 ? period : monthName("en", period)),
    kt: "kt",
    imported: (country, amount, what) => `${country} imported ${amount} of ${what}`,
    exported: (_country, amount) => `and exported ${amount}`,
    nothing: (period, country, what) =>
      `${period} according to Eurostat, ${country} had neither imports nor exports of ${what}.`,
    most: (names) => ` (largest: ${names})`,
    provisional: "The figure is provisional.",
    yearBefore: (amount) => `A year earlier, imports were ${amount}.`,
    ofWhichLng: (amount) => `Of the imports, ${amount} arrived as liquefied natural gas (LNG).`,
    transit: (from, to, exported, net) =>
      `Most of that gas only passes through the country: in the last twelve months (${from} – ${to}), ${exported} was exported, ${net === null ? "more than was imported" : `and a net ${net} stayed in the country`}.`,
    transitTile: "mostly transit",
    twelve: (from, to, amount, names) =>
      `The last twelve months (${from} – ${to}): imports ${amount}; ${names}.`,
    net: (amount, way) => (way === "import" ? `Net imports: ${amount}.` : `Net exports: ${amount}.`),
    electricity: {
      heading: "Electricity",
      what: "electricity",
      note: "Eurostat records electricity that crossed the border, by the neighbour across whose border it came; this says neither who generated it nor who bought it. Yearly data.",
      krskoHr:
        "Part of the imports from Slovenia is the half of the Krško nuclear plant's output that belongs to HEP: the plant is in Slovenia, so that electricity counts as an import.",
      krskoSi:
        "Part of the exports to Croatia is Croatia's half of the Krško nuclear plant's output (HEP): the plant is in Slovenia, so that electricity counts as an export.",
    },
    krskoAmount: (year, amount) => `In ${year}, that half was about ${amount}.`,
    flows: {
      heading: "Electricity by month: flows across the borders",
      question: (country) =>
        `How much electricity came into ${country} across its borders each month, and how much went out?`,
      came: (inPeriod, amount, largest, out) =>
        `${inPeriod} ${amount} of electricity came into the country across its borders${largest}, and ${out} went out.`,
      before: (period, came, out) =>
        `In the same month a year earlier (${period}), ${came} came in and ${out} went out.`,
      columns: { month: "Month", came: "In", out: "Out", net: "Net (in − out)" },
      chart: "Electricity that came in, by month",
      note: "Source: ENTSO-E Transparency Platform, the physical flows (A11) the transmission system operators measure, by border and direction. This is electricity that actually crossed a border, not contracted trade: a contract between two countries may be delivered across a third, so on some borders these figures differ from Eurostat's yearly ones. A month is shown when every border of the country was measured for at least 98% of its hours in both directions.",
      method:
        "Monthly electricity: ENTSO-E Transparency Platform, physical flows by border (A11), from 2015; updated daily for the current and the previous month. ENTSO-E Transparency Platform terms of use.",
    },
    questions: {
      electricity: (country) => `How much electricity did ${country} import and export, and from whom?`,
      gas: (country) => `How much natural gas did ${country} import, and from where?`,
      oil: (country) => `How much crude oil did ${country} import, and from where?`,
    },
    gas: {
      heading: "Natural gas",
      what: "natural gas",
      note: "The partner is the country the gas came from originally, where the reporting country knows it; otherwise the country it arrived from. Eurostat gives gas in TJ of gross calorific value, converted here to GWh (1 GWh = 3.6 TJ).",
    },
    oil: {
      heading: "Oil",
      crude: "crude oil",
      products: "oil products",
      productsSentence: (period) => `Oil products in ${period}`,
      note: "For crude oil the partner is the country of origin; for oil products mostly the country they were shipped from. In thousand tonnes.",
    },
    imports: "Imports",
    exports: "Exports",
    columns: {
      partner: "Partner",
      imports: "Imports",
      exports: "Exports",
      year: "Year",
      net: "Net (imports − exports)",
      lng: "Of which LNG",
      crudeIn: "Crude imports",
      crudeOut: "Crude exports",
      productsIn: "Product imports",
      productsOut: "Product exports",
    },
    monthsLabel: "Imports by month",
    mostFrom: (what, when, partner, share) =>
      `Largest partner in ${what} imports (${when}): ${partner}, ${share} of imports.`,
    yearNet: (inPeriod, country, amount, way) =>
      `${inPeriod} ${country} ${way === "import" ? "imported" : "exported"} ${amount} more electricity than it ${way === "import" ? "exported" : "imported"}.`,
    figures: {
      flows: "Electricity that came in",
      electricity: "Electricity imports",
      gas: "Gas imports",
      crude: "Crude oil imports",
      against: () => "on a year earlier",
    },
    more: { heading: "More", country: "Country page", generation: "Electricity generation" },
    method: {
      heading: "Sources and method",
      items: (updated) => [
        `Eurostat, the datasets of energy imports (nrg_ti_*) and exports (nrg_te_*) by partner: electricity yearly, gas and oil yearly and monthly. Eurostat's latest update: ${updated}.`,
        'The partners add up to the total imports or exports; groups of countries (the EU …) are left out so nothing is counted twice. "Other … countries" and "not specified" are Eurostat\'s residuals.',
        'Eurostat still revises provisional figures (flag "p"); the latest months are read again every week.',
        "Licence: CC BY 4.0, source Eurostat. Data for Serbia, Bosnia and Herzegovina and Montenegro (candidate countries) are covered by the same terms.",
      ],
    },
    variables: [
      "electricity imports",
      "electricity exports",
      "gas imports",
      "gas exports",
      "crude oil imports",
      "oil product imports and exports",
    ],
  },
};

/** "listopad" → "listopadu": the month after "U", in the locative. */
const IN_MONTH_HR: Record<string, string> = {
  siječanj: "siječnju",
  veljača: "veljači",
  ožujak: "ožujku",
  travanj: "travnju",
  svibanj: "svibnju",
  lipanj: "lipnju",
  srpanj: "srpnju",
  kolovoz: "kolovozu",
  rujan: "rujnu",
  listopad: "listopadu",
  studeni: "studenome",
  prosinac: "prosincu",
};

interface Context {
  doc: Trade;
  code: CountryCode;
  lang: Lang;
  i18n: I18n;
  copy: TradeCopy;
  country: string;
}

function amount(ctx: Context, value: number, unit: TradeSeries["unit"]): string {
  const digits = value >= 100 ? 0 : 1;
  return `${ctx.i18n.number(value, digits)} ${unit === "GWh" ? "GWh" : ctx.copy.kt}`;
}

const name = (ctx: Context, partner: string): string =>
  partnerName(ctx.doc, partner, ctx.lang, (code) => ctx.i18n.country(code));

function named(ctx: Context, shares: readonly Share[], unit: TradeSeries["unit"]): string {
  const top = shares.slice(0, NAMED);
  return top.length === 0
    ? ""
    : ctx.copy.most(
        top.map((each) => `${name(ctx, each.partner)}, ${amount(ctx, each.value, unit)}`).join("; "),
      );
}

function percents(ctx: Context, shares: readonly Share[]): string {
  return shares
    .slice(0, NAMED)
    .map((each) => `${name(ctx, each.partner)} ${ctx.i18n.percent(Math.round(each.share * 100) / 100)}`)
    .join(", ");
}

function bars(ctx: Context, shares: readonly Share[], unit: TradeSeries["unit"]): string {
  const shown = shares.slice(0, BARS);
  const top = shown[0]?.value ?? 0;
  if (top <= 0) return "";
  return rankBars(
    shown.map((each) => ({
      name: e(name(ctx, each.partner)),
      value: each.value / top,
      text: amount(ctx, each.value, unit),
      detail: ctx.i18n.percent(Math.round(each.share * 100) / 100),
    })),
  );
}

/** Imports and exports of one period side by side, by partner. */
function partnerTable(ctx: Context, imports: Share[], exports: Share[], unit: TradeSeries["unit"]): string {
  const partners = [...new Set([...imports, ...exports].map((each) => each.partner))];
  const value = (shares: Share[], partner: string): string => {
    const found = shares.find((each) => each.partner === partner);
    return found ? amount(ctx, found.value, unit) : "–";
  };
  return table(
    [ctx.copy.columns.partner, ctx.copy.columns.imports, ctx.copy.columns.exports],
    partners.map((partner) => [name(ctx, partner), value(imports, partner), value(exports, partner)]),
  );
}

interface Built {
  section: Section;
  /** the question the opening sentence answers, for the FAQ */
  question: string;
  /** the opening sentence, for the lead and the FAQ */
  answer: string;
  /** the section's one conclusion, for the lead */
  finding: string | null;
  figure: KeyFigure | null;
}

/** Who most of the imports came from: over twelve months where Eurostat has them, otherwise in the period. */
function mostFrom(ctx: Context, what: string, series: TradeSeries, now: Period): string | null {
  const window = lastTwelveMonths(series);
  const [largest] = window ? window.partners : partnersAt(series, now.index);
  // Eurostat's residuals ("not specified", "other … countries") are no partner to name
  if (!largest || !/^[A-Z]{2}$/.test(largest.partner)) return null;
  return ctx.copy.mostFrom(
    what,
    window ? `${ctx.copy.period(window.from)} – ${ctx.copy.period(window.to)}` : ctx.copy.period(now.period),
    name(ctx, largest.partner),
    ctx.i18n.percent(largest.share),
  );
}

function changeOf(ctx: Context, now: number, before: number): KeyFigure["change"] {
  if (before <= 0) return undefined;
  const ratio = now / before - 1;
  return {
    value: ratio,
    text: ctx.i18n.percent(Math.abs(ratio)),
    against: ctx.copy.figures.against(),
    rise: "neutral",
  };
}

/** The tile of the newest whole month of flows; it stands instead of Eurostat's year, which is older. */
function flowFigure(ctx: Context, now: CountryMonth, before: CountryMonth | null): KeyFigure {
  const [value = "", unit = ""] = amount(ctx, now.imported, "GWh").split(/ (.+)/);
  const compared = changeOf(ctx, now.imported, before?.imported ?? 0);
  return {
    label: ctx.copy.figures.flows,
    value,
    unit,
    note: ctx.copy.period(now.month),
    ...(compared ? { change: compared } : {}),
  };
}

function figure(ctx: Context, label: string, series: TradeSeries, now: Period): KeyFigure {
  const [value = "", unit = ""] = amount(ctx, now.total, series.unit).split(/ (.+)/);
  const compared = changeOf(ctx, now.total, yearBefore(series, now)?.total ?? 0);
  return {
    label,
    value,
    unit,
    note: ctx.copy.period(now.period) + (now.provisional ? " (p)" : ""),
    ...(compared ? { change: compared } : {}),
  };
}

/** The opening sentence of a commodity: imports (with the largest partners), exports, provisional. */
function sentence(
  ctx: Context,
  what: string,
  imports: TradeSeries | null,
  exports: TradeSeries | null,
): {
  text: string;
  period: Period | null;
} {
  const now = imports ? latest(imports) : null;
  if (!imports || !now) return { text: "", period: null };
  const sameInExports = exports ? exports.periods.indexOf(now.period) : -1;
  const exported = exports && sameInExports >= 0 ? (exports.total[sameInExports] ?? null) : null;
  if (now.total === 0 && (exported ?? 0) === 0)
    return { text: ctx.copy.nothing(ctx.copy.inPeriod(now.period), ctx.country, what), period: now };
  let text = `${ctx.copy.inPeriod(now.period)} ${ctx.copy.imported(ctx.country, amount(ctx, now.total, imports.unit), what)}${named(ctx, partnersAt(imports, now.index), imports.unit)}`;
  if (exports && exported !== null && exported > 0) {
    text += `, ${ctx.copy.exported(ctx.country, amount(ctx, exported, exports.unit))}${named(ctx, partnersAt(exports, sameInExports), exports.unit)}`;
  }
  text += ".";
  if (now.provisional) text += ` ${ctx.copy.provisional}`;
  return { text, period: now };
}

/** Monthly imports as columns, the latest month and the same month a year earlier marked. */
function monthColumns(ctx: Context, series: TradeSeries): string {
  const shown = series.periods.slice(-MONTHS_DRAWN);
  const offset = series.periods.length - shown.length;
  const now = latest(series);
  const before = now ? yearBefore(series, now) : null;
  const top = roundUp(Math.max(...shown.map((_, index) => series.total[offset + index] ?? 0)));
  const unit = series.unit === "GWh" ? "GWh" : ctx.copy.kt;
  return valueColumns(
    shown.map((period, index) => ({
      label: index % 3 === (shown.length - 1) % 3 ? shortMonth(ctx.lang, period) : "",
      minor: (shown.length - 1 - index) % 6 !== 0,
      value: series.total[offset + index] ?? null,
      ...(offset + index === now?.index ? { mark: "now" as const } : {}),
      ...(offset + index === before?.index ? { mark: "then" as const } : {}),
    })),
    top,
    [`${ctx.i18n.number(top)} ${unit}`, ctx.i18n.number(top / 2), "0"],
    "",
    "neutral",
  );
}

/** Each year's totals of several series as rows, newest first. */
function yearsTable(ctx: Context, columns: [string, TradeSeries | null][]): string {
  const years = [...new Set(columns.flatMap(([, series]) => series?.periods ?? []))].sort().reverse();
  const cell = (series: TradeSeries | null, year: string): string => {
    const index = series ? series.periods.indexOf(year) : -1;
    const value = series && index >= 0 ? series.total[index] : undefined;
    return value === undefined || !series ? "–" : amount(ctx, value, series.unit);
  };
  return table(
    [ctx.copy.columns.year, ...columns.map(([heading]) => heading)],
    years.map((year) => [ctx.copy.period(year), ...columns.map(([, series]) => cell(series, year))]),
  );
}

function electricitySection(ctx: Context, site: SiteData): Built | null {
  const imports = seriesOf(ctx.doc, ctx.code, "electricity", "import", "year");
  const exports = seriesOf(ctx.doc, ctx.code, "electricity", "export", "year");
  const said = sentence(ctx, ctx.copy.electricity.what, imports, exports);
  if (!imports || !said.period) return null;
  const now = said.period;
  const exportIndex = exports ? exports.periods.indexOf(now.period) : -1;
  const exported = exports && exportIndex >= 0 ? (exports.total[exportIndex] ?? null) : null;
  const words = CHART_COPY[ctx.lang];
  let html = `<p>${e(said.text)}</p>`;
  let finding: string | null = null;
  if (exported !== null) {
    const net = now.total - exported;
    html += `<p>${e(ctx.copy.net(amount(ctx, Math.abs(net), "GWh"), net >= 0 ? "import" : "export"))}</p>`;
    finding = ctx.copy.yearNet(
      ctx.copy.inPeriod(now.period),
      ctx.country,
      amount(ctx, Math.abs(net), "GWh"),
      net >= 0 ? "import" : "export",
    );
  }
  const importShares = partnersAt(imports, now.index);
  const exportShares = exports && exportIndex >= 0 ? partnersAt(exports, exportIndex) : [];
  html +=
    `<h3>${e(ctx.copy.imports)}</h3>${bars(ctx, importShares, "GWh")}` +
    (exportShares.length > 0 ? `<h3>${e(ctx.copy.exports)}</h3>${bars(ctx, exportShares, "GWh")}` : "") +
    tableBehind(words.table, partnerTable(ctx, importShares, exportShares, "GWh"));
  html += tableBehind(
    `${words.table} · ${ctx.copy.columns.year}`,
    table(
      [ctx.copy.columns.year, ctx.copy.columns.imports, ctx.copy.columns.exports, ctx.copy.columns.net],
      [...imports.periods].reverse().map((period) => {
        const importValue = imports.total[imports.periods.indexOf(period)] ?? 0;
        const exportIndexOf = exports ? exports.periods.indexOf(period) : -1;
        const exportValue = exports && exportIndexOf >= 0 ? exports.total[exportIndexOf] : undefined;
        return [
          ctx.copy.period(period),
          amount(ctx, importValue, "GWh"),
          exportValue === undefined ? "–" : amount(ctx, exportValue, "GWh"),
          exportValue === undefined
            ? "–"
            : `${importValue - exportValue < 0 ? "−" : ""}${amount(ctx, Math.abs(importValue - exportValue), "GWh")}`,
        ];
      }),
    ),
  );
  const notes = [ctx.copy.electricity.note];
  if (ctx.code === KRSKO_PARTNER || ctx.code === KRSKO_HOST) {
    notes.push(ctx.code === KRSKO_PARTNER ? ctx.copy.electricity.krskoHr : ctx.copy.electricity.krskoSi);
    const half = site.energy ? krskoHalfOfPeriod(site.energy, "year", now.period) : null;
    if (half !== null) notes.push(ctx.copy.krskoAmount(now.period, amount(ctx, half / 1000, "GWh")));
  }
  html += `<p>${e(notes.join(" "))}</p>`;
  return {
    section: { heading: ctx.copy.electricity.heading, html },
    question: ctx.copy.questions.electricity(ctx.country),
    answer: said.text,
    finding,
    figure: figure(ctx, ctx.copy.figures.electricity, imports, now),
  };
}

/** Electricity by month from ENTSO-E's physical flows (R-2b): the newest whole month, by neighbour. */
function flowsSection(ctx: Context, exchange: Exchange): Built | null {
  const months = countryMonths(exchange, ctx.code);
  const now = latestComplete(months);
  if (!now) return null;
  const copy = ctx.copy.flows;
  const shares = (pick: (each: NeighbourFlow) => number | null, total: number): Share[] =>
    now.neighbours
      .flatMap((each) => {
        const value = pick(each);
        return value === null || value <= 0
          ? []
          : [{ partner: each.neighbour, value, share: total > 0 ? value / total : 0 }];
      })
      .sort((a, b) => b.value - a.value);
  const gwh = (value: number): string => amount(ctx, value, "GWh");
  const before = yearEarlier(months, now);
  const answer = [
    copy.came(
      ctx.copy.inPeriod(now.month),
      gwh(now.imported),
      named(
        ctx,
        shares((each) => each.imported, now.imported),
        "GWh",
      ),
      gwh(now.exported),
    ),
    ...(before
      ? [copy.before(ctx.copy.period(before.month), gwh(before.imported), gwh(before.exported))]
      : []),
  ].join(" ");
  const words = CHART_COPY[ctx.lang];
  const shown = months.slice(-MONTHS_DRAWN);
  const top = roundUp(Math.max(1, ...shown.map((each) => (each.complete ? each.imported : 0))));
  const chart = valueColumns(
    shown.map((each, index) => ({
      label: index % 3 === (shown.length - 1) % 3 ? shortMonth(ctx.lang, each.month) : "",
      minor: (shown.length - 1 - index) % 6 !== 0,
      value: each.complete ? each.imported : null,
      ...(each.month === now.month ? { mark: "now" as const } : {}),
      ...(each.month === before?.month ? { mark: "then" as const } : {}),
    })),
    top,
    [`${ctx.i18n.number(top)} GWh`, ctx.i18n.number(top / 2), "0"],
    "",
    "neutral",
  );
  const signedGwh = (value: number): string => `${value < 0 ? "−" : ""}${gwh(Math.abs(value))}`;
  const byMonth = table(
    [copy.columns.month, copy.columns.came, copy.columns.out, copy.columns.net],
    months
      .filter((each) => each.complete)
      .slice(-12)
      .reverse()
      .map((each) => [
        ctx.copy.period(each.month),
        gwh(each.imported),
        gwh(each.exported),
        signedGwh(each.imported - each.exported),
      ]),
  );
  const html =
    borderMonths(months, ctx.lang, ctx.i18n) +
    `<p>${e(answer)}</p>` +
    `<h3>${e(copy.chart)}</h3>${chart}` +
    tableBehind(`${words.table} · ${copy.columns.month}`, byMonth) +
    `<p>${e(copy.note)}</p>`;
  return {
    section: { heading: copy.heading, html },
    question: copy.question(ctx.country),
    answer,
    finding: yearFinding(months, ctx.lang, ctx.i18n),
    figure: flowFigure(ctx, now, before),
  };
}

/** A commodity with monthly imports where Eurostat has them, yearly otherwise. */
function preferred(ctx: Context, commodity: Commodity, flow: "import" | "export"): TradeSeries | null {
  return (
    seriesOf(ctx.doc, ctx.code, commodity, flow, "month") ??
    seriesOf(ctx.doc, ctx.code, commodity, flow, "year")
  );
}

function twelveSentence(ctx: Context, series: TradeSeries): string {
  const window = lastTwelveMonths(series);
  if (!window || window.total <= 0) return "";
  return ctx.copy.twelve(
    ctx.copy.period(window.from),
    ctx.copy.period(window.to),
    amount(ctx, window.total, series.unit),
    percents(ctx, window.partners),
  );
}

function gasSection(ctx: Context): Built | null {
  const imports = preferred(ctx, "gas", "import");
  const exports = imports ? seriesOf(ctx.doc, ctx.code, "gas", "export", imports.frequency) : null;
  const said = sentence(ctx, ctx.copy.gas.what, imports, exports);
  if (!imports || !said.period) return null;
  const now = said.period;
  const words = CHART_COPY[ctx.lang];
  const parts = [said.text];
  const exportIndex = exports ? exports.periods.indexOf(now.period) : -1;
  const transit = transitWindow(imports, exports);
  if (transit) {
    const net = transit.imported - transit.exported;
    parts.push(
      ctx.copy.transit(
        ctx.copy.period(transit.from),
        ctx.copy.period(transit.to),
        amount(ctx, transit.exported, imports.unit),
        net > 0 ? amount(ctx, net, imports.unit) : null,
      ),
    );
  }
  const before = yearBefore(imports, now);
  if (before && now.total > 0) parts.push(ctx.copy.yearBefore(amount(ctx, before.total, imports.unit)));
  const lng = seriesOf(ctx.doc, ctx.code, "lng", "import", imports.frequency);
  const lngIndex = lng ? lng.periods.indexOf(now.period) : -1;
  const lngValue = lng && lngIndex >= 0 ? lng.total[lngIndex] : undefined;
  if (lngValue) parts.push(ctx.copy.ofWhichLng(amount(ctx, lngValue, imports.unit)));
  const twelve = twelveSentence(ctx, imports);
  let html = `<p>${e(parts.join(" "))}</p>`;
  if (now.total > 0) {
    const window = lastTwelveMonths(imports);
    const shares = window ? window.partners : partnersAt(imports, now.index);
    html +=
      (twelve ? `<p>${e(twelve)}</p>` : "") +
      bars(ctx, shares, imports.unit) +
      (imports.frequency === "month"
        ? `<h3>${e(ctx.copy.monthsLabel)}</h3>${monthColumns(ctx, imports)}`
        : "");
    html += tableBehind(
      words.table,
      partnerTable(
        ctx,
        partnersAt(imports, now.index),
        exports && exportIndex >= 0 ? partnersAt(exports, exportIndex) : [],
        imports.unit,
      ),
    );
  }
  const yearly: [string, TradeSeries | null][] = [
    [ctx.copy.columns.imports, seriesOf(ctx.doc, ctx.code, "gas", "import", "year")],
    [ctx.copy.columns.lng, seriesOf(ctx.doc, ctx.code, "lng", "import", "year")],
    [ctx.copy.columns.exports, seriesOf(ctx.doc, ctx.code, "gas", "export", "year")],
  ];
  html += tableBehind(`${words.table} · ${ctx.copy.columns.year}`, yearsTable(ctx, yearly));
  html += `<p>${e(ctx.copy.gas.note)}</p>`;
  return {
    section: { heading: ctx.copy.gas.heading, html },
    question: ctx.copy.questions.gas(ctx.country),
    answer: said.text,
    finding: now.total > 0 ? mostFrom(ctx, ctx.copy.gas.what, imports, now) : null,
    figure: now.total > 0 ? gasFigure(ctx, imports, now, transit !== null) : null,
  };
}

function gasFigure(ctx: Context, imports: TradeSeries, now: Period, transit: boolean): KeyFigure {
  const tile = figure(ctx, ctx.copy.figures.gas, imports, now);
  return transit ? { ...tile, note: `${tile.note}, ${ctx.copy.transitTile}` } : tile;
}

/** The same twelve months of gas imports and exports, when exports are at least TRANSIT_SHARE of imports. */
function transitWindow(
  imports: TradeSeries,
  exports: TradeSeries | null,
): { from: string; to: string; imported: number; exported: number } | null {
  const inWindow = lastTwelveMonths(imports);
  const outWindow = exports ? lastTwelveMonths(exports) : null;
  if (!inWindow || inWindow.total <= 0 || outWindow?.to !== inWindow.to) return null;
  if (outWindow.total < TRANSIT_SHARE * inWindow.total) return null;
  return { from: inWindow.from, to: inWindow.to, imported: inWindow.total, exported: outWindow.total };
}

function oilSection(ctx: Context): Built | null {
  const crude = preferred(ctx, "crude", "import");
  const crudeOut = crude ? seriesOf(ctx.doc, ctx.code, "crude", "export", crude.frequency) : null;
  const said = sentence(ctx, ctx.copy.oil.crude, crude, crudeOut);
  if (!crude || !said.period) return null;
  const now = said.period;
  const words = CHART_COPY[ctx.lang];
  const twelve = twelveSentence(ctx, crude);
  let html = `<p>${e(said.text)}</p>`;
  if (now.total > 0) {
    const window = lastTwelveMonths(crude);
    html +=
      (twelve ? `<p>${e(twelve)}</p>` : "") +
      bars(ctx, window ? window.partners : partnersAt(crude, now.index), crude.unit) +
      (crude.frequency === "month" ? `<h3>${e(ctx.copy.monthsLabel)}</h3>${monthColumns(ctx, crude)}` : "");
  }
  // oil products, in the latest year both directions have: imports and exports by partner
  const productsIn = seriesOf(ctx.doc, ctx.code, "products", "import", "year");
  const productsOut = seriesOf(ctx.doc, ctx.code, "products", "export", "year");
  const productsNow = productsIn ? latest(productsIn) : null;
  if (productsIn && productsNow) {
    const said = sentence(ctx, ctx.copy.oil.products, productsIn, productsOut);
    const outIndex = productsOut ? productsOut.periods.indexOf(productsNow.period) : -1;
    html +=
      `<h3>${e(ctx.copy.oil.productsSentence(ctx.copy.period(productsNow.period)))}</h3><p>${e(said.text)}</p>` +
      tableBehind(
        words.table,
        partnerTable(
          ctx,
          partnersAt(productsIn, productsNow.index),
          productsOut && outIndex >= 0 ? partnersAt(productsOut, outIndex) : [],
          "kt",
        ),
      );
  }
  html += tableBehind(
    `${words.table} · ${ctx.copy.columns.year}`,
    yearsTable(ctx, [
      [ctx.copy.columns.crudeIn, seriesOf(ctx.doc, ctx.code, "crude", "import", "year")],
      [ctx.copy.columns.crudeOut, seriesOf(ctx.doc, ctx.code, "crude", "export", "year")],
      [ctx.copy.columns.productsIn, productsIn],
      [ctx.copy.columns.productsOut, productsOut],
    ]),
  );
  html += `<p>${e(ctx.copy.oil.note)}</p>`;
  return {
    section: { heading: ctx.copy.oil.heading, html },
    question: ctx.copy.questions.oil(ctx.country),
    answer: said.text,
    finding: now.total > 0 ? mostFrom(ctx, ctx.copy.oil.crude, crude, now) : null,
    figure: now.total > 0 ? figure(ctx, ctx.copy.figures.crude, crude, now) : null,
  };
}

/** Whether the document has the country: the page exists only then. */
export function hasTradePage(site: SiteData, code: CountryCode): boolean {
  return Boolean(site.trade?.countries[code]?.length);
}

function newest(doc: Trade): string {
  const dates = Object.values(doc.datasets).flatMap((each) => (each.updated ? [each.updated] : []));
  return dates.sort().at(-1) ?? doc.retrievedAt;
}

function tradePage(site: SiteData, doc: Trade, code: CountryCode, lang: Lang): StaticPage | null {
  const i18n = createI18n(lang);
  const copy = TRADE_COPY[lang];
  const ctx: Context = { doc, code, lang, i18n, copy, country: i18n.country(code) };
  const flows = site.exchange ? flowsSection(ctx, site.exchange) : null;
  const yearly = electricitySection(ctx, site);
  const gas = gasSection(ctx);
  const oil = oilSection(ctx);
  const built = [flows, yearly, gas, oil].filter((each): each is Built => each !== null);
  if (built.length === 0) return null;
  // one conclusion per commodity; the figures behind each stand in its own section, beside its chart
  const findings = [flows?.finding ?? yearly?.finding, gas?.finding, oil?.finding].filter(
    (each): each is string => typeof each === "string",
  );
  const updated = newest(doc);
  const path = PATHS[lang].trade(code.toLowerCase());
  const sections: Section[] = [
    ...built.map((each) => each.section),
    {
      heading: copy.more.heading,
      html: list([
        `<a href="${e(PATHS[lang].country(code.toLowerCase()))}">${e(copy.more.country)}: ${e(ctx.country)}</a>`,
        ...(hasGenerationPage(site, code)
          ? [
              `<a href="${e(PATHS[lang].generationCountry(code.toLowerCase()))}">${e(copy.more.generation)}: ${e(ctx.country)}</a>`,
            ]
          : []),
        ...oilLinks(site, lang),
        ...SCOPE_COUNTRIES.filter((other) => other !== code && hasTradePage(site, other)).map(
          (other) =>
            `<a href="${e(PATHS[lang].trade(other.toLowerCase()))}">${e(copy.heading(i18n.country(other)))}</a>`,
        ),
      ]),
    },
    {
      heading: copy.method.heading,
      html: list(
        [...copy.method.items(i18n.date(updated)), ...(site.exchange ? [copy.flows.method] : [])].map(
          (item) => e(item),
        ),
      ),
    },
  ];
  const periods = Object.values(doc.countries[code] ?? []).flatMap((each) => each.periods);
  const first = periods.reduce((a, b) => (a < b ? a : b), periods[0] ?? "");
  const last = periods.reduce((a, b) => (a > b ? a : b), periods[0] ?? "");
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].trade(code.toLowerCase()),
    title: copy.title(ctx.country),
    description: copy.description(ctx.country),
    heading: copy.heading(ctx.country),
    lead: `<p>${e((findings.length > 0 ? findings : built.map((each) => each.answer)).join(" "))}</p>`,
    figures: keyFigures(
      built.flatMap((each) => (each.figure && !(flows && each === yearly) ? [each.figure] : [])),
      CHART_COPY[lang].figures,
    ),
    sections,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title(ctx.country),
        description: copy.description(ctx.country),
        inLanguage: lang,
        isAccessibleForFree: true,
        temporalCoverage: `${first}/${last}`,
        dateModified: updated,
        spatialCoverage: { "@type": "Place", name: ctx.country },
        variableMeasured: copy.variables.map((variable) => ({ "@type": "PropertyValue", name: variable })),
        isBasedOn: [
          ...Object.values(doc.datasets).map((each) => each.url),
          ...(site.exchange ? [site.exchange.sourceUrl] : []),
        ],
        license: SOURCE_TERMS.ccBy,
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
    lastModified: doc.retrievedAt,
    breadcrumbs: [home(lang), { name: ctx.country, path: PATHS[lang].country(code.toLowerCase()) }],
  };
}

export function tradePages(site: SiteData): StaticPage[] {
  const doc = site.trade;
  if (!doc) return [];
  return LANGS.flatMap((lang) =>
    SCOPE_COUNTRIES.flatMap((code) => {
      const page = hasTradePage(site, code) ? tradePage(site, doc, code, lang) : null;
      return page ? [page] : [];
    }),
  );
}

/** A link to a country's trade page for other pages' lists; nothing when the page does not exist. */
export const tradeLinks = (site: SiteData, lang: Lang, code: CountryCode): string[] =>
  hasTradePage(site, code)
    ? [
        `<a href="${e(PATHS[lang].trade(code.toLowerCase()))}">${e(TRADE_COPY[lang].heading(createI18n(lang).country(code)))}</a>`,
      ]
    : [];
