/**
 * Country pages, their topic hubs and the largest plants (Faza 26 split from pages.ts).
 */
import { type SearchHit, toHit } from "../data/search";
import { emptyTotal, phasesText, summarize, type CountrySummary, type TechnologyTotal } from "../data/stats";
import {
  type CountryCode,
  isOneOf,
  SCOPE_COUNTRIES,
  type Status,
  TECHNOLOGIES,
  type Technology,
} from "../domain";
import { createI18n, type I18n } from "../i18n";
import type { Lang } from "../state/url";
import { displayName, hubKeyOf, pageWorthy } from "./assetPages";
import { COPY, type HubKey, type PlantFigures } from "./copy";
import { counted, definitions, e, type Forms, linkedTable, list, stationsOf, table } from "./markup";
import {
  CHART_COPY,
  keyFigures,
  mixBar,
  rankBars,
  sourceBars,
  splitUnit,
  tableBehind,
  type KeyFigure,
} from "./charts";
import { API_PATHS } from "./paths";
import {
  absolute,
  assetSlug,
  home,
  HUB_KEYS,
  HUB_ROWS,
  LARGEST_PIPELINE_ROWS,
  LARGEST_ROWS,
  mapLink,
  other,
  PATHS,
  publisher,
  type Section,
  snapshotDay,
  type SiteData,
  type StaticPage,
} from "./site";
import { solarCapitaSentence, transitionLinks } from "./transition";
import { geothermalSentence } from "./geothermal";
import { krskoCountryLead } from "./krsko";
import { KRSKO_ID } from "../data/krsko";
import { gasLinks } from "./gasPages";
import { tradeLinks } from "./tradePages";
import { energyLinks } from "./energyPages";
import { projectionLinks } from "./projectionPages";
import { oilLinks } from "./oilPages";
import { chargerLinks } from "./chargerPages";
import { countiesLinks } from "./countyPages";
import { motorwayLinks } from "./motorwayPages";
import { promiseLinks } from "./promisePages";
import { unionLinks } from "./unionPages";
import { installedComparison, installedFigure } from "./installed";
import { kosovoNote } from "./kosovo";
import { statusOf } from "./records";
import { DATASET_LICENSE } from "./license";
import { mapPicture, type PictureDot } from "./mapPicture";

const COUNTRY_FIGURES = {
  hr: {
    operating: "Snaga u pogonu",
    lines: "Dalekovodi u pogonu",
    plants: "Elektrane u pogonu",
    substations: "Trafostanice",
    floor: "zbroj upisanog u izvorima",
    planned: "u izgradnji i planirano",
    plantForms: ["elektrana", "elektrane", "elektrana"] as Forms,
  },
  en: {
    operating: "Operating capacity",
    lines: "Lines in operation",
    plants: "Plants in operation",
    substations: "Substations",
    floor: "the sum of what the sources list",
    planned: "under construction and planned",
    plantForms: ["plant", "plants", "plants"] as Forms,
  },
} as const;

/** The Krško plant's page, when this build publishes one (a moved or dropped record has none). */
function krskoPath(site: SiteData, lang: Lang): string | null {
  const row = site.index.rows.find((each) => each[0] === KRSKO_ID);
  const hit = row ? toHit(row) : null;
  return hit && pageWorthy(hit) ? PATHS[lang].asset(assetSlug(hit.id)) : null;
}

