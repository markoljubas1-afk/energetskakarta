/**
 * Installed capacity per source from ENTSO-E (A68, data/installed.ts) on the static pages: a section on the
 * generation page of each country (the latest year as bars against five years earlier, every year as a
 * table behind a click) and a tile with one sentence on the country page, which says why the figure differs
 * from the sum of the plants on the map. Croatia's and Slovenia's say where Krško is counted; Serbia's and
 * Kosovo's, that both count TE Kosovo (Faza AX); a country behind the others, that its year is older.
 */
import { installedCountry, type Installed, type InstalledCountry, type Overlap } from "../data/installed";
import { seriesFor, type Projections } from "../data/projections";
import { KRSKO_HOST, KRSKO_PARTNER, KRSKO_PARTNER_SHARE } from "../data/krsko";
import type { CountryCode, Technology } from "../domain";
import { createI18n, type I18n } from "../i18n";
import type { Lang } from "../state/url";
import { CHART_COPY, sourceBars, splitUnit, tableBehind, type KeyFigure } from "./charts";
import { ENERGY_COPY } from "./energyCopy";
import { escapeHtml as e, linkedTable } from "./markup";
import type { Section } from "./site";

/** The sources whose growth the section names. */
const GROWING: readonly Technology[] = ["solar", "wind"];

interface InstalledCopy {
  heading: string;
  lead: (year: number, where: string, total: string, largest: string) => string;
  growth: (earlier: number, items: string) => string;
  grew: (source: string, before: string, now: string) => string;
  fresh: (source: string, now: string) => string;
  /** the legend of the bars */
  atStart: (year: number) => string;
  newSource: string;
  year: string;
  total: string;
  note: string;
  krskoHr: (whole: string, half: string) => string;
  krskoSi: (whole: string, half: string) => string;
  question: (where: string) => string;
  variable: string;
  /** the tile on the country page */
  figure: string;
  figureNote: (year: number) => string;
  figureKrskoHr: string;
  figureKrskoSi: string;
  compare: (year: number, where: string, total: string) => string;
  whyDifferent: string;
  /** ENTSO-E and Eurostat apart: one source's two figures, or ENTSO-E without the source at all */
  gap: (v: {
    source: Compared;
    entsoe: string | null;
    start: number;
    eurostat: string;
    end: number;
  }) => string;
  gapWhy: string;
  /** a country in the document's `behind`: `year` is the latest year the others have */
  behind: (year: number) => string;
  /** units counted in this country's and `other`'s capacity, in the `years` both count them */
  overlap: (v: {
    where: string;
    units: string;
    mw: string;
    tech: string;
    other: string;
    years: string;
  }) => string;
  /** Austria's pumped storage, of which ENTSO-E has about two thirds */
  pumpedAt: (year: number, entsoe: string, regulator: string) => string;
  /** "a i b" */
  and: string;
}

