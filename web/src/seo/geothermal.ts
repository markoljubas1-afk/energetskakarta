/**
 * The geothermal page (Faza 21-6): what runs today, what is being prepared, cities with confirmed potential,
 * how the heat-flow potential is made and how a heat cascade works, all from `geothermal/current.json`, and
 * (Faza G, step G-1) Eurostat's figures for every country of the map from `eurostat/geothermal.json`, with a
 * sentence on each country's page that uses geothermal energy. No sites, no page.
 */
import {
  CASCADE,
  mapPlants,
  PHASES,
  totals,
  type Geothermal,
  type GeoSite,
  type MapPlants,
  type Phase,
} from "../data/geothermal";
import { springsByCountry, type Springs } from "../data/springs";
import type { Stats } from "../data/stats";
import {
  geothermalOf,
  changeOf,
  geothermalRows,
  geothermalTrend,
  geothermalYears,
  idleCapacity,
  LEAST_YEARS,
  usesGeothermal,
  type CountryGeothermal,
  type GeothermalStats,
  type GeothermalYear,
} from "../data/geothermalStats";
import { createI18n } from "../i18n";
import { changeText, GEOTHERMAL_PICTURE, gwhText as gwhOf } from "../share/geothermalCard";
import { LANGS, type Lang } from "../state/url";
import { CHART_COPY, roundUp, tableBehind, valueColumns } from "./charts";
import { SOURCE_TERMS } from "./license";
import type { StoryKey } from "../stories/keys";
import { homeCrumb, mapLink, PATHS, publisher, type SiteData, type StaticPage } from "./site";
import { counted, escapeHtml as e, list, listed, table, type Forms } from "./markup";

/** Heat from Croatia's geothermal fields in a year, as the Croatian Hydrocarbon Agency gave it on 5 December 2026. */
const CROATIAN_HEAT = {
  year: 2025,
  gwh: 39.27,
  millionM3: 1.5,
  url: "https://financije.hr/azu-hrvatska-ide-prema-vrhu-eu-a-u-koristenju-geotermalnog-potencijala/",
} as const;

const other = (lang: Lang): Lang => (lang === "hr" ? "en" : "hr");