export function countryPage(site: SiteData, lang: Lang, code: CountryCode, hubs: CountryHubs): StaticPage {
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const name = i18n.country(code);
  const summary = summarize(site.stats, code, SCOPE_COUNTRIES);
  // the sentence pairs the count with the operating capacity, so it counts operating plants only (Faza 31)
  const plantCount = summary.technologies.reduce((sum, row) => sum + row.operatingPlants, 0);
  const plants = i18n.number(plantCount);
  const totalKm = summary.lineKm.reduce((sum, row) => sum + row.km, 0);
  const operating = i18n.power(summary.operatingMw);
  const labels = copy.labels;
  const path = PATHS[lang].country(code.toLowerCase());
  const words = COUNTRY_FIGURES[lang];
  const chartWords = CHART_COPY[lang];
  // Faza 54-3: the page's own figures as tiles, the tables as charts with the tables behind a click
  const [operatingValue, operatingUnit] = splitUnit(operating);
  const [kmValue, kmUnit] = splitUnit(i18n.km(totalKm));
  const description = copy.country.description(name, {
    operating:
      summary.operatingMw > 0 ? `${operating} (${counted(lang, plantCount, words.plantForms)})` : null,
    lineKm: totalKm > 0 ? i18n.km(totalKm) : null,
    substations: summary.substations > 0 ? stationsOf(lang, summary.substations) : null,
  });
  const entsoe = site.installed ? installedFigure(site.installed, lang, code) : null;
  const figures = keyFigures(
    [
      { label: words.operating, value: operatingValue, unit: operatingUnit, note: words.floor },
      { label: words.lines, value: kmValue, unit: kmUnit },
      { label: words.plants, value: plants, unit: "" },
      { label: words.substations, value: i18n.number(summary.substations), unit: "" },
      ...(entsoe ? [entsoe] : []),
    ],
    chartWords.figures,
  );
  const techRows = summary.technologies.filter((row) => row.operatingMw > 0 || row.pipelineMw > 0);
  const capacityChart =
    summary.operatingMw > 0
      ? mixBar(techRows.map((row) => ({ tech: row.technology, value: row.operatingMw }))) +
        sourceBars(
          techRows.map((row) => ({
            tech: row.technology,
            name: i18n.technology(row.technology),
            amount:
              row.operatingMw === 0 && row.operatingPlants > 0
                ? labels.notStated
                : i18n.power(row.operatingMw),
            share: row.operatingMw > 0 ? i18n.percent(row.operatingMw / summary.operatingMw) : "",
            value: row.operatingMw,
            before: row.pipelineMw,
            change: counted(lang, row.operatingPlants, words.plantForms),
          })),
          { now: labels.operating, before: words.planned },
        )
      : "";
  // a chart with its table behind a click, or the table alone when there is nothing to draw
  const behind = (chart: string, tableHtml: string): string =>
    chart ? chart + tableBehind(chartWords.table, tableHtml) : tableHtml;
  const linesChart =
    totalKm > 0
      ? rankBars(
          summary.lineKm.map((row) => ({
            name: e(i18n.voltage(row.voltage)),
            value: row.km / totalKm,
            text: i18n.km(row.km),
            detail: i18n.percent(row.km / totalKm),
          })),
        )
      : "";
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].country(code.toLowerCase()),
    title: copy.country.title(name),
    description,
    heading: copy.country.heading(name),
    lead:
      `<p>${e(copy.country.intro(name, operating, plants, i18n.km(totalKm)))}</p>` +
      solarCapitaSentence(site, lang, code) +
      geothermalSentence(site, lang, code) +
      krskoCountryLead(lang, code, krskoPath(site, lang)) +
      kosovoNote(lang, code),
    figures,
    sections: [
      {
        heading: copy.country.capacityHeading,
        // a country the stats do not cover yet: a sentence, not a table of headers alone (Faza 58-A)
        html:
          (summary.technologies.length === 0
            ? `<p>${e(copy.country.noPlants)}</p>`
            : behind(
                capacityChart,
                table(
                  [
                    labels.technology,
                    labels.operating,
                    i18n.t("status_construction"),
                    i18n.t("status_planned"),
                    words.plants,
                  ],
                  summary.technologies.map((row) => [
                    i18n.technology(row.technology),
                    // plants are there but none has a figure in the sources: "0 MW" would read as "no wind power"
                    row.operatingMw === 0 && row.operatingPlants > 0
                      ? labels.notStated
                      : i18n.power(row.operatingMw),
                    i18n.power(row.constructionMw),
                    i18n.power(row.plannedMw),
                    // operating plants, next to the operating capacity (Faza V-2: all statuses read as running)
                    i18n.number(row.operatingPlants),
                  ]),
                ),
              )) +
          pipelineSentence(summary, i18n) +
          (site.installed ? installedComparison(site.installed, lang, code, site.projections ?? null) : ""),
      },
      {
        heading: copy.country.linesHeading,
        html:
          (summary.lineKm.length === 0
            ? `<p>${e(copy.country.noLines)}</p>`
            : behind(
                linesChart,
                table(
                  [labels.voltage, labels.km],
                  summary.lineKm.map((row) => [i18n.voltage(row.voltage), i18n.km(row.km)]),
                ),
              )) +
          definitions([
            [labels.substations, e(i18n.number(summary.substations))],
            [labels.datacenters, e(i18n.number(summary.datacenters.count))],
          ]),
      },
      {
        heading: copy.nav.map,
        html:
          (site.outlines
            ? mapPicture(site.outlines, code, [...hubs.values()].flat().flatMap(plantDot), {
                label: PICTURE_LABEL[lang](copy.hub.inCountry[code]),
                lang,
              })
            : "") + `<p><a href="${e(mapLink(lang, { c: code }))}">${e(copy.country.openMap)}</a></p>`,
      },
      ...([
        ...energyLinks(site, lang, code),
        ...tradeLinks(site, lang, code),
        ...projectionLinks(site, lang, code),
        ...unionLinks(site, lang, code),
        ...promiseLinks(site, lang, code),
        ...(code === "HR"
          ? [
              ...transitionLinks(site, lang),
              ...gasLinks(site, lang),
              ...oilLinks(site, lang),
              ...countiesLinks(site, lang),
              ...chargerLinks(site, lang),
              ...motorwayLinks(site, lang),
            ]
          : []),
      ].length > 0
        ? [
            {
              heading: copy.country.energyHeading,
              html: list([
                ...energyLinks(site, lang, code),
                ...tradeLinks(site, lang, code),
                ...projectionLinks(site, lang, code),
                ...unionLinks(site, lang, code),
                ...promiseLinks(site, lang, code),
                ...(code === "HR"
                  ? [
                      ...transitionLinks(site, lang),
                      ...gasLinks(site, lang),
                      ...oilLinks(site, lang),
                      ...countiesLinks(site, lang),
                      ...chargerLinks(site, lang),
                      ...motorwayLinks(site, lang),
                    ]
                  : []),
              ]),
            },
          ]
        : []),
      ...(hubs.size > 0
        ? [
            {
              heading: copy.hub.sectionHeading,
              html: list(
                [...hubs].map(
                  ([key, hits]) =>
                    `<a href="${PATHS[lang].hub(code.toLowerCase(), key)}">${e(copy.hub.plural[key])}</a> (${e(
                      // a plant topic: the operating count its page opens with, not every record (Faza V-2)
                      isOneOf(TECHNOLOGIES, key)
                        ? copy.hub.inOperation(i18n.number(technologyTotal(site, code, key).operatingPlants))
                        : i18n.number(hits.length),
                    )})`,
                ),
              ),
            },
          ]
        : []),
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.country.title(name),
        description,
        inLanguage: lang,
        ...DATASET_LICENSE,
        isAccessibleForFree: true,
        dateModified: site.current.createdAt,
        creator: publisher(site, i18n),
        temporalCoverage: snapshotDay(site),
        spatialCoverage: { "@type": "Place", name },
        distribution: [
          {
            "@type": "DataDownload",
            encodingFormat: "application/json",
            contentUrl:
              absolute(site, API_PATHS.country(code.toLowerCase())) ?? API_PATHS.country(code.toLowerCase()),
          },
        ],
        ...(absolute(site, path) ? { url: absolute(site, path) } : {}),
      },
    ],
    lastModified: site.current.createdAt,
    breadcrumbs: [home(lang)],
    apiPath: API_PATHS.country(code.toLowerCase()),
  };
}