const COPY: Record<Lang, InstalledCopy> = {
  hr: {
    heading: "Instalirana snaga po izvoru",
    lead: (year, where, total, largest) =>
      `Na početku ${year}. ${where} je bilo instalirano ${total} elektrana, prema podacima koje operator prijenosnog sustava prijavljuje ENTSO-E-u.${largest ? ` Najveći izvori: ${largest}.` : ""}`,
    growth: (earlier, items) => `U pet godina (od početka ${earlier}.): ${items}.`,
    grew: (source, before, now) => `${source} s ${before} na ${now}`,
    fresh: (source, now) => `${source} ${now} (prije ih nije bilo)`,
    atStart: (year) => `Na početku ${year}.`,
    newSource: "novo",
    year: "Početak godine",
    total: "Ukupno",
    note: "Izvor: ENTSO-E Transparency Platform, instalirana snaga po vrsti proizvodnje. Brojka godine je snaga na njezinu početku. Što se ubraja, ovisi o operatoru: neki prijavljuju i male elektrane na krovovima, neki ne.",
    krskoHr: (whole, half) =>
      `NE Krško nije u ovom zbroju: ENTSO-E cijelu njezinu snagu (${whole}) vodi u Sloveniji, a polovica, oko ${half}, pripada Hrvatskoj (HEP).`,
    krskoSi: (whole, half) =>
      `Nuklearna snaga je cijela NE Krško (${whole}); polovica, oko ${half}, pripada Hrvatskoj (HEP).`,
    question: (where) => `Koliko je instalirane snage elektrana ${where}?`,
    variable: "instalirana snaga po izvoru (MW)",
    figure: "Instalirana snaga (ENTSO-E)",
    figureNote: (year) => `na početku ${year}.`,
    figureKrskoHr: "bez polovice NE Krško",
    figureKrskoSi: "s cijelom NE Krško",
    compare: (year, where, total) =>
      `Prema ENTSO-E-u, na početku ${year}. ${where} je bilo instalirano ${total}.`,
    whyDifferent:
      "Zbroj s karte je drukčiji: ENTSO-E broji priključenu snagu koju prijavi operator (ponegdje i male elektrane na krovovima, kojih na karti nema), a karta zbraja elektrane u pogonu kojima izvori upisuju snagu.",
    gap: (v) => {
      const name = { solar: "sunčane elektrane", wind: "vjetroelektrane" }[v.source];
      return v.entsoe === null
        ? `ENTSO-E ne navodi ${name}, a Eurostat ih na kraju ${String(v.end)}. bilježi ${v.eurostat}.`
        : `Za ${name} ENTSO-E na početku ${String(v.start)}. navodi ${v.entsoe}, a Eurostat na kraju ${String(v.end)}. ${v.eurostat}.`;
    },
    gapWhy:
      "Izvori ne broje iste elektrane: ENTSO-E-u snagu prijavljuje operator prijenosnog sustava, često bez malih elektrana na krovovima, a Eurostatova brojka dolazi iz nacionalne statistike.",
    behind: (year) => `Novijih podataka ENTSO-E nema; većina zemalja karte ima početak ${String(year)}.`,
    overlap: (v) =>
      `Među elektranama ${v.where} ENTSO-E vodi i ${v.units}, ukupno ${v.mw} (${v.tech}). Iste jedinice u svoju snagu ubraja i ${v.other} (obje zemlje ih navode za ${v.years}), pa ih zbroj tih dviju zemalja broji dvaput.`,
    pumpedAt: (year, entsoe, regulator) =>
      `Crpnih elektrana ENTSO-E na početku ${String(year)}. navodi ${entsoe}, a austrijski regulator E-Control na dan 1. siječnja 2026. ${regulator} u 34 elektrane (odgovor austrijskom parlamentu 4862/AB). Vjerojatan razlog: dio elektrana u Vorarlbergu radi za njemački regulacijski blok.`,
    and: "i",
  },
  en: {
    heading: "Installed capacity by source",
    lead: (year, where, total, largest) =>
      `At the start of ${String(year)}, ${where} had ${total} of generation capacity installed, as its transmission system operator reports it to ENTSO-E.${largest ? ` The largest sources: ${largest}.` : ""}`,
    growth: (earlier, items) => `In five years (since the start of ${String(earlier)}): ${items}.`,
    grew: (source, before, now) => `${source} from ${before} to ${now}`,
    fresh: (source, now) => `${source} ${now} (none before)`,
    atStart: (year) => `At the start of ${String(year)}`,
    newSource: "new",
    year: "Start of year",
    total: "Total",
    note: "Source: ENTSO-E Transparency Platform, installed capacity per production type. A year's figure is the capacity at its start. What it counts is the operator's: some report small rooftop plants, some do not.",
    krskoHr: (whole, half) =>
      `The Krško nuclear plant is not in this sum: ENTSO-E counts all of its capacity (${whole}) in Slovenia, and half of it, about ${half}, belongs to Croatia (HEP).`,
    krskoSi: (whole, half) =>
      `The nuclear capacity is the whole of the Krško plant (${whole}); half of it, about ${half}, belongs to Croatia (HEP).`,
    question: (where) => `How much generation capacity is installed in ${where}?`,
    variable: "installed capacity by source (MW)",
    figure: "Installed capacity (ENTSO-E)",
    figureNote: (year) => `at the start of ${String(year)}`,
    figureKrskoHr: "without half of Krško",
    figureKrskoSi: "with all of Krško",
    compare: (year, where, total) =>
      `According to ENTSO-E, ${where} had ${total} installed at the start of ${String(year)}.`,
    whyDifferent:
      "The sum on the map differs: ENTSO-E counts the connected capacity the operator reports (in places small rooftop plants too, which are not on the map), while the map adds up the operating plants whose sources state their capacity.",
    gap: (v) =>
      v.entsoe === null
        ? `ENTSO-E lists no ${v.source}, while Eurostat records ${v.eurostat} at the end of ${String(v.end)}.`
        : `For ${v.source}, ENTSO-E gives ${v.entsoe} at the start of ${String(v.start)} and Eurostat ${v.eurostat} at the end of ${String(v.end)}.`,
    gapWhy:
      "The sources do not count the same plants: the transmission system operator reports to ENTSO-E, often without small rooftop plants, while Eurostat's figure comes from national statistics.",
    behind: (year) =>
      `ENTSO-E has nothing newer; most of the map's countries have the start of ${String(year)}.`,
    overlap: (v) =>
      `Among the plants in ${v.where}, ENTSO-E also lists ${v.units}, ${v.mw} in all (${v.tech}). ${v.other} counts the same units in its own capacity (both list them for ${v.years}), so a sum of the two countries counts them twice.`,
    pumpedAt: (year, entsoe, regulator) =>
      `ENTSO-E gives ${entsoe} of pumped storage at the start of ${String(year)}, while the Austrian regulator E-Control counted ${regulator} in 34 plants on 1 January 2026 (answer 4862/AB to the Austrian parliament). The likely reason: some plants in Vorarlberg work for the German control block.`,
    and: "and",
  },
};

