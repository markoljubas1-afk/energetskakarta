/**
 * The geothermal page (Faza 21-6): what runs today, what is being prepared, cities with confirmed potential,
 * how the heat-flow potential is made and how a heat cascade works, all from `geothermal/current.json`, and
 * (Faza G, step G-1) Eurostat's figures for every country of the map from `eurostat/geothermal.json`, with a
 * sentence on each country's page that uses geothermal energy. No sites, no page.
 */
import { CASCADE, PHASES, totals, type Geothermal, type GeoSite, type Phase } from "../data/geothermal";
import {
  geothermalOf,
  geothermalRows,
  idleCapacity,
  usesGeothermal,
  type CountryGeothermal,
  type GeothermalStats,
} from "../data/geothermalStats";
import { createI18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { SOURCE_TERMS } from "./license";
import { homeCrumb, PATHS, publisher, type SiteData, type StaticPage } from "./site";
import { counted, escapeHtml as e, list, listed, table, type Forms } from "./markup";

const other = (lang: Lang): Lang => (lang === "hr" ? "en" : "hr");

const COPY = {
  hr: {
    title: "Geotermalna energija u Hrvatskoj: elektrane i potencijal",
    description:
      "Što od geotermalne energije u Hrvatskoj radi danas, koji se projekti pripremaju, gdje je potvrđen potencijal za grijanje gradova i kako izgleda toplinski tok iz podzemlja, iz otvorenih izvora.",
    heading: "Geotermalna energija u Hrvatskoj",
    linkText: "Geotermalna energija: elektrane, toplina i potencijal",
    today: (mw: string, heat: string) => `U pogonu: ${mw} geotermalne struje i ${heat}.`,
    stopped: (mw: string) => `Elektrane od ${mw} trenutačno ne rade.`,
    coming: (mw: string) => `U pripremi su elektrane od ukupno ${mw}.`,
    confirmed: (cities: string) => `Potencijal za grijanje potvrđen je u ${cities}.`,
    heatSites: [
      "lokacija koja koristi geotermalnu toplinu",
      "lokacije koje koriste geotermalnu toplinu",
      "lokacija koje koriste geotermalnu toplinu",
    ] as Forms,
    cities: ["gradu", "grada", "gradova"] as Forms,
    phase: {
      operating: "U pogonu",
      project: "Projekti",
      potential_confirmed: "Potvrđen potencijal za grijanje",
      exploration: "Istraživanje",
      local_project: "Lokalni projekti",
      stopped: "Zaustavljeno",
    } satisfies Record<Phase, string>,
    potentialHeading: "Potencijal: toplinski tok",
    potential: (points: string, radius: string) =>
      `Karta potencijala pokazuje toplinski tok iz podzemlja (mW/m²), izračunat na mreži od 0,1° iz ${points} mjerenja u regiji, samo unutar ${radius} km od mjerenja. Topliji je Panonski dio na sjeveru i istoku. Karta je orijentacijska i ne zamjenjuje istražne radove.`,
    cascadeHeading: "Kako se toplina koristi: kaskada",
    cascadeIntro:
      "Topla voda iz bušotine prolazi korisnike od najtoplijeg prema najhladnijem, a ohlađena se vraća u podzemlje:",
    steps: {
      well: "bušotina (dubina i temperatura ovise o lokaciji)",
      electricity: "proizvodnja struje",
      heating: "grijanje grada (toplinarstvo)",
      greenhouses: "staklenici",
      spa: "toplice i bazeni",
      return: "vraćanje ohlađene vode u podzemlje",
    },
    sourcesHeading: "Izvori",
    // a Croatian date already ends in a full stop ("15. studenoga 2026.")
    reviewed: (date: string) =>
      `Popis lokacija provjeren: ${date}${date.endsWith(".") ? "" : "."} Svaka lokacija ima vlastiti izvor. Popis je dostupan pod licencom CC BY 4.0, uz navođenje GridAtlasa.`,
    mapLink: "Otvori sloj na karti",
    descriptionStats: " Uz to službene brojke za sve zemlje karte.",
    statsHeading: "Geotermalna energija u zemljama karte",
    statsIntro: (year: string) =>
      `Službene brojke Eurostata za ${year}.: proizvodnja struje geotermalnih elektrana, njihova neto snaga i geotermalna toplina korištena izravno (konačna potrošnja; bez dizalica topline i bez topline isporučene kroz toplane).`,
    columns: ["Zemlja", "Struja (GWh)", "Neto snaga elektrana (MW)", "Izravno korištena toplina (GWh)"],
    ownYear: (country: string, year: string) => `${country} (${year}.)`,
    idle: (country: string, mw: string, year: string) =>
      `${country}: prijavljeno ${mw} neto snage elektrana, proizvodnja 0 GWh u ${year}.`,
    // after Croatia's own line: why the listed capacity made nothing, from the sourced site list above
    croatia: (sites: string) =>
      `Popis lokacija gore navodi ${sites} instalirane snage elektrana koje trenutačno ne rade.`,
    none: (countries: string, year: string) =>
      `Bez geotermalne energije u brojkama za ${year}.: ${countries}.`,
    and: " i ",
    country: {
      electricity: (year: string, gwh: string, mw: string) =>
        `Geotermalna energija (Eurostat, ${year}.): ${gwh} struje iz elektrana neto snage ${mw}`,
      idle: (year: string, mw: string) =>
        `Geotermalna energija (Eurostat, ${year}.): prijavljeno ${mw} neto snage elektrana, proizvodnja 0 GWh`,
      heatOnly: (year: string, heat: string) =>
        `Geotermalna energija (Eurostat, ${year}.): ${heat} izravno korištene topline, bez geotermalnih elektrana`,
      heat: (heat: string) => `, ${heat} izravno korištene topline`,
      link: "Usporedba zemalja karte",
    },
  },
  en: {
    title: "Geothermal energy in Croatia: plants, heat, potential",
    description:
      "What geothermal energy in Croatia delivers today, which projects are being prepared, where potential for district heating is confirmed and what heat flow from below ground looks like, from open sources.",
    heading: "Geothermal energy in Croatia",
    linkText: "Geothermal energy: power plants, heat and potential",
    today: (mw: string, heat: string) => `In operation: ${mw} of geothermal electricity and ${heat}.`,
    stopped: (mw: string) => `Plants of ${mw} are not running at present.`,
    coming: (mw: string) => `Power plants totalling ${mw} are being prepared.`,
    confirmed: (cities: string) => `Potential for district heating is confirmed in ${cities}.`,
    heatSites: [
      "site using geothermal heat",
      "sites using geothermal heat",
      "sites using geothermal heat",
    ] as Forms,
    cities: ["city", "cities", "cities"] as Forms,
    phase: {
      operating: "In operation",
      project: "Projects",
      potential_confirmed: "Potential for heating confirmed",
      exploration: "Exploration",
      local_project: "Local projects",
      stopped: "Stopped",
    } satisfies Record<Phase, string>,
    potentialHeading: "Potential: heat flow",
    potential: (points: string, radius: string) =>
      `The potential map shows heat flow from below ground (mW/m²) on a 0.1° grid from ${points} measurements in the region, only within ${radius} km of a measurement. The Pannonian north and east is warmer. The map is for orientation and no substitute for exploration.`,
    cascadeHeading: "How the heat is used: the cascade",
    cascadeIntro:
      "Hot water from the well passes its users from the hottest to the coolest, and the cooled water goes back into the ground:",
    steps: {
      well: "the well (depth and temperature depend on the site)",
      electricity: "electricity generation",
      heating: "district heating",
      greenhouses: "greenhouses",
      spa: "spas and pools",
      return: "the cooled water returns underground",
    },
    sourcesHeading: "Sources",
    reviewed: (date: string) =>
      `Site list reviewed: ${date}. Every site has its own source. The list is available under CC BY 4.0, crediting GridAtlas.`,
    mapLink: "Open the layer on the map",
    descriptionStats: " Plus the official figures for every country of the map.",
    statsHeading: "Geothermal energy in the map's countries",
    statsIntro: (year: string) =>
      `Eurostat's official figures for ${year}: electricity from geothermal plants, their net capacity and geothermal heat used directly (final consumption; heat pumps and heat delivered through heat plants are not included).`,
    columns: ["Country", "Electricity (GWh)", "Net capacity of plants (MW)", "Heat used directly (GWh)"],
    ownYear: (country: string, year: string) => `${country} (${year})`,
    idle: (country: string, mw: string, year: string) =>
      `${country}: ${mw} of net capacity listed, 0 GWh generated in ${year}.`,
    croatia: (sites: string) =>
      `The site list above gives ${sites} of installed capacity in plants not running at present.`,
    none: (countries: string, year: string) =>
      `No geothermal energy in the figures for ${year}: ${countries}.`,
    and: ", and ",
    country: {
      electricity: (year: string, gwh: string, mw: string) =>
        `Geothermal energy (Eurostat, ${year}): ${gwh} of electricity from plants with ${mw} of net capacity`,
      idle: (year: string, mw: string) =>
        `Geothermal energy (Eurostat, ${year}): ${mw} of net capacity listed, 0 GWh generated`,
      heatOnly: (year: string, heat: string) =>
        `Geothermal energy (Eurostat, ${year}): ${heat} of heat used directly, no geothermal power plants`,
      heat: (heat: string) => `, ${heat} of heat used directly`,
      link: "Comparison of the map's countries",
    },
  },
};

/** 5,675 GWh, 12 GWh, 48.0 → 48 GWh, 18.5 GWh: whole numbers from 100 up. */
const gwhText = (value: number, lang: Lang): string =>
  `${createI18n(lang).number(value, value < 100 ? 1 : 0)} GWh`;

/** 771.8 MW, 10 MW, 0.25 MW: a fraction of a megawatt keeps two decimals. */
const mwText = (value: number, lang: Lang): string =>
  `${createI18n(lang).number(value, value < 10 ? 2 : 1)} MW`;

/** The sentence for one country in Eurostat's figures; null when it uses no geothermal energy. */
function countrySentence(row: CountryGeothermal, lang: Lang): string | null {
  if (!usesGeothermal(row)) return null;
  const copy = COPY[lang].country;
  const year = String(row.year);
  const heat = row.heatGwh > 0 ? gwhText(row.heatGwh, lang) : null;
  if (row.gwh > 0) {
    return (
      copy.electricity(year, gwhText(row.gwh, lang), mwText(row.mw, lang)) + (heat ? copy.heat(heat) : "")
    );
  }
  if (row.mw > 0) return copy.idle(year, mwText(row.mw, lang)) + (heat ? copy.heat(heat) : "");
  return heat ? copy.heatOnly(year, heat) : null;
}

/**
 * The sentence on a country's page: its geothermal figures by Eurostat and a link to the comparison. Empty
 * when there are no figures, the country uses no geothermal energy, or the geothermal page does not exist.
 */
export function geothermalSentence(site: SiteData, lang: Lang, country: string): string {
  const doc = site.geothermalStats;
  if (!doc || !hasGeothermal(site)) return "";
  const row = geothermalOf(doc, country);
  const sentence = row ? countrySentence(row, lang) : null;
  if (sentence === null) return "";
  return `<p>${e(sentence)}. <a href="${e(PATHS[lang].geothermal)}">${e(COPY[lang].country.link)}</a>.</p>`;
}

/** The countries of the map in Eurostat's figures: a table of those that use geothermal energy, then notes. */
function statsSection(doc: GeothermalStats, sites: Geothermal, lang: Lang): StaticPage["sections"][number] {
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const rows = geothermalRows(doc);
  const using = rows.filter(usesGeothermal);
  const year = String(doc.year);
  const name = (row: CountryGeothermal): string =>
    row.behind ? copy.ownYear(i18n.country(row.country), String(row.year)) : i18n.country(row.country);
  const stoppedMw = totals(sites).stoppedMw;
  const notes = using
    .filter(idleCapacity)
    .map(
      (row) =>
        copy.idle(name(row), mwText(row.mw, lang), String(row.year)) +
        (row.country === "HR" && stoppedMw > 0 ? ` ${copy.croatia(mwText(stoppedMw, lang))}` : ""),
    );
  const without = rows.filter((row) => !usesGeothermal(row)).map(name);
  if (without.length > 0) notes.push(copy.none(listed(without, copy.and), year));
  const zeroOr = (value: number, text: (value: number, lang: Lang) => string): string =>
    value > 0 ? text(value, lang).replace(/ (GWh|MW)$/, "") : "0";
  return {
    heading: copy.statsHeading,
    html:
      `<p>${e(copy.statsIntro(year))}</p>` +
      table(
        copy.columns,
        using.map((row) => [
          name(row),
          zeroOr(row.gwh, gwhText),
          zeroOr(row.mw, mwText),
          zeroOr(row.heatGwh, gwhText),
        ]),
      ) +
      notes.map((note) => `<p>${e(note)}</p>`).join(""),
  };
}

export const hasGeothermal = (site: SiteData): boolean => (site.geothermal?.sites.length ?? 0) > 0;

export const geothermalLinks = (site: SiteData, lang: Lang): string[] =>
  hasGeothermal(site) ? [`<a href="${PATHS[lang].geothermal}">${e(COPY[lang].linkText)}</a>`] : [];

/** A source link labelled with its host ("tportal.hr"); the schema guarantees a URL. */
const sourceLink = (url: string): string =>
  `<a href="${e(url)}" rel="noopener">${e(new URL(url).hostname.replace(/^www\./, ""))}</a>`;

function siteLine(site: GeoSite, lang: Lang): string {
  const i18n = createI18n(lang);
  const parts = [site.place];
  if (site.electricMw) parts.push(`${i18n.number(site.electricMw, 1)} MW`);
  if (site.temperatureC) parts.push(`≈ ${site.temperatureC} °C`);
  const note = lang === "hr" ? site.noteHr : site.noteEn;
  const sources = site.sources.map(sourceLink).join(", ");
  return `<strong>${e(site.name)}</strong> (${e(parts.join(", "))})${note ? `: ${e(note)}` : ""} (${sources})`;
}

function page(site: SiteData, doc: Geothermal, lang: Lang): StaticPage {
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const sum = totals(doc);
  const mw = (value: number): string => `${i18n.number(value, 1)} MW`;
  const sections: StaticPage["sections"] = PHASES.flatMap((phase) => {
    const sites = doc.sites.filter((s) => s.status === phase);
    return sites.length > 0
      ? [{ heading: copy.phase[phase], html: list(sites.map((s) => siteLine(s, lang))) }]
      : [];
  });
  if (doc.heatFlow) {
    sections.push({
      heading: copy.potentialHeading,
      html: `<p>${e(copy.potential(i18n.number(doc.heatFlow.points), i18n.number(doc.heatFlow.radiusKm)))}</p>`,
    });
  }
  const stats = site.geothermalStats ?? null;
  if (stats) sections.push(statsSection(stats, doc, lang));
  sections.push({
    heading: copy.cascadeHeading,
    html: `<p>${e(copy.cascadeIntro)}</p>${list(CASCADE.map((step) => e(step.range ? `${copy.steps[step.use]} (${step.range})` : copy.steps[step.use])))}`,
  });
  const sources = [...new Set(doc.sites.flatMap((s) => s.sources))];
  sections.push({
    heading: copy.sourcesHeading,
    html:
      list([
        ...(doc.heatFlow
          ? [
              `<a href="${e(doc.heatFlow.url)}" rel="noopener">${e(doc.heatFlow.source)}</a> (${e(doc.heatFlow.license)})`,
            ]
          : []),
        ...sources.map(sourceLink),
        ...(stats
          ? [stats.generation, stats.capacity, stats.heat].map(
              (each) =>
                `<a href="${e(each.url)}" rel="noopener">${e(`${stats.source}: ${each.dataset}`)}</a> (${e(stats.license)})`,
            )
          : []),
        `<a href="${lang === "hr" ? "/" : "/en/"}?l=lines,substations,plants,geothermal">${e(copy.mapLink)}</a>`,
      ]) + `<p>${e(copy.reviewed(i18n.date(doc.sitesReviewed)))}</p>`,
  });
  const lead = [
    copy.today(mw(sum.operatingMw), counted(lang, sum.heatSites, copy.heatSites)),
    ...(sum.stoppedMw > 0 ? [copy.stopped(mw(sum.stoppedMw))] : []),
    ...(sum.plannedMw > 0 ? [copy.coming(mw(sum.plannedMw))] : []),
    ...(sum.confirmed > 0 ? [copy.confirmed(counted(lang, sum.confirmed, copy.cities))] : []),
  ]
    .map((sentence) => `<p>${e(sentence)}</p>`)
    .join("");
  const path = PATHS[lang].geothermal;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].geothermal,
    title: copy.title,
    description: copy.description + (stats ? copy.descriptionStats : ""),
    heading: copy.heading,
    lead,
    sections,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title,
        description: copy.description + (stats ? copy.descriptionStats : ""),
        inLanguage: lang,
        isAccessibleForFree: true,
        spatialCoverage: (stats ? Object.keys(stats.countries) : ["HR"]).map((code) => ({
          "@type": "Place",
          name: i18n.country(code),
        })),
        variableMeasured: [
          { "@type": "PropertyValue", name: "geothermal electric capacity", unitText: "MW" },
          { "@type": "PropertyValue", name: "heat flow", unitText: "mW/m2" },
          ...(stats
            ? [
                { "@type": "PropertyValue", name: "geothermal electricity generation", unitText: "GWh" },
                { "@type": "PropertyValue", name: "geothermal heat used directly", unitText: "GWh" },
              ]
            : []),
        ],
        isBasedOn: [
          ...(doc.heatFlow ? [doc.heatFlow.url] : []),
          ...sources,
          ...(stats ? [stats.generation.url, stats.capacity.url, stats.heat.url] : []),
        ],
        // IHFC heat flow, the hand-kept sites (decision 2026-11-25) and Eurostat's figures: CC BY 4.0
        license: SOURCE_TERMS.ccBy,
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
    ],
    // a statistics refresh is a change of the page too
    lastModified: stats && stats.retrievedAt > doc.generatedAt ? stats.retrievedAt : doc.generatedAt,
    breadcrumbs: [homeCrumb(lang)],
  };
}

export function geothermalPages(site: SiteData): StaticPage[] {
  const doc = site.geothermal;
  if (!doc || doc.sites.length === 0) return [];
  return LANGS.map((lang) => page(site, doc, lang));
}
