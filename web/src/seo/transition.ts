/**
 * The energy transition page (Faza 20-3): indicators for Croatia from data the site already publishes:
 * the official renewable share that the NECP target is measured by (Eurostat, Faza 28), the renewable share
 * of generation and the carbon intensity of generation (ENTSO-E), installed renewable capacity and closed
 * fossil plants (the time machine's timeline), what is being built (the release's statistics) and free grid
 * capacity (HEP ODS). Every section needs its data; with none of it there is no page. Without Eurostat's
 * share the target is only explained, because it covers all energy, not only electricity.
 */
import { intensity } from "../data/co2";
import { isComplete, series } from "../data/energy";
import {
  EU_AREA,
  latestShare,
  RES_INDICATORS,
  RES_TARGET_2030,
  RES_TARGET_YEAR,
  shareAt,
  type Renewables,
  type Share,
} from "../data/eurostat";
import { countByCategory } from "../data/hep";
import { lagging, standings, type SolarCapita } from "../data/solarCapita";
import { summarize } from "../data/stats";
import type { Timeline } from "../data/timeline";
import { isOneOf, SCOPE_COUNTRIES, TECHNOLOGIES, type Technology } from "../domain";
import { createI18n } from "../i18n";
import { kwhEach, SOLAR_PICTURE } from "../share/solarCapitaCard";
import { LANGS, type Lang } from "../state/url";
import { SOURCE_TERMS } from "./license";
import {
  CHART_COPY,
  keyFigures,
  rankBars,
  roundUp,
  shareColumns,
  targetColumns,
  splitUnit,
  tableBehind,
  valueColumns,
  type KeyFigure,
} from "./charts";
import { lastComplete, RENEWABLE, yearRows } from "./energyPages";
import {
  croatiaCrumb,
  homeCrumb,
  latestDate,
  mapLink,
  PATHS,
  publisher,
  type Section,
  type SiteData,
  type StaticPage,
} from "./site";
import { anchor, counted, escapeHtml as e, linkedTable, list, stationsOf } from "./markup";
import { monthName, shortMonth } from "./reportCopy";
import { geothermalLinks } from "./geothermal";
import { reportLinks } from "./report";
import { TRANSITION_COPY, TRANSITION_TOPICS, type TransitionTopic } from "./transitionCopy";
import { ogImage } from "./ogImages";

const FOSSIL: readonly Technology[] = ["coal", "lignite", "gas", "oil"];
export { RES_TARGET_2030 };
const OFFICIAL_YEARS = 10;
const CAPACITY_YEARS = [1960, 1970, 1980, 1990, 2000, 2010, 2015, 2020];
const SHARE_YEARS = 10;
const CO2_MONTHS = 12;

const other = (lang: Lang): Lang => (lang === "hr" ? "en" : "hr");
/** A table row for `linkedTable` (at least one cell). */
type Row = [string, ...string[]];

/** Whether the release has enough for the page (generation, the timeline or Eurostat's share for Croatia). */
export function hasTransition(site: SiteData): boolean {
  return (
    Boolean(site.energy?.countries.HR) ||
    Boolean(site.timeline?.series.HR) ||
    Boolean(site.renewables && latestShare(site.renewables, "HR", "REN"))
  );
}

/** The link to the page for other pages; empty when there is no page. */
export const transitionLinks = (site: SiteData, lang: Lang): string[] =>
  hasTransition(site) ? [`<a href="${PATHS[lang].transition}">${e(TRANSITION_COPY[lang].linkText)}</a>`] : [];

/** Monthly carbon intensity of Croatia's generation, complete months only, oldest first. */
export function monthlyIntensity(site: SiteData): { month: string; value: number }[] {
  if (!site.energy?.countries.HR) return [];
  const data = series(site.energy, "HR", "month");
  return data.periods.flatMap((month, index) => {
    if (!isComplete(data.coverage, index)) return [];
    const parts = TECHNOLOGIES.map((tech) => [tech, data.generation[tech]?.[index] ?? 0] as const);
    const value = intensity(parts);
    return value === null ? [] : [{ month, value }];
  });
}