// ---------------------------------------------------------------- topic pages

type CountryHubs = Map<HubKey, SearchHit[]>;

/** Every asset of the search index grouped by country and topic, in HUB_KEYS order; empty topics left out. */
export function groupHubs(site: SiteData): Map<CountryCode, CountryHubs> {
  const grouped = new Map<CountryCode, Map<HubKey, SearchHit[]>>();
  for (const hit of site.index.rows.map(toHit)) {
    const key = hubKeyOf(hit);
    if (!key || !hit.country) continue;
    const byKey = grouped.get(hit.country) ?? new Map<HubKey, SearchHit[]>();
    grouped.set(hit.country, byKey);
    byKey.set(key, [...(byKey.get(key) ?? []), hit]);
  }
  const ordered = new Map<CountryCode, CountryHubs>();
  for (const code of SCOPE_COUNTRIES) {
    const byKey = grouped.get(code);
    if (!byKey) continue;
    const sorted: CountryHubs = new Map();
    for (const key of HUB_KEYS) {
      const hits = byKey.get(key);
      if (hits && hits.length > 0) sorted.set(key, [...hits].sort(byWeight));
    }
    ordered.set(code, sorted);
  }
  return ordered;
}

/** Largest first: capacity for plants and data centres, voltage for substations; then by name. */
function weight(hit: SearchHit): number {
  if (hit.kind === "plant") return hit.capacityMw ?? -1;
  if (hit.kind === "substation") return hit.maxVoltageKv ?? -1;
  if (hit.kind === "datacenter") return hit.powerMw ?? -1;
  return -1;
}