const COPY = {
  hr: {
    title: "Geotermalna energija: Hrvatska i zemlje karte",
    description:
      "Što od geotermalne energije u Hrvatskoj radi danas, koji se projekti pripremaju i gdje je potvrđen potencijal za grijanje gradova. Toplinski tok iz podzemlja i geotermalne elektrane u zemljama karte, iz otvorenih izvora.",
    heading: "Geotermalna energija u Hrvatskoj i zemljama karte",
    linkText: "Geotermalna energija: elektrane, toplina i potencijal",
    today: (mw: string, heat: string) => `U Hrvatskoj u pogonu: ${mw} geotermalne struje i ${heat}.`,
    stopped: (mw: string) => `Elektrane od ${mw} trenutačno ne rade.`,
    coming: (mw: string) => `U pripremi su elektrane od ukupno ${mw}.`,
    confirmed: (cities: string) => `Potencijal za grijanje potvrđen je u ${cities}.`,
    heatSites: [
      "lokacija koja koristi geotermalnu toplinu",
      "lokacije koje koriste geotermalnu toplinu",
      "lokacija koje koriste geotermalnu toplinu",
    ] as Forms,
    cities: ["gradu", "grada", "gradova"] as Forms,
    heatYear: (year: string, gwh: string, water: string) =>
      `U ${year}. u Hrvatskoj je iz ${water} milijuna m³ geotermalne vode dobiveno ${gwh} GWh topline`,
    agency: "Agencija za ugljikovodike",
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
      `Karta potencijala pokazuje toplinski tok iz podzemlja (mW/m²), izračunat na mreži od 0,1° iz ${points} mjerenja u okviru karte, samo unutar ${radius} km od mjerenja. Topliji su Panonski bazen i Toskana, gdje je Larderello. Karta je orijentacijska i ne zamjenjuje istražne radove.`,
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
    story: "Vođena priča na karti: Toplina ispod nas",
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
    yearsHeading: "Hrvatska kroz godine",
    electricityFirst: (year: string) => `Geotermalna struja prvi se put pojavljuje ${year}.`,
    electricityPeak: (year: string, gwh: string) => `Najviše je proizvedeno ${year}.: ${gwh}.`,
    electricityLast: (year: string, gwh: string | null) =>
      gwh ? `U ${year}. proizvedeno je ${gwh}.` : `U ${year}. nije bilo proizvodnje.`,
    heatChange: (first: string, from: string, last: string, to: string, change: string) =>
      `Izravno korištena toplina iznosila je ${from} u ${first}., a ${to} u ${last}. (${change}).`,
    electricityChart: "Geotermalna struja",
    heatChart: "Izravno korištena toplina",
    yearColumns: ["Godina", "Struja (GWh)", "Toplina (GWh)"],
    yearsNote: (year: string) =>
      `Eurostatove brojke, a oba grafikona imaju istu os. Podatak Agencije za ugljikovodike za ${year}. dolazi iz drugog izvora i možda nema isti obuhvat, pa ne nastavlja ovaj niz.`,
    yearsPicture: "Slika za dijeljenje: geotermalna energija kroz godine",
    acrossYears: (first: string, last: string) => `Usporedba ${first}. i ${last}. po zemljama`,
    acrossColumns: (first: string, last: string) => [
      "Zemlja",
      `Struja ${first}. (GWh)`,
      `Struja ${last}. (GWh)`,
      `Toplina ${first}. (GWh)`,
      `Toplina ${last}. (GWh)`,
      "Promjena topline",
    ],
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
    plantsHeading: "Geotermalne elektrane na karti izvan Hrvatske",
    plantsIntro:
      "Zapisi elektrana iz OpenStreetMapa i Global Energy Monitora koje karta prikazuje, s instaliranom snagom kako je zapisana. Isti objekt može imati više zapisa, pa se zbroj razlikuje od Eurostatove neto snage. Za Hrvatsku vrijedi popis lokacija gore.",
    plantColumns: ["Zemlja", "U pogonu (MW)", "Elektrana u pogonu", "U pripremi (MW)"],
    notStated: "snaga nije objavljena",
    heatMw: (mw: string) => `${mw} MW topline`,
    plantsSource: "OpenStreetMap (ODbL) i Global Energy Monitor (CC BY 4.0): elektrane na karti",
    springsHeading: "Termalni izvori",
    springs: (count: string, countries: string) =>
      `U zemljama karte OpenStreetMap bilježi ${count}: ${countries}. Temperatura je upisana samo za neke, a među njima su i hladniji i blatni izvori; na karti su plave točke sloja geotermalne energije.`,
    springForms: ["termalni izvor", "termalna izvora", "termalnih izvora"] as Forms,
    springsSource: "OpenStreetMap (ODbL): termalni izvori",
  },
  en: {
    title: "Geothermal energy: Croatia and the map's countries",
    description:
      "What geothermal energy in Croatia delivers today, which projects are being prepared and where district heating potential is confirmed. Heat flow from below ground and geothermal power plants in the map's countries, from open sources.",
    heading: "Geothermal energy in Croatia and the map's countries",
    linkText: "Geothermal energy: power plants, heat and potential",
    today: (mw: string, heat: string) =>
      `In Croatia, in operation: ${mw} of geothermal electricity and ${heat}.`,
    stopped: (mw: string) => `Plants of ${mw} are not running at present.`,
    coming: (mw: string) => `Power plants totalling ${mw} are being prepared.`,
    confirmed: (cities: string) => `Potential for district heating is confirmed in ${cities}.`,
    heatSites: [
      "site using geothermal heat",
      "sites using geothermal heat",
      "sites using geothermal heat",
    ] as Forms,
    cities: ["city", "cities", "cities"] as Forms,
    heatYear: (year: string, gwh: string, water: string) =>
      `In ${year} Croatia obtained ${gwh} GWh of heat from ${water} million m³ of geothermal water`,
    agency: "Croatian Hydrocarbon Agency",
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
      `The potential map shows heat flow from below ground (mW/m²) on a 0.1° grid from ${points} measurements within the map's area, only within ${radius} km of a measurement. The Pannonian basin and Tuscany, home to Larderello, are warmer. The map is for orientation and no substitute for exploration.`,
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
    story: "Guided story on the map: The heat beneath us",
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
    yearsHeading: "Croatia through the years",
    electricityFirst: (year: string) => `Geothermal electricity first appears in ${year}.`,
    electricityPeak: (year: string, gwh: string) => `The most was generated in ${year}: ${gwh}.`,
    electricityLast: (year: string, gwh: string | null) =>
      gwh ? `In ${year} it was ${gwh}.` : `In ${year} there was no generation.`,
    heatChange: (first: string, from: string, last: string, to: string, change: string) =>
      `Heat used directly was ${from} in ${first} and ${to} in ${last} (${change}).`,
    electricityChart: "Geothermal electricity",
    heatChart: "Heat used directly",
    yearColumns: ["Year", "Electricity (GWh)", "Heat (GWh)"],
    yearsNote: (year: string) =>
      `Eurostat's figures; both charts share one axis. The Croatian Hydrocarbon Agency's figure for ${year} comes from another source and may not cover the same uses, so it does not continue this series.`,
    yearsPicture: "Picture for sharing: geothermal energy through the years",
    acrossYears: (first: string, last: string) => `${first} and ${last} compared by country`,
    acrossColumns: (first: string, last: string) => [
      "Country",
      `Electricity ${first} (GWh)`,
      `Electricity ${last} (GWh)`,
      `Heat ${first} (GWh)`,
      `Heat ${last} (GWh)`,
      "Change in heat",
    ],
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
    plantsHeading: "Geothermal power plants on the map outside Croatia",
    plantsIntro:
      "The records of plants from OpenStreetMap and Global Energy Monitor that the map shows, with installed capacity as recorded. One plant can have more than one record, so the total differs from Eurostat's net capacity. For Croatia the site list above applies.",
    plantColumns: ["Country", "In operation (MW)", "Plants in operation", "In preparation (MW)"],
    notStated: "capacity not published",
    heatMw: (mw: string) => `${mw} MW of heat`,
    plantsSource: "OpenStreetMap (ODbL) and Global Energy Monitor (CC BY 4.0): the plants on the map",
    springsHeading: "Thermal springs",
    springs: (count: string, countries: string) =>
      `OpenStreetMap records ${count} in the map's countries: ${countries}. Only some carry a temperature, and cooler and mud springs are among them; on the map they are the blue points of the geothermal layer.`,
    springForms: ["thermal spring", "thermal springs", "thermal springs"] as Forms,
    springsSource: "OpenStreetMap (ODbL): thermal springs",
  },
};