/**
 * MW of turbines in Austria's 34 pumped-storage plants on 1 January 2026, by E-Control:
 * https://www.parlament.gv.at/dokument/XXVIII/AB/4862/imfname_1759628.pdf
 */
const AUSTRIA_PUMPED_MW = 6_172;

/** The sources set against Eurostat: the two whose small plants an operator may leave out. */
type Compared = "solar" | "wind";
const COMPARED: readonly Compared[] = ["solar", "wind"];

/** ENTSO-E and Eurostat further apart than this share of Eurostat's figure are named on the page. */
export const GAP_SHARE = 0.25;

export interface SourceGap {
  tech: Compared;
  /** ENTSO-E's MW at the start of `start`, null when it lists none of the source */
  entsoe: number | null;
  start: number;
  /** Eurostat's MW at the end of `start - 1` */
  eurostat: number;
}

/**
 * Solar and wind where ENTSO-E and Eurostat disagree (2026-12-03): Italy's solar is 8.9 GW in A68 and 35.4 GW
 * in Eurostat. A68 for the start of a year is set against Eurostat for the end of the year before, the
 * newest such pair; Eurostat's figures are the measured years of the projections (data/projections.ts).
 */
export function sourceGaps(doc: Installed, projections: Projections | null, code: CountryCode): SourceGap[] {
  const years = doc.countries[code];
  if (!projections || !years) return [];
  return COMPARED.flatMap((tech) => {
    const series = seriesFor(projections, code, tech)[0]?.series;
    if (series?.source !== "eurostat") return [];
    const pair = [...series.measured].reverse().flatMap((measured) => {
      const year = years.find((each) => each.year === measured.year + 1);
      return year ? [{ year, measured }] : [];
    })[0];
    if (!pair || !(pair.measured.mw > 0)) return [];
    const entsoe = pair.year.mw[tech] ?? null;
    const apart = entsoe === null || Math.abs(entsoe / pair.measured.mw - 1) > GAP_SHARE;
    return apart ? [{ tech, entsoe, start: pair.year.year, eurostat: pair.measured.mw }] : [];
  });
}

/** The gaps in words, and why the sources differ; null when they agree (or Eurostat is not there). */
function gapSentence(
  doc: Installed,
  projections: Projections | null,
  lang: Lang,
  code: CountryCode,
): string | null {
  const gaps = sourceGaps(doc, projections, code);
  if (gaps.length === 0) return null;
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  return [
    ...gaps.map((gap) =>
      copy.gap({
        source: gap.tech,
        entsoe: gap.entsoe === null ? null : i18n.power(gap.entsoe),
        start: gap.start,
        eurostat: i18n.power(gap.eurostat),
        end: gap.start - 1,
      }),
    ),
    copy.gapWhy,
  ].join(" ");
}

/** Croatian prose says "u Hrvatskoj"; English the country's name. */
function where(lang: Lang, code: CountryCode, i18n: I18n): string {
  return lang === "hr" ? ENERGY_COPY.hr.generation.inCountry[code] : i18n.country(code);
}