function byWeight(a: SearchHit, b: SearchHit): number {
  return weight(b) - weight(a) || a.name.localeCompare(b.name, "hr");
}

/** A name cell: linked to the asset's own page when it has one, plain text otherwise. */
function nameCell(hit: SearchHit, lang: Lang): string {
  const name = displayName(hit, createI18n(lang));
  return pageWorthy(hit) ? `<a href="${PATHS[lang].asset(assetSlug(hit.id))}">${e(name)}</a>` : e(name);
}

function hubRows(
  hits: SearchHit[],
  key: HubKey,
  lang: Lang,
  i18n: I18n,
): { head: string[]; rows: [string, ...string[]][] } {
  const c = COPY[lang].hub.columns;
  const kv = (value: number | null): string =>
    value === null ? "" : `${i18n.number(value)} ${i18n.t("unitKv")}`;
  const power = (value: number | null): string => (value === null ? "" : i18n.power(value));
  if (key === "substations")
    return {
      head: [c.name, c.voltage],
      rows: hits.map((hit) => [nameCell(hit, lang), hit.kind === "substation" ? kv(hit.maxVoltageKv) : ""]),
    };
  if (key === "extraction")
    return {
      head: [c.name, c.kind, c.substance],
      rows: hits.map((hit) =>
        hit.kind === "extraction"
          ? [
              nameCell(hit, lang),
              i18n.t(`extraction_${hit.extractionKind}`),
              i18n.t(`substance_${hit.substance}`),
            ]
          : [nameCell(hit, lang), "", ""],
      ),
    };
  return {
    head: [c.name, c.capacity],
    rows: hits.map((hit) => [
      nameCell(hit, lang),
      hit.kind === "plant" ? power(hit.capacityMw) : hit.kind === "datacenter" ? power(hit.powerMw) : "",
    ]),
  };
}

/** The title of the country page's map picture (D4-B). */
const PICTURE_LABEL: Record<Lang, (where: string) => string> = {
  hr: (where) => `Karta elektrana ${where}`,
  en: (where) => `Map of the power plants ${where}`,
};