/** 5,675 GWh, 12 GWh, 48.0 → 48 GWh, 18.5 GWh: whole numbers from 100 up. */
const gwhText = (value: number, lang: Lang): string => gwhOf(value, createI18n(lang));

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

/** A figure for a table whose heading has the unit: "93.7", "0". */
const bareGwh = (value: number, lang: Lang): string =>
  value > 0 ? gwhText(value, lang).replace(/ GWh$/, "") : "0";

/**
 * Croatia's electricity and heat year by year, two charts on one axis. A year of 0 GWh is a figure, not a
 * gap. Null when the series is short or all zeros.
 */
function yearsSection(doc: GeothermalStats, lang: Lang): StaticPage["sections"][number] | null {
  const trend = geothermalTrend(doc, "HR");
  if (!trend) return null;
  const { years, first, last, started, peak } = trend;
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const top = roundUp(trend.highest, "fine");
  const chart = (value: (each: GeothermalYear) => number): string =>
    valueColumns(
      years.map((each, index) => ({
        label: String(each.year),
        minor: (years.length - 1 - index) % 3 !== 0,
        value: value(each),
        ...(each === last ? { mark: "now" as const } : {}),
      })),
      top,
      [`${i18n.number(top)} GWh`, i18n.number(top / 2), "0"],
      "",
      "neutral",
    );
  const said: string[] = [];
  // each finding stands under its own chart's heading, so neither heading is empty in Markdown
  if (started && peak) {
    if (started !== first) said.push(copy.electricityFirst(String(started.year)));
    said.push(copy.electricityPeak(String(peak.year), gwhText(peak.gwh, lang)));
    if (peak !== last) {
      said.push(copy.electricityLast(String(last.year), last.gwh > 0 ? gwhText(last.gwh, lang) : null));
    }
  }
  const heat =
    trend.heatChange !== null
      ? copy.heatChange(
          String(first.year),
          gwhText(first.heatGwh, lang),
          String(last.year),
          last.heatGwh > 0 ? gwhText(last.heatGwh, lang) : "0 GWh",
          changeText(trend.heatChange, i18n),
        )
      : null;
  const rows = [...years]
    .reverse()
    .map((each) => [String(each.year), bareGwh(each.gwh, lang), bareGwh(each.heatGwh, lang)]);
  return {
    heading: copy.yearsHeading,
    html:
      (started
        ? `<h3>${e(copy.electricityChart)}</h3><p>${e(said.join(" "))}</p>${chart((each) => each.gwh)}`
        : "") +
      `<h3>${e(copy.heatChart)}</h3>${heat ? `<p>${e(heat)}</p>` : ""}${chart((each) => each.heatGwh)}` +
      tableBehind(CHART_COPY[lang].table, table(copy.yearColumns, rows)) +
      `<p>${e(copy.yearsNote(String(CROATIAN_HEAT.year)))}</p>` +
      `<p><a href="${e(mapLink(lang, { pic: GEOTHERMAL_PICTURE }))}">${e(copy.yearsPicture)}</a></p>`,
  };
}