const sourceName = (i18n: I18n, tech: Technology): string => i18n.t(`sourceName_${tech}`).toLowerCase();

/** Krško's whole capacity and Croatia's half, from Slovenia's latest year; null without it. */
function krsko(doc: Installed, i18n: I18n): { whole: string; half: string } | null {
  const mw = doc.countries[KRSKO_HOST]?.at(-1)?.mw.nuclear;
  return mw === undefined ? null : { whole: i18n.power(mw), half: i18n.power(mw * KRSKO_PARTNER_SHARE) };
}

function krskoSentence(doc: Installed, lang: Lang, code: CountryCode, i18n: I18n): string | null {
  if (code !== KRSKO_PARTNER && code !== KRSKO_HOST) return null;
  const figures = krsko(doc, i18n);
  if (!figures) return null;
  const copy = COPY[lang];
  return code === KRSKO_PARTNER
    ? copy.krskoHr(figures.whole, figures.half)
    : copy.krskoSi(figures.whole, figures.half);
}

/** "2021.–2023." for consecutive years (English "2021–2023"), otherwise each year listed. */
function yearSpan(lang: Lang, years: readonly number[]): string {
  const dot = lang === "hr" ? "." : "";
  const first = years[0];
  const last = years.at(-1);
  if (first === undefined || last === undefined) return "";
  if (first === last) return `${String(first)}${dot}`;
  return last - first === years.length - 1
    ? `${String(first)}${dot}–${String(last)}${dot}`
    : years.map((year) => `${String(year)}${dot}`).join(", ");
}

function overlapSentence(overlap: Overlap, lang: Lang, code: CountryCode, i18n: I18n): string | null {
  const other = overlap.countries.find((each) => each !== code);
  if (!overlap.countries.includes(code) || other === undefined) return null;
  const copy = COPY[lang];
  const units =
    overlap.units.length > 1
      ? `${overlap.units.slice(0, -1).join(", ")} ${copy.and} ${overlap.units.at(-1) ?? ""}`
      : (overlap.units[0] ?? "");
  return copy.overlap({
    where: where(lang, code, i18n),
    units,
    mw: i18n.power(overlap.mw),
    tech: sourceName(i18n, overlap.technology),
    other: i18n.country(other),
    years: yearSpan(lang, overlap.years),
  });
}

/** Why ENTSO-E has less of Austria's pumped storage than the map; null once it has nearly all of it. */
function pumpedSentence(doc: Installed, lang: Lang, code: CountryCode, i18n: I18n): string | null {
  const latest = code === "AT" ? installedCountry(doc, code)?.latest : undefined;
  const entsoe = latest?.mw.pumped_storage;
  if (!latest || entsoe === undefined || entsoe > AUSTRIA_PUMPED_MW * (1 - GAP_SHARE)) return null;
  return COPY[lang].pumpedAt(latest.year, i18n.power(entsoe), i18n.power(AUSTRIA_PUMPED_MW));
}

/**
 * What a country's figure shares with another's or lacks against the others (Faza AX): the units two
 * countries both count, and an older latest year. Empty for most countries.
 */
function scopeSentences(doc: Installed, lang: Lang, code: CountryCode, i18n: I18n): string[] {
  const behind = doc.behind.includes(code) ? [COPY[lang].behind(doc.year)] : [];
  const shared = doc.overlaps.flatMap((overlap) => overlapSentence(overlap, lang, code, i18n) ?? []);
  const pumped = pumpedSentence(doc, lang, code, i18n);
  return [...behind, ...shared, ...(pumped ? [pumped] : [])];
}

/** The opening sentence of the section, the answer of its question in the structured data too. */
export function installedLead(doc: Installed, lang: Lang, code: CountryCode): string | null {
  const country = installedCountry(doc, code);
  if (!country) return null;
  const i18n = createI18n(lang);
  const largest = country.sources
    .slice(0, 3)
    .map((source) => `${sourceName(i18n, source.tech)} ${i18n.power(source.mw)}`)
    .join(", ");
  return COPY[lang].lead(
    country.latest.year,
    where(lang, code, i18n),
    i18n.power(country.latest.total),
    largest,
  );
}