/** A plant of the search index as a dot of the map picture; nothing for the other assets. */
function plantDot(hit: SearchHit): PictureDot[] {
  return hit.kind === "plant"
    ? [{ lon: hit.lon, lat: hit.lat, tech: hit.technology, mw: hit.capacityMw }]
    : [];
}

/** Any asset of a topic as a dot: plants sized and coloured, the rest alike. */
function topicDot(hit: SearchHit): PictureDot {
  return hit.kind === "plant"
    ? { lon: hit.lon, lat: hit.lat, tech: hit.technology, mw: hit.capacityMw }
    : { lon: hit.lon, lat: hit.lat, tech: null, mw: powerOf(hit) };
}

/** How many a power is shown for: the ten largest, as bars against the largest of all (D4). */
const RANKED = 10;

/** A topic page's power: a plant's capacity, a data centre's power; nothing for the rest. */
function powerOf(hit: SearchHit): number | null {
  return hit.kind === "plant" ? hit.capacityMw : hit.kind === "datacenter" ? hit.powerMw : null;
}

type PlantHit = Extract<SearchHit, { kind: "plant" }>;

/**
 * Where a plant stands on the static pages (Faza V-2): what runs, what is being built or only planned, and,
 * in a release without the records (tests that bring the index alone), unknown: no page claims that it runs.
 */
type Standing = "operating" | "pipeline" | "unknown";

function standingOf(status: Status | null): Standing {
  return status === "operating" ? "operating" : status === null ? "unknown" : "pipeline";
}

/** The hits with a power, largest first. */
function byPower(hits: readonly SearchHit[]): { hit: SearchHit; mw: number }[] {
  return hits
    .map((hit) => ({ hit, mw: powerOf(hit) ?? 0 }))
    .filter((row) => row.mw > 0)
    .sort((a, b) => b.mw - a.mw);
}

/** The ten largest as bars against the largest (D4); nothing for fewer than two. */
function ranking(hits: readonly SearchHit[], lang: Lang, i18n: I18n): string {
  const ranked = byPower(hits).slice(0, RANKED);
  const [largest] = ranked;
  return largest && ranked.length >= 2
    ? rankBars(
        ranked.map((row) => ({
          name: nameCell(row.hit, lang),
          value: row.mw / largest.mw,
          text: i18n.power(row.mw),
          detail: "",
        })),
      )
    : "";
}

/** The tile of the largest one, when any has a power. */
function largestTile(hits: readonly SearchHit[], label: string, i18n: I18n): KeyFigure[] {
  const [largest] = byPower(hits);
  if (!largest) return [];
  const [value, unit] = splitUnit(i18n.power(largest.mw));
  return [{ label, value, unit, note: displayName(largest.hit, i18n) }];
}

/** The top of a substation, data centre or extraction page (D4): the count, the total and the largest. */
function hubFigures(hits: readonly SearchHit[], lang: Lang, i18n: I18n): string {
  const words = COPY[lang].hub.figures;
  const total = byPower(hits).reduce((sum, row) => sum + row.mw, 0);
  const tiles: KeyFigure[] = [{ label: words.count, value: i18n.number(hits.length), unit: "" }];
  if (total > 0) {
    const [value, unit] = splitUnit(i18n.power(total));
    tiles.push({ label: words.total, value, unit }, ...largestTile(hits, words.largest, i18n));
  }
  return keyFigures(tiles, CHART_COPY[lang].figures);
}

/** One technology of a country as the build's statistics count it: the figures of the country page too. */
function technologyTotal(site: SiteData, code: CountryCode, technology: Technology): TechnologyTotal {
  return (
    summarize(site.stats, code, SCOPE_COUNTRIES).technologies.find((row) => row.technology === technology) ??
    emptyTotal(technology)
  );
}