/** The first and the last year of every country that uses geothermal energy, behind a summary line. */
function acrossYears(doc: GeothermalStats, using: readonly CountryGeothermal[], lang: Lang): string {
  const copy = COPY[lang];
  const first = Math.min(...using.map((row) => geothermalYears(doc, row.country)[0]?.year ?? doc.year));
  if (!Number.isFinite(first) || doc.year - first < LEAST_YEARS - 1) return "";
  const rows = using.flatMap((row) => {
    const start = geothermalYears(doc, row.country).find((each) => each.year === first);
    // a country without that year, or whose figures end earlier, has nothing to put under these headings
    return start && !row.behind
      ? [
          [
            createI18n(lang).country(row.country),
            bareGwh(start.gwh, lang),
            bareGwh(row.gwh, lang),
            bareGwh(start.heatGwh, lang),
            bareGwh(row.heatGwh, lang),
            changeText(changeOf(start.heatGwh, row.heatGwh), createI18n(lang)),
          ],
        ]
      : [];
  });
  const [from, to] = [String(first), String(doc.year)];
  return tableBehind(copy.acrossYears(from, to), table(copy.acrossColumns(from, to), rows));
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
      notes.map((note) => `<p>${e(note)}</p>`).join("") +
      acrossYears(doc, using, lang),
  };
}

/**
 * The map's geothermal plants outside Croatia (Faza G, G-2), from the build's totals: a table of the countries
 * that have any; none when no country has one. A capacity no record states is "not stated", never 0 MW.
 */
function plantsSection(stats: Stats, lang: Lang): StaticPage["sections"][number] | null {
  const rows = mapPlants(stats);
  if (rows.length === 0) return null;
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const capacity = (count: number, withCapacity: number, mw: number): string =>
    count === 0 ? "0" : withCapacity === 0 ? copy.notStated : mwText(mw, lang).replace(/ MW$/, "");
  return {
    heading: copy.plantsHeading,
    html:
      `<p>${e(copy.plantsIntro)}</p>` +
      table(
        copy.plantColumns,
        rows.map((row: MapPlants) => [
          i18n.country(row.country),
          capacity(row.operating, row.operatingWithCapacity, row.operatingMw),
          i18n.number(row.operating),
          capacity(row.coming, row.comingWithCapacity, row.comingMw),
        ]),
      ),
  };
}

/** The thermal springs OpenStreetMap records, by country (Faza G, G-4); none without springs. */
function springsSection(springs: Springs, lang: Lang): StaticPage["sections"][number] | null {
  const rows = springsByCountry(springs);
  if (rows.length === 0) return null;
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const countries = rows.map((row) => `${i18n.country(row.country)} ${i18n.number(row.count)}`).join(", ");
  return {
    heading: copy.springsHeading,
    html: `<p>${e(copy.springs(counted(lang, springs.springs.length, copy.springForms), countries))}</p>`,
  };
}

export const hasGeothermal = (site: SiteData): boolean => (site.geothermal?.sites.length ?? 0) > 0;

export const geothermalLinks = (site: SiteData, lang: Lang): string[] =>
  hasGeothermal(site) ? [`<a href="${PATHS[lang].geothermal}">${e(COPY[lang].linkText)}</a>`] : [];

/** A source's host ("tportal.hr"); the schema guarantees a URL. */
const hostOf = (url: string): string => new URL(url).hostname.replace(/^www\./, "");

/**
 * A site's sources as links labelled with their hosts; a host met again in the same line is numbered
 * ("azu.hr, azu.hr (2)"), so two links never read the same.
 */
function sourceLinks(urls: readonly string[]): string {
  const met = new Map<string, number>();
  return urls
    .map((url) => {
      const host = hostOf(url);
      const nth = (met.get(host) ?? 0) + 1;
      met.set(host, nth);
      return `<a href="${e(url)}" rel="noopener">${e(nth === 1 ? host : `${host} (${nth})`)}</a>`;
    })
    .join(", ");
}

/**
 * The page's list of sources: each host once, in the order first cited, with a numbered link for every page
 * of it (the label for a screen reader says the host too).
 */
function sourcesByHost(urls: readonly string[]): string[] {
  const hosts = new Map<string, string[]>();
  for (const url of urls) hosts.set(hostOf(url), [...(hosts.get(hostOf(url)) ?? []), url]);
  return [...hosts].map(
    ([host, pages]) =>
      `${e(host)}: ` +
      pages
        .map(
          (url, index) =>
            `<a href="${e(url)}" rel="noopener" aria-label="${e(`${host}, ${index + 1}`)}">${index + 1}</a>`,
        )
        .join(", "),
  );
}