function growthSentence(country: InstalledCountry, lang: Lang, i18n: I18n): string | null {
  const { earlier } = country;
  if (!earlier) return null;
  const copy = COPY[lang];
  const items = GROWING.flatMap((tech) => {
    const source = country.sources.find((each) => each.tech === tech);
    if (source?.before == null) return [];
    const name = sourceName(i18n, tech);
    return [
      source.before === 0
        ? copy.fresh(name, i18n.power(source.mw))
        : copy.grew(name, i18n.power(source.before), i18n.power(source.mw)),
    ];
  });
  return items.length === 0 ? null : copy.growth(earlier.year, items.join(", "));
}

function change(lang: Lang, i18n: I18n, now: number, before: number | null): string {
  if (before === null) return "";
  if (before === 0) return COPY[lang].newSource;
  const ratio = now / before - 1;
  const arrow = ratio > 0 ? "▲" : ratio < 0 ? "▼" : "=";
  return `${arrow} ${i18n.percent(Math.abs(ratio))}`;
}

export interface InstalledSection {
  section: Section;
  /** the question and its answer, for the page's FAQ */
  faq: [string, string];
  variable: string;
}

/** The section of a country's generation page; null when the document has nothing for the country. */
export function installedSection(
  doc: Installed,
  lang: Lang,
  code: CountryCode,
  projections: Projections | null = null,
): InstalledSection | null {
  const country = installedCountry(doc, code);
  const lead = installedLead(doc, lang, code);
  if (!country || lead === null) return null;
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  const { latest, earlier } = country;
  const bars = sourceBars(
    country.sources.map((source) => ({
      tech: source.tech,
      name: i18n.technology(source.tech),
      amount: i18n.power(source.mw),
      share: i18n.percent(source.mw / latest.total),
      value: source.mw,
      before: source.before,
      change: change(lang, i18n, source.mw, source.before),
    })),
    { now: copy.atStart(latest.year), before: earlier ? copy.atStart(earlier.year) : "" },
  );
  const columns = country.sources.map((source) => source.tech);
  const years = linkedTable(
    [copy.year, copy.total, ...columns.map((tech) => i18n.technology(tech))],
    country.years.map((each) => [
      e(String(each.year)),
      i18n.power(each.total),
      ...columns.map((tech) => {
        const mw = each.mw[tech];
        return mw === undefined ? "" : i18n.power(mw);
      }),
    ]),
  );
  const paragraphs = [
    lead,
    growthSentence(country, lang, i18n),
    ...scopeSentences(doc, lang, code, i18n),
    gapSentence(doc, projections, lang, code),
    krskoSentence(doc, lang, code, i18n),
  ]
    .filter((text): text is string => text !== null)
    .map((text) => `<p>${e(text)}</p>`)
    .join("");
  return {
    section: {
      heading: copy.heading,
      html: paragraphs + bars + tableBehind(CHART_COPY[lang].table, years) + `<p>${e(copy.note)}</p>`,
    },
    faq: [copy.question(where(lang, code, i18n)), lead],
    variable: copy.variable,
  };
}

/** The tile of the country page; null without the country's figure. */
export function installedFigure(doc: Installed, lang: Lang, code: CountryCode): KeyFigure | null {
  const country = installedCountry(doc, code);
  if (!country) return null;
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  const [value, unit] = splitUnit(i18n.power(country.latest.total));
  const krskoNote =
    code === KRSKO_PARTNER ? copy.figureKrskoHr : code === KRSKO_HOST ? copy.figureKrskoSi : null;
  const note = copy.figureNote(country.latest.year) + (krskoNote ? `, ${krskoNote}` : "");
  return { label: copy.figure, value, unit, note };
}

/** The sentence under the map's capacity on the country page: ENTSO-E's figure, and why the two differ. */
export function installedComparison(
  doc: Installed,
  lang: Lang,
  code: CountryCode,
  projections: Projections | null = null,
): string {
  const country = installedCountry(doc, code);
  if (!country) return "";
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  const krskoText = krskoSentence(doc, lang, code, i18n);
  const gapText = gapSentence(doc, projections, lang, code);
  return `<p>${e(
    [
      copy.compare(country.latest.year, where(lang, code, i18n), i18n.power(country.latest.total)),
      ...scopeSentences(doc, lang, code, i18n),
      copy.whyDifferent,
      ...(gapText ? [gapText] : []),
      ...(krskoText ? [krskoText] : []),
    ].join(" "),
  )}</p>`;
}