/** What is being built and what is only planned, each with its sum; "" where there is neither. */
function pipelineSentence(summary: CountrySummary, i18n: I18n): string {
  if (summary.pipelineMw === 0) return "";
  const sums = `${i18n.t("status_construction")}: ${i18n.power(summary.constructionMw)} · ${i18n.t("status_planned").toLowerCase()}: ${i18n.power(summary.plannedMw)}.`;
  const phases = summary.plannedPhases
    ? ` ${i18n.t("status_planned")}: ${phasesText(summary.plannedPhases, i18n)}. ${i18n.t("phasesNote")}`
    : "";
  return `<p>${e(summary.plannedMw > 0 ? `${sums}${phases} ${i18n.t("plannedNote")}` : sums)}</p>`;
}

function plantFigures(total: TechnologyTotal, i18n: I18n): PlantFigures {
  const mw = (value: number): string | null => (value > 0 ? i18n.power(value) : null);
  return {
    operating: i18n.number(total.operatingPlants),
    operatingMw: mw(total.operatingMw),
    construction: i18n.number(total.constructionPlants),
    constructionMw: mw(total.constructionMw),
    planned: i18n.number(total.plannedPlants),
    plannedMw: mw(total.plannedMw),
    pipeline: total.constructionPlants + total.plannedPlants > 0,
  };
}

/** The tiles of a plant topic page: what runs from the statistics, the largest from the named plants that run. */
function plantTiles(total: TechnologyTotal, operating: readonly PlantHit[], lang: Lang, i18n: I18n): string {
  const words = COPY[lang].hub.plants.figures;
  const tiles: KeyFigure[] = [
    { label: words.operating, value: i18n.number(total.operatingPlants), unit: "" },
  ];
  if (total.operatingMw > 0) {
    const [value, unit] = splitUnit(i18n.power(total.operatingMw));
    tiles.push({ label: words.operatingMw, value, unit });
  }
  tiles.push(...largestTile(operating, words.largest, i18n));
  for (const [status, mw] of [
    ["construction", total.constructionMw],
    ["planned", total.plannedMw],
  ] as const) {
    if (mw === 0) continue;
    const [value, unit] = splitUnit(i18n.power(mw));
    tiles.push({ label: i18n.t(`status_${status}`), value, unit });
  }
  return keyFigures(tiles, CHART_COPY[lang].figures);
}

/** A table of at most HUB_ROWS, with a sentence when the list is longer. */
function capped<T extends SearchHit>(
  hits: readonly T[],
  render: (shown: T[]) => string,
  lang: Lang,
  i18n: I18n,
): string {
  const shown = hits.slice(0, HUB_ROWS);
  return (
    render(shown) +
    (hits.length > shown.length
      ? `<p>${e(COPY[lang].hub.truncated(i18n.number(shown.length), i18n.number(hits.length)))}</p>`
      : "")
  );
}

const statusText = (status: Status | null, i18n: I18n): string =>
  status === null ? "" : i18n.t(`status_${status}`);

/** The plants of one standing, as a page's list. */
interface PlantLists {
  operating: PlantHit[];
  pipeline: PlantHit[];
  unknown: PlantHit[];
}

function plantLists(site: SiteData, hits: readonly PlantHit[]): PlantLists {
  const lists: PlantLists = { operating: [], pipeline: [], unknown: [] };
  for (const hit of hits) lists[standingOf(statusOf(site.records, hit.id))].push(hit);
  return lists;
}

/**
 * A plant topic page's lists (Faza V-2): the plants that run, then those being built or planned in a table
 * of their own with their status, so a project never reads as a plant that runs.
 */