/** Installed renewable capacity by year from the timeline: hydro, wind, solar, other renewables. */
export function renewableCapacity(
  timeline: Timeline,
  year: number,
): { hydro: number; wind: number; solar: number; other: number } {
  const index = year - timeline.firstYear;
  const at = (tech: string): number => timeline.series.HR?.[tech]?.[index] ?? 0;
  const otherMw = RENEWABLE.filter((t) => t !== "hydro" && t !== "wind" && t !== "solar").reduce(
    (s, t) => s + at(t),
    0,
  );
  return { hydro: at("hydro"), wind: at("wind"), solar: at("solar"), other: otherMw };
}

/** Eurostat's share, percent → "34,1 %"; a flag, or the year of an earlier value, in brackets. */
function shareCell(lang: Lang, share: Share | null, year: number): string {
  if (!share) return "";
  const i18n = createI18n(lang);
  const notes = [
    share.flag,
    share.year === year ? null : TRANSITION_COPY[lang].compare.earlier(String(share.year)),
  ];
  const shown = notes.filter((note): note is string => Boolean(note));
  const value = i18n.percent(share.value / 100);
  return shown.length > 0 ? `${value} (${shown.join("; ")})` : value;
}

/** "p – privremeno, b – prekid vremenske serije" for the flags among `shares`, or nothing. */
function flagLegend(doc: Renewables, lang: Lang, shares: (Share | null)[]): string {
  const copy = TRANSITION_COPY[lang].official;
  const used = [...new Set(shares.flatMap((share) => (share?.flag ? [share.flag] : [])))].sort();
  if (used.length === 0) return "";
  const words = used.map((flag) => {
    const word =
      lang === "en"
        ? (doc.flagLabels[flag] ?? copy.flagWords[flag])
        : (copy.flagWords[flag] ?? doc.flagLabels[flag]);
    return `${flag} – ${word ?? flag}`;
  });
  return `<p>${e(copy.flags(words.join(", ")))}</p>`;
}

/** Croatia's official share against the target, as the page opens with it, and what a flag on it means. */
export function officialFinding(doc: Renewables, lang: Lang): string | null {
  const latest = latestShare(doc, "HR", "REN");
  if (!latest) return null;
  const i18n = createI18n(lang);
  const lead = TRANSITION_COPY[lang].leadOfficial(
    String(latest.year),
    i18n.percent(latest.value / 100),
    i18n.percent(RES_TARGET_2030 / 100),
  );
  return `<p>${e(lead)}</p>${flagLegend(doc, lang, [latest])}`;
}

/**
 * Eurostat's official share: the lead sentence, Croatia over the last years against the 2030 target, and the
 * region in Croatia's latest year. Null without Croatia's overall share.
 */