/** How much heat the sites in operation gave together, with its source. */
function heatYear(lang: Lang): string {
  const i18n = createI18n(lang);
  const { year, gwh, millionM3, url } = CROATIAN_HEAT;
  const sentence = COPY[lang].heatYear(String(year), i18n.number(gwh, 2), i18n.number(millionM3, 1));
  return `<p>${e(sentence)} (<a href="${e(url)}" rel="noopener">${e(COPY[lang].agency)}</a>).</p>`;
}

function siteLine(site: GeoSite, lang: Lang): string {
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  // a site named after its place ("Osijek") does not say the place twice
  const parts = site.place === site.name ? [] : [site.place];
  if (site.electricMw) parts.push(`${i18n.number(site.electricMw, 1)} MW`);
  if (site.thermalMw) parts.push(copy.heatMw(i18n.number(site.thermalMw, 1)));
  if (site.temperatureC) parts.push(`≈ ${i18n.number(site.temperatureC, 1)} °C`);
  const note = lang === "hr" ? site.noteHr : site.noteEn;
  const facts = parts.length > 0 ? ` (${e(parts.join(", "))})` : "";
  return `<strong>${e(site.name)}</strong>${facts}${note ? `: ${e(note)}` : ""} (${sourceLinks(site.sources)})`;
}

function page(site: SiteData, doc: Geothermal, lang: Lang): StaticPage {
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const sum = totals(doc);
  const mw = (value: number): string => `${i18n.number(value, 1)} MW`;
  const sections: StaticPage["sections"] = PHASES.flatMap((phase) => {
    const sites = doc.sites.filter((s) => s.status === phase);
    return sites.length > 0
      ? [
          {
            heading: copy.phase[phase],
            html: list(sites.map((s) => siteLine(s, lang))) + (phase === "operating" ? heatYear(lang) : ""),
          },
        ]
      : [];
  });
  const stats = site.geothermalStats ?? null;
  const years = stats ? yearsSection(stats, lang) : null;
  if (years) {
    // right after the sites that run
    sections.splice(doc.sites.some((s) => s.status === "operating") ? 1 : 0, 0, years);
  }
  if (doc.heatFlow) {
    sections.push({
      heading: copy.potentialHeading,
      html: `<p>${e(copy.potential(i18n.number(doc.heatFlow.points), i18n.number(doc.heatFlow.radiusKm)))}</p>`,
    });
  }
  if (stats) sections.push(statsSection(stats, doc, lang));
  const plants = plantsSection(site.stats, lang);
  if (plants) sections.push(plants);
  const springs = site.springs ? springsSection(site.springs, lang) : null;
  if (springs) sections.push(springs);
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
        ...sourcesByHost(sources),
        ...(stats
          ? [stats.generation, stats.capacity, stats.heat].map(
              (each) =>
                `<a href="${e(each.url)}" rel="noopener">${e(`${stats.source}: ${each.dataset}`)}</a> (${e(stats.license)})`,
            )
          : []),
        ...(plants ? [e(copy.plantsSource)] : []),
        ...(springs ? [e(copy.springsSource)] : []),
        `<a href="${lang === "hr" ? "/" : "/en/"}?l=lines,substations,geothermal">${e(copy.mapLink)}</a>`,
      ]) + `<p>${e(copy.reviewed(i18n.date(doc.sitesReviewed)))}</p>`,
  });
  const lead = [
    copy.today(mw(sum.operatingMw), counted(lang, sum.heatSites, copy.heatSites)),
    ...(sum.stoppedMw > 0 ? [copy.stopped(mw(sum.stoppedMw))] : []),
    ...(sum.plannedMw > 0 ? [copy.coming(mw(sum.plannedMw))] : []),
    ...(sum.confirmed > 0 ? [copy.confirmed(counted(lang, sum.confirmed, copy.cities))] : []),
  ]
    .map((sentence) => `<p>${e(sentence)}</p>`)
    .concat(`<p><a href="${e(mapLink(lang, { story: GEOTHERMAL_STORY }))}">${e(copy.story)}</a></p>`)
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

/** the guided story about this page's subject (stories/stories.ts) */
const GEOTHERMAL_STORY: StoryKey = "geotermalna";

export function geothermalPages(site: SiteData): StaticPage[] {
  const doc = site.geothermal;
  if (!doc || doc.sites.length === 0) return [];
  return LANGS.map((lang) => page(site, doc, lang));
}