function plantSections(
  site: SiteData,
  key: Technology,
  lists: PlantLists,
  total: TechnologyTotal,
  plural: string,
  lang: Lang,
  i18n: I18n,
): Section[] {
  const words = COPY[lang].hub.plants;
  const c = COPY[lang].hub.columns;
  const simple = (hits: readonly PlantHit[]): string =>
    capped(
      hits,
      (shown) => {
        const { head, rows } = hubRows(shown, key, lang, i18n);
        return linkedTable(head, rows);
      },
      lang,
      i18n,
    );
  const sections: Section[] = [];
  // without the records every plant's standing is unknown: then nothing is said about what runs
  const known = lists.unknown.length === 0;
  if (lists.operating.length > 0 || (known && total.operatingPlants > 0))
    sections.push({
      heading: words.operatingHeading,
      html:
        ranking(lists.operating, lang, i18n) +
        (lists.operating.length > 0 ? simple(lists.operating) : "") +
        (known && lists.operating.length < total.operatingPlants
          ? `<p>${e(words.unnamed(i18n.number(lists.operating.length), i18n.number(total.operatingPlants)))}</p>`
          : ""),
    });
  if (lists.pipeline.length > 0)
    sections.push({
      heading: words.pipelineHeading,
      html:
        `<p>${e(`${words.pipelineNote} ${i18n.t("plannedNote")}`)}</p>` +
        capped(
          lists.pipeline,
          (shown) =>
            linkedTable(
              [c.name, c.capacity, c.status],
              shown.map((hit): [string, ...string[]] => [
                nameCell(hit, lang),
                hit.capacityMw === null ? "" : i18n.power(hit.capacityMw),
                statusText(statusOf(site.records, hit.id), i18n),
              ]),
            ),
          lang,
          i18n,
        ),
    });
  if (lists.unknown.length > 0)
    sections.push({ heading: plural, html: ranking(lists.unknown, lang, i18n) + simple(lists.unknown) });
  return sections;
}

/** The ItemList of a topic page: the first hundred of its list. */
function itemList(
  site: SiteData,
  lang: Lang,
  i18n: I18n,
  name: string,
  description: string,
  hits: readonly SearchHit[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    description,
    numberOfItems: hits.length,
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    itemListElement: hits.slice(0, 100).map((hit, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: displayName(hit, i18n),
      ...(pageWorthy(hit) && absolute(site, PATHS[lang].asset(assetSlug(hit.id)))
        ? { url: absolute(site, PATHS[lang].asset(assetSlug(hit.id))) }
        : {}),
    })),
  };
}

export function hubPage(
  site: SiteData,
  lang: Lang,
  code: CountryCode,
  key: HubKey,
  hits: SearchHit[],
): StaticPage {
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const country = i18n.country(code);
  const plural = copy.hub.plural[key];
  const where = copy.hub.inCountry[code];
  const path = PATHS[lang].hub(code.toLowerCase(), key);
  const title = copy.hub.title(plural, where);
  const mapSection = {
    heading: copy.nav.map,
    html:
      (site.outlines
        ? mapPicture(site.outlines, code, hits.map(topicDot), { label: `${plural} ${where}`, lang })
        : "") +
      list([
        `<a href="${e(mapLink(lang, { c: code }))}">${e(copy.country.openMap)}</a>`,
        `<a href="${PATHS[lang].country(code.toLowerCase())}">${e(copy.asset.countryOverview)}: ${e(country)}</a>`,
      ]),
  };
  const shell = {
    path,
    lang,
    alternatePath: PATHS[other(lang)].hub(code.toLowerCase(), key),
    title,
    heading: `${plural} ${where}`,
    lastModified: site.current.createdAt,
    breadcrumbs: [home(lang), { name: country, path: PATHS[lang].country(code.toLowerCase()) }],
  };
  if (isOneOf(TECHNOLOGIES, key)) {
    // a plant topic: the figures from the statistics, as on the country page; the lists split by status (V-2)
    const total = technologyTotal(site, code, key);
    const figures = plantFigures(total, i18n);
    const plants = hits.filter((hit): hit is PlantHit => hit.kind === "plant");
    const lists = plantLists(site, plants);
    const description = copy.hub.plants.description(plural, where, figures);
    return {
      ...shell,
      description,
      lead: `<p>${e(copy.hub.plants.lead(figures))}</p>`,
      figures: plantTiles(total, lists.operating, lang, i18n),
      sections: [...plantSections(site, key, lists, total, plural, lang, i18n), mapSection],
      jsonLd: [itemList(site, lang, i18n, title, description, [...lists.operating, ...lists.unknown])],
    };
  }
  const datacentreMw = key === "datacenters" ? byPower(hits).reduce((sum, row) => sum + row.mw, 0) : 0;
  const total = datacentreMw > 0 ? i18n.power(datacentreMw) : null;
  const count = i18n.number(hits.length);
  const description = copy.hub.description(plural, where, count, total);
  return {
    ...shell,
    description,
    lead: `<p>${e(copy.hub.lead(count, total))}</p>`,
    figures: hubFigures(hits, lang, i18n),
    sections: [
      {
        heading: plural,
        html:
          ranking(hits, lang, i18n) +
          capped(
            hits,
            (shown) => {
              const { head, rows } = hubRows(shown, key, lang, i18n);
              return linkedTable(head, rows);
            },
            lang,
            i18n,
          ),
      },
      mapSection,
    ],
    jsonLd: [itemList(site, lang, i18n, title, description, hits)],
  };
}