export function officialSections(
  doc: Renewables,
  lang: Lang,
): { lead: string; picture: string; sections: Section[]; year: number } | null {
  const latest = latestShare(doc, "HR", "REN");
  if (!latest) return null;
  const copy = TRANSITION_COPY[lang];
  const i18n = createI18n(lang);
  const pct = (value: number): string => i18n.percent(value / 100);
  const year = latest.year;
  const target = pct(RES_TARGET_2030);
  // the gap is taken from the share as shown (one decimal), so "42,5 %" never sits next to "0 points short"
  const shown = Math.round(latest.value * 10) / 10;
  const gap = Math.round((RES_TARGET_2030 - shown) * 10) / 10;
  const eu = shareAt(doc, EU_AREA, "REN", year);
  const opening = [
    copy.official.sentence(String(year), pct(latest.value), eu ? pct(eu.value) : null),
    gap >= 0.1
      ? copy.official.gap(target, counted(lang, gap, copy.official.points, 1))
      : copy.official.reached(target),
  ].join(" ");

  const updated = doc.updated ? copy.official.updated(i18n.date(doc.updated)) : "";
  const tail = ` (CC BY 4.0)${updated}`;
  const source =
    `<p>${e(copy.official.source)} <a href="${e(doc.sourceUrl)}">Eurostat, ${e(doc.dataset)}</a>` +
    `${e(tail)}${tail.endsWith(".") ? "" : "."}</p>`;

  const years = doc.years.filter((y) => shareAt(doc, "HR", "REN", y) !== null).slice(-OFFICIAL_YEARS);
  const history = years.map((y) => RES_INDICATORS.map((indicator) => shareAt(doc, "HR", indicator, y)));
  const historyRows = years.map((y, i): Row => [
    String(y),
    ...(history[i] ?? []).map((share) => shareCell(lang, share, y)),
  ]);

  /** the map's countries, linked to their pages, then the EU; each with its four shares */
  const named: { code: string; label: string; name: string }[] = [
    ...SCOPE_COUNTRIES.map((code) => ({
      code,
      label: i18n.country(code),
      name: `<a href="${PATHS[lang].country(code.toLowerCase())}">${e(i18n.country(code))}</a>`,
    })),
    { code: EU_AREA, label: copy.compare.eu, name: e(copy.compare.eu) },
  ];
  const areas = named.map((area) => ({
    ...area,
    shares: RES_INDICATORS.map((indicator) => latestShare(doc, area.code, indicator, year)),
  }));
  const present = areas.filter((area) => area.shares.some((share) => share !== null));
  const countries = present
    .filter((area) => area.code !== EU_AREA)
    .sort((a, b) => (b.shares[0]?.value ?? -1) - (a.shares[0]?.value ?? -1));
  const compared = [...countries, ...present.filter((area) => area.code === EU_AREA)];
  const missing = areas.filter((area) => !present.includes(area)).map((area) => area.label);
  const c = copy.official.columns;
  const k = copy.compare.columns;
  const tableWord = CHART_COPY[lang].table;
  // the picture that opens the page: the same years as the table, every year in its place, and the target
  const firstYear = years[0] ?? year;
  const measured = Array.from({ length: year - firstYear + 1 }, (_, index) => ({
    year: firstYear + index,
    value: shareAt(doc, "HR", "REN", firstYear + index)?.value ?? null,
  }));
  const p = copy.path;
  const points = (value: number): string => counted(lang, value, copy.official.points, 1);
  const before = Math.round((measured[0]?.value ?? 0) * 10) / 10;
  const change = Math.round((shown - before) * 10) / 10;
  const left = RES_TARGET_YEAR - year;
  const said = [
    ...(measured.length > 1
      ? [
          p.since(
            String(year),
            pct(latest.value),
            String(firstYear),
            change === 0 ? null : { size: points(Math.abs(change)), more: change > 0 },
          ),
        ]
      : []),
    p.scope,
    ...(gap >= 0.1 && left > 0
      ? [p.pace(points(Math.round((gap / left) * 10) / 10), `${i18n.number(gap, 1)} : ${String(left)}`)]
      : []),
  ];
  const picture =
    `<section class="goal"><h2>${e(gap >= 0.1 ? p.short(target, points(gap)) : p.reached(target))}</h2>` +
    `<p>${e(said.join(" "))}</p>` +
    targetColumns(
      measured,
      { year: RES_TARGET_YEAR, value: RES_TARGET_2030 },
      {
        target: p.line(target),
        latest: pct(latest.value),
        gap: gap >= 0.1 ? p.gap(i18n.number(gap, 1)) : null,
      },
    ) +
    `<p class="from">Eurostat. <a href="#${anchor(copy.official.heading)}">${e(p.sourceLink)}</a></p></section>`;
  const ranking = rankBars(
    compared
      .filter((area) => area.shares[0] != null)
      .map((area) => ({
        name: area.name,
        value: (area.shares[0]?.value ?? 0) / 100,
        text: pct(area.shares[0]?.value ?? 0),
        detail:
          area.shares[0] && area.shares[0].year !== year
            ? copy.compare.earlier(String(area.shares[0].year))
            : "",
        own: area.code === "HR",
      })),
  );

  return {
    year,
    picture,
    lead: copy.leadOfficial(String(year), pct(latest.value), target),
    sections: [
      {
        heading: copy.official.heading,
        html:
          `<p>${e(opening)}</p>` +
          tableBehind(tableWord, linkedTable([c[0], c[1], c[2], c[3], c[4]], historyRows)) +
          flagLegend(doc, lang, history.flat()) +
          `<p>${e(copy.official.electricity)}</p>` +
          source,
      },
      {
        heading: copy.compare.heading(String(year)),
        html:
          ranking +
          tableBehind(
            tableWord,
            linkedTable(
              [k[0], k[1], k[2], k[3], k[4]],
              compared.map((area): Row => [
                area.name,
                ...area.shares.map((share) => shareCell(lang, share, year)),
              ]),
            ),
          ) +
          flagLegend(
            doc,
            lang,
            compared.flatMap((area) => area.shares),
          ) +
          `<p>${e(copy.compare.note(String(year)))}</p>` +
          (missing.length > 0 ? `<p>${e(copy.compare.missing(missing.join(", ")))}</p>` : "") +
          source,
      },
    ],
  };
}