export function largestPage(site: SiteData, lang: Lang): StaticPage {
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const plants = site.index.rows
    .map(toHit)
    .filter((hit): hit is PlantHit => hit.kind === "plant" && hit.capacityMw !== null && hit.country !== null)
    .sort(byWeight);
  // the plants that run first; the projects in a table of their own (Faza V-2: 63 of the 100 did not run)
  const lists = plantLists(site, plants);
  const operating = lists.operating.slice(0, LARGEST_ROWS);
  const pipeline = lists.pipeline.slice(0, LARGEST_PIPELINE_ROWS);
  const c = copy.hub.columns;
  const cells = (hit: PlantHit): string[] => [
    i18n.technology(hit.technology),
    hit.capacityMw === null ? "" : i18n.power(hit.capacityMw),
  ];
  const countryCell = (hit: PlantHit): string => (hit.country ? i18n.country(hit.country) : "");
  const path = PATHS[lang].largest;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].largest,
    title: copy.largest.title,
    description: copy.largest.description,
    heading: copy.largest.heading,
    lead: `<p>${e(copy.largest.lead(i18n.number(operating.length)))}</p>`,
    sections: [
      {
        heading: copy.largest.heading,
        html: linkedTable(
          [c.name, copy.labels.technology, c.capacity, c.country],
          operating.map((hit): [string, ...string[]] => [
            nameCell(hit, lang),
            ...cells(hit),
            countryCell(hit),
          ]),
        ),
      },
      ...(pipeline.length > 0
        ? [
            {
              heading: copy.largest.pipelineHeading,
              html:
                `<p>${e(copy.largest.pipelineLead(i18n.number(pipeline.length)))}</p>` +
                linkedTable(
                  [c.name, copy.labels.technology, c.capacity, c.status, c.country],
                  pipeline.map((hit): [string, ...string[]] => [
                    nameCell(hit, lang),
                    ...cells(hit),
                    statusText(statusOf(site.records, hit.id), i18n),
                    countryCell(hit),
                  ]),
                ),
            },
          ]
        : []),
      {
        heading: copy.nav.countries,
        html: list(
          SCOPE_COUNTRIES.map(
            (code) => `<a href="${PATHS[lang].country(code.toLowerCase())}">${e(i18n.country(code))}</a>`,
          ),
        ),
      },
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: copy.largest.title,
        description: copy.largest.description,
        numberOfItems: operating.length,
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        itemListElement: operating.map((hit, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: displayName(hit, i18n),
          ...(absolute(site, PATHS[lang].asset(assetSlug(hit.id)))
            ? { url: absolute(site, PATHS[lang].asset(assetSlug(hit.id))) }
            : {}),
        })),
      },
    ],
    lastModified: site.current.createdAt,
    breadcrumbs: [home(lang)],
  };
}