/**
 * A country's solar electricity per inhabitant as one sentence for its own page, with a link to the
 * comparison on the transition page; empty when the country is not compared or the page does not exist.
 */
export function solarCapitaSentence(site: SiteData, lang: Lang, country: string): string {
  const doc = site.solarCapita;
  if (!doc || !hasTransition(site)) return "";
  const copy = TRANSITION_COPY[lang].solarCapita;
  const i18n = createI18n(lang);
  const gwh = (value: number): string => i18n.number(value, value < 100 ? 1 : 0);
  const row = standings(doc).find((each) => each.country === country);
  const late = row ? undefined : lagging(doc).find((each) => each.country === country);
  const sentence = row
    ? copy.country(
        String(row.year),
        gwh(row.gwh),
        kwhEach(row.kwhPerPerson, i18n),
        String(row.place),
        String(row.of),
      )
    : late
      ? copy.countryBehind(String(late.year), gwh(late.gwh), kwhEach(late.kwhPerPerson, i18n))
      : null;
  if (sentence === null) return "";
  return `<p>${e(sentence)} <a href="${e(PATHS[lang].transition)}">${e(copy.link)}</a>.</p>`;
}

/**
 * Solar electricity per inhabitant: Croatia's sentence, the map's countries in the year they share, and
 * what the figure is. Null when Croatia is not among them.
 */
export function solarCapitaSection(doc: SolarCapita, lang: Lang): StaticPage["sections"][number] | null {
  const copy = TRANSITION_COPY[lang].solarCapita;
  const i18n = createI18n(lang);
  const rows = standings(doc);
  const home = rows.find((row) => row.country === "HR");
  const first = rows[0];
  if (!home || !first) return null;
  const gwh = (value: number): string => i18n.number(value, value < 100 ? 1 : 0);
  const sentences = [
    copy.sentence(
      String(home.year),
      gwh(home.gwh),
      kwhEach(home.kwhPerPerson, i18n),
      String(home.place),
      String(home.of),
    ),
    home.place === 1
      ? copy.first
      : copy.behind(
          i18n.country(first.country),
          kwhEach(first.kwhPerPerson, i18n),
          i18n.number(first.kwhPerPerson / home.kwhPerPerson, 1),
        ),
    ...(home.previous
      ? [copy.before(String(home.previous.year), kwhEach(home.previous.kwhPerPerson, i18n))]
      : []),
  ];
  const flagged = (text: string, flags: string[]): string =>
    flags.length > 0 ? `${text} (${flags.join(", ")})` : text;
  const late = lagging(doc);
  const used = [...new Set([...rows, ...late].flatMap((row) => row.flags))].sort();
  const words = TRANSITION_COPY[lang].official;
  const legend = used.map((flag) => {
    const word =
      lang === "en"
        ? (doc.flagLabels[flag] ?? words.flagWords[flag])
        : (words.flagWords[flag] ?? doc.flagLabels[flag]);
    return `${flag} – ${word ?? flag}`;
  });
  const sources = [doc.generation, doc.population]
    .map((each) => `<a href="${e(each.url)}">Eurostat, ${e(each.dataset)}</a>`)
    .join("; ");
  return {
    heading: copy.heading,
    html:
      `<p>${e(sentences.join(" "))}</p>` +
      linkedTable(
        [copy.columns[0], copy.columns[1], copy.columns[2], copy.columns[3]],
        [
          ...rows.map((row): Row => [
            e(i18n.country(row.country)),
            kwhEach(row.kwhPerPerson, i18n),
            gwh(row.gwh),
            flagged(i18n.number(Math.round(row.people)), row.flags),
          ]),
          ...late.map((row): Row => [
            e(copy.lagging(i18n.country(row.country), String(row.year))),
            kwhEach(row.kwhPerPerson, i18n),
            gwh(row.gwh),
            flagged(i18n.number(Math.round(row.people)), row.flags),
          ]),
        ],
      ) +
      `<p>${e(copy.note(String(doc.year)))}${late.length > 0 ? ` ${e(copy.laggingNote)}` : ""} ${sources}.</p>` +
      (legend.length > 0 ? `<p>${e(words.flags(legend.join(", ")))}</p>` : "") +
      `<p><a href="${e(mapLink(lang, { pic: SOLAR_PICTURE }))}">${e(copy.picture)}</a></p>`,
  };
}

/** The tiles of the transition page (Faza 54-3), under its picture: each opens a section further down. */
const TRANSITION_FIGURES = {
  hr: {
    electricity: "Obnovljivi u proizvodnji struje",
    against: (year: string) => `prema ${year}.`,
    points: "p. b.",
    co2: "CO₂ intenzitet struje",
    capacity: "Snaga obnovljivih izvora",
  },
  en: {
    electricity: "Renewables in electricity",
    against: (year: string) => `vs ${year}`,
    points: "pp",
    co2: "Carbon intensity of electricity",
    capacity: "Renewable capacity",
  },
} as const;

function transitionPage(site: SiteData, lang: Lang): StaticPage | null {
  if (!hasTransition(site)) return null;
  const copy = TRANSITION_COPY[lang];
  const i18n = createI18n(lang);
  const tableWord = CHART_COPY[lang].table;
  const words = TRANSITION_FIGURES[lang];
  const tiles: KeyFigure[] = [];
  const official = site.renewables ? officialSections(site.renewables, lang) : null;
  // what the page shows: its description and its data set name only that (Faza 58-B)
  const covered = new Set<TransitionTopic>(official ? ["official"] : []);
  const sections: StaticPage["sections"] = [...(official?.sections ?? [])];
  // the page opens with one sentence, the first it has; the others open their own sections
  const lead: string[] = official ? [official.lead] : [];
  const opens = (sentence: string): string => {
    if (lead.length > 0) return `<p>${e(sentence)}</p>`;
    lead.push(sentence);
    return "";
  };
  let shareOpening = "";

  // renewable share of generation
  const rows = site.energy ? (yearRows(site.energy, "HR") ?? []) : [];
  const complete = rows.filter((row) => row.complete && row.share !== null && row.total !== null);
  const last = lastComplete(rows);
  if (last?.share != null) {
    const prev = complete.filter((row) => row.year < last.year).at(-1);
    shareOpening = opens(
      prev?.share != null
        ? copy.leadShare(last.year, i18n.percent(last.share), prev.year, i18n.percent(prev.share))
        : copy.leadShareOnly(last.year, i18n.percent(last.share)),
    );
    const points = prev?.share != null ? (last.share - prev.share) * 100 : null;
    tiles.push({
      label: words.electricity,
      value: i18n.number(last.share * 100, 1),
      unit: "%",
      note: last.year,
      ...(points === null || !prev
        ? {}
        : {
            change: {
              value: points,
              text: `${i18n.number(Math.abs(points), 1)} ${words.points}`,
              against: words.against(prev.year),
              rise: "good" as const,
            },
          }),
    });
  }
  if (complete.length > 0) {
    covered.add("share");
    const c = copy.share.columns;
    const shown = complete.slice(-SHARE_YEARS);
    sections.push({
      heading: copy.share.heading,
      html:
        shareOpening +
        shareColumns(
          shown.map((y, index) => ({
            label: y.year,
            minor: (shown.length - 1 - index) % 2 !== 0,
            value: y.share,
            ...(index === shown.length - 1 ? { mark: "now" as const } : {}),
          })),
          "",
          i18n,
        ) +
        tableBehind(
          tableWord,
          linkedTable(
            [c[0], c[1], c[2], c[3]],
            shown.map((y): Row => [
              y.year,
              i18n.energy(y.total ?? 0),
              i18n.energy(y.renewable ?? 0),
              y.share === null ? "" : i18n.percent(y.share),
            ]),
          ),
        ) +
        `<p>${e(copy.share.note)}</p>`,
    });
  }

  // carbon intensity of generation
  const months = monthlyIntensity(site);
  const lastMonth = months.at(-1);
  if (lastMonth) {
    covered.add("co2");
    const co2Opening = opens(
      copy.leadCo2(monthName(lang, lastMonth.month), i18n.number(Math.round(lastMonth.value))),
    );
    tiles.push({
      label: words.co2,
      value: i18n.number(Math.round(lastMonth.value)),
      unit: "g/kWh",
      note: monthName(lang, lastMonth.month),
    });
    const shown = months.slice(-CO2_MONTHS);
    const top = roundUp(Math.max(...shown.map((m) => m.value)));
    sections.push({
      heading: copy.co2.heading,
      html:
        co2Opening +
        valueColumns(
          shown.map((m, index) => ({
            label: (shown.length - 1 - index) % 3 === 0 ? shortMonth(lang, m.month) : "",
            minor: (shown.length - 1 - index) % 6 !== 0,
            value: m.value,
            ...(index === shown.length - 1 ? { mark: "now" as const } : {}),
          })),
          top,
          [`${i18n.number(top)} g/kWh`, i18n.number(top / 2), "0"],
          "",
          "neutral",
        ) +
        tableBehind(
          tableWord,
          linkedTable(
            [copy.co2.columns[0], copy.co2.columns[1]],
            shown.map((m): Row => [monthName(lang, m.month), i18n.number(Math.round(m.value))]),
          ),
        ) +
        `<p>${e(copy.co2.note)}</p>`,
    });
  }

  // solar electricity per inhabitant against the region (Eurostat, a calculation)
  const solar = site.solarCapita ? solarCapitaSection(site.solarCapita, lang) : null;
  if (solar) sections.push(solar);

  const summary = summarize(site.stats, "HR", SCOPE_COUNTRIES);
  const operatingRenewables = summary.technologies
    .filter((t) => isOneOf(RENEWABLE, t.technology))
    .reduce((sum, t) => sum + t.operatingMw, 0);

  // installed renewable capacity, and closed fossil plants (timeline)
  const timeline = site.timeline;
  if (timeline?.series.HR) {
    covered.add("capacity");
    const years = [
      ...CAPACITY_YEARS.filter((y) => y >= timeline.firstYear && y < timeline.lastYear),
      timeline.lastYear,
    ];
    const table = years.map((year) => {
      const mw = renewableCapacity(timeline, year);
      const total = mw.hydro + mw.wind + mw.solar + mw.other;
      return { year, mw, total };
    });
    const now = table.at(-1);
    // today's figure counts the plants without a year too, as "what is being built" below does; the years cannot
    const running = Math.max(operatingRenewables, now?.total ?? 0);
    let capacityOpening = "";
    if (now && running > 0) {
      capacityOpening = opens(copy.leadCapacity(String(now.year), i18n.power(running)));
      const [capacity, unit] = splitUnit(i18n.power(running));
      tiles.push({ label: words.capacity, value: capacity, unit, note: String(now.year) });
    }
    const less = now !== undefined && i18n.power(now.total) !== i18n.power(running);
    const c = copy.capacity.columns;
    sections.push({
      heading: copy.capacity.heading,
      html:
        capacityOpening +
        linkedTable(
          [c[0], c[1], c[2], c[3], c[4], c[5]],
          table.map(({ year, mw, total }): Row => [
            String(year),
            i18n.power(mw.hydro),
            i18n.power(mw.wind),
            i18n.power(mw.solar),
            i18n.power(mw.other),
            i18n.power(total),
          ]),
        ) +
        `<p>${e(copy.capacity.note(i18n.number(timeline.undated.HR?.plants ?? 0), less ? i18n.power(running) : null))}</p>`,
    });
    const closed = timeline.retired
      .filter((p) => p.country === "HR" && isOneOf(FOSSIL, p.technology))
      .sort((a, b) => b.retiredYear - a.retiredYear || b.capacityMw - a.capacityMw);
    if (closed.length > 0) {
      sections.push({
        heading: copy.closed.heading,
        html: list(
          closed.map((p) =>
            e(copy.closed.item(p.name, p.commissioningYear, p.retiredYear, i18n.power(p.capacityMw))),
          ),
        ),
      });
    }
  }

  // what is being built (the release's statistics)
  if (summary.pipelineMw > 0) {
    covered.add("pipeline");
    const renewable = summary.technologies
      .filter((t) => isOneOf(RENEWABLE, t.technology))
      .reduce((s, t) => s + t.pipelineMw, 0);
    const c = copy.pipeline.columns;
    sections.push({
      heading: copy.pipeline.heading,
      html:
        `<p>${e(copy.pipeline.sentence(i18n.power(summary.constructionMw), i18n.power(summary.plannedMw), i18n.percent(renewable / summary.pipelineMw)))}${summary.plannedMw > 0 ? ` ${e(i18n.t("plannedNote"))}` : ""}</p>` +
        linkedTable(
          [c[0], c[1], c[2], c[3]],
          summary.technologies
            .filter((t) => t.pipelineMw > 0)
            .sort((a, b) => b.pipelineMw - a.pipelineMw)
            .map((t): Row => [
              e(i18n.technology(t.technology)),
              i18n.power(t.operatingMw),
              i18n.power(t.constructionMw),
              i18n.power(t.plannedMw),
            ]),
        ),
    });
  }

  // free grid capacity (HEP ODS)
  if (site.capacity) {
    const counts = countByCategory(site.capacity.stations, "existing");
    const total = counts.none + counts.A + counts.B + counts.C + counts.D;
    if (total > 0) {
      covered.add("grid");
      sections.push({
        heading: copy.grid.heading,
        html:
          `<p>${e(copy.grid.sentence(i18n.number(total - counts.none), stationsOf(lang, total), i18n.date(site.capacity.dataDate)))}</p>` +
          list([`<a href="${PATHS[lang].capacity}">${e(copy.grid.link)}</a>`]),
      });
    }
  }

  // with Eurostat's share the target is told where it is measured; without it, it is only explained
  if (!official) sections.push({ heading: copy.target.heading, html: `<p>${e(copy.target.text)}</p>` });
  const more = [...reportLinks(site, lang, { latest: true }), ...geothermalLinks(site, lang)];
  if (more.length > 0) sections.push({ heading: copy.more, html: list(more) });
  const method = [...copy.method.items, ...(official ? [copy.method.official] : [])];
  sections.push({ heading: copy.method.heading, html: list(method.map((item) => e(item))) });

  const path = PATHS[lang].transition;
  const topics = TRANSITION_TOPICS.filter((topic) => covered.has(topic));
  const description = copy.describe(topics.map((topic) => copy.topics[topic]));
  const fromGrid = covered.has("capacity") || covered.has("pipeline");
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].transition,
    title: copy.title,
    description,
    heading: copy.heading,
    lead: lead.map((sentence) => `<p>${e(sentence)}</p>`).join(""),
    figures: `${official?.picture ?? ""}${keyFigures(tiles, CHART_COPY[lang].figures, true)}`,
    sections,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title,
        description,
        inLanguage: lang,
        isAccessibleForFree: true,
        spatialCoverage: { "@type": "Place", name: i18n.country("HR") },
        variableMeasured: topics
          .map((topic) => copy.variables[topic])
          .map((name) => ({
            "@type": "PropertyValue",
            name,
          })),
        isBasedOn: [
          ...(official && site.renewables ? [site.renewables.sourceUrl] : []),
          ...(solar && site.solarCapita
            ? [site.solarCapita.generation.url, site.solarCapita.population.url]
            : []),
          ...(covered.has("share") || covered.has("co2") ? ["https://transparency.entsoe.eu/"] : []),
          ...(fromGrid ? ["https://www.openstreetmap.org/", "https://globalenergymonitor.org/"] : []),
          ...(covered.has("grid") ? ["https://kapaciteti.hep.hr/"] : []),
        ],
        // Eurostat and Global Energy Monitor: CC BY 4.0; OpenStreetMap: ODbL
        license: [
          ...(covered.has("share") || covered.has("co2") ? [SOURCE_TERMS.entsoe] : []),
          ...(fromGrid ? [SOURCE_TERMS.osm] : []),
          ...(fromGrid || official || solar ? [SOURCE_TERMS.ccBy] : []),
          ...(covered.has("grid") ? [SOURCE_TERMS.hepOds] : []),
        ],
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
    ],
    lastModified: latestDate(
      [
        site.current.createdAt,
        site.energyUpdatedAt,
        site.capacity?.publishedAt,
        site.renewables?.retrievedAt,
        site.solarCapita?.retrievedAt,
      ],
      site.current.createdAt,
    ),
    image: ogImage("transition", lang),
    breadcrumbs: [homeCrumb(lang), croatiaCrumb(lang)],
  };
}

/** The page in both languages, when the release has the data. */
export function transitionPages(site: SiteData): StaticPage[] {
  return LANGS.flatMap((lang) => {
    const page = transitionPage(site, lang);
    return page ? [page] : [];
  });
}
