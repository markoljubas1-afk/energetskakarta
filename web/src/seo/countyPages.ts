/**
 * Croatia's counties (tasks/todo.md, „dosje županije”): what stands in each, one page per county and a list of
 * them all, from the pipeline's `counties.json`.
 *
 * The words keep to what the data can say. It is capacity, never what a county generates or uses; a sum is of the
 * capacities that are known, and the plants without one are counted beside it; a plant whose place is only
 * roughly known is marked, because it may stand in the neighbouring county.
 */
import { Map as MapIcon } from "lucide-react";

import type { Counties, CountyData, CountyPlant } from "../data/counties";
import { toHit, type SearchHit } from "../data/search";
import type { Technology } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { airCityName } from "../data/airCityNames";
import { hasAirPage } from "./airPages";
import { pageWorthy } from "./assetPages";
import { CAPACITY_COPY } from "./capacityCopy";
import { chargerLinks } from "./chargerPages";
import { CHART_COPY, keyFigures, mixBar, rankBars, sourceBars, splitUnit, tableBehind } from "./charts";
import { COPY as PAGE_COPY } from "./copy";
import outlines from "./countyOutlines.json";
import { RENEWABLE } from "./energyPages";
import { DATASET_LICENSE, SOURCE_TERMS } from "./license";
import { areaPicture, type PictureDot } from "./mapPicture";
import { composed, counted, e, linkedTable, list, listed, table, type Forms } from "./markup";
import { icon } from "./pageDoors";
import { projectLink, promiseLinks } from "./promisePages";
import {
  ASSET_ZOOM,
  assetSlug,
  croatiaCrumb,
  home,
  mapLink,
  other,
  PATHS,
  publisher,
  snapshotDay,
  type Section,
  type SiteData,
  type StaticPage,
} from "./site";

type Ring = readonly (readonly [number, number])[];

/** The address and the English name of each county; the Croatian name comes with the data. */
const COUNTIES: Readonly<Record<string, { hr: string; en: string; name: string }>> = {
  "HR-01": { hr: "zagrebacka", en: "zagreb-county", name: "Zagreb County" },
  "HR-02": { hr: "krapinsko-zagorska", en: "krapina-zagorje", name: "Krapina-Zagorje County" },
  "HR-03": { hr: "sisacko-moslavacka", en: "sisak-moslavina", name: "Sisak-Moslavina County" },
  "HR-04": { hr: "karlovacka", en: "karlovac", name: "Karlovac County" },
  "HR-05": { hr: "varazdinska", en: "varazdin", name: "Varaždin County" },
  "HR-06": { hr: "koprivnicko-krizevacka", en: "koprivnica-krizevci", name: "Koprivnica-Križevci County" },
  "HR-07": { hr: "bjelovarsko-bilogorska", en: "bjelovar-bilogora", name: "Bjelovar-Bilogora County" },
  "HR-08": { hr: "primorsko-goranska", en: "primorje-gorski-kotar", name: "Primorje-Gorski Kotar County" },
  "HR-09": { hr: "licko-senjska", en: "lika-senj", name: "Lika-Senj County" },
  "HR-10": { hr: "viroviticko-podravska", en: "virovitica-podravina", name: "Virovitica-Podravina County" },
  "HR-11": { hr: "pozesko-slavonska", en: "pozega-slavonia", name: "Požega-Slavonia County" },
  "HR-12": { hr: "brodsko-posavska", en: "brod-posavina", name: "Brod-Posavina County" },
  "HR-13": { hr: "zadarska", en: "zadar", name: "Zadar County" },
  "HR-14": { hr: "osjecko-baranjska", en: "osijek-baranja", name: "Osijek-Baranja County" },
  "HR-15": { hr: "sibensko-kninska", en: "sibenik-knin", name: "Šibenik-Knin County" },
  "HR-16": { hr: "vukovarsko-srijemska", en: "vukovar-srijem", name: "Vukovar-Srijem County" },
  "HR-17": { hr: "splitsko-dalmatinska", en: "split-dalmatia", name: "Split-Dalmatia County" },
  "HR-18": { hr: "istarska", en: "istria", name: "Istria County" },
  "HR-19": { hr: "dubrovacko-neretvanska", en: "dubrovnik-neretva", name: "Dubrovnik-Neretva County" },
  "HR-20": { hr: "medimurska", en: "medimurje", name: "Međimurje County" },
  "HR-21": { hr: "grad-zagreb", en: "city-of-zagreb", name: "City of Zagreb" },
};

/** The county of each Croatian city with an air page (data/air.ts ids). A new one is linked once it is here. */
const AIR_CITIES: Readonly<Record<string, string>> = {
  zagreb: "HR-21",
  "slavonski-brod": "HR-12",
  split: "HR-17",
  rijeka: "HR-08",
  osijek: "HR-14",
  kutina: "HR-03",
  koprivnica: "HR-06",
  zadar: "HR-13",
  "velika-gorica": "HR-01",
  pula: "HR-18",
  karlovac: "HR-04",
  varazdin: "HR-05",
};

/**
 * The county of each Croatian city whose electricity use has a page, by its id in the register. By hand, because
 * the register's points are rough: Dugo Selo's lies in Zagreb. A new one is linked once it is here.
 */
const USE_CITIES: Readonly<Record<string, string>> = {
  "com:14585": "HR-07", // Bjelovar
  "com:14929": "HR-01", // Dugo Selo
  "com:32217": "HR-01", // Jastrebarsko
  "com:26441": "HR-14", // Đakovo
  "com:12036": "HR-01", // Ivanić-Grad
  "com:12942": "HR-04", // Karlovac
  "com:13672": "HR-06", // Koprivnica
  "com:27496": "HR-08", // Mali Lošinj
  "com:35791": "HR-05", // Novi Marof
  "com:13943": "HR-08", // Opatija
  "com:15091": "HR-14", // Osijek
  "com:16126": "HR-18", // Poreč
  "com:15252": "HR-18", // Pula
  "com:11813": "HR-08", // Rijeka
  "com:14261": "HR-18", // Rovinj
  "com:12853": "HR-03", // Sisak
  "com:13788": "HR-01", // Sveta Nedelja
  "com:14242": "HR-18", // Umag
  "com:16168": "HR-05", // Varaždin
  "com:13005": "HR-01", // Velika Gorica
  "com:15750": "HR-16", // Vinkovci
  "com:27256": "HR-10", // Virovitica
  "com:29906": "HR-01", // Vrbovec
  "com:15709": "HR-13", // Zadar
  "com:12017": "HR-21", // Zagreb
  "com:19151": "HR-20", // Čakovec
};

/** A list longer than this opens on request; the first ones are the largest. */
const SHOWN_PLANTS = 12;
/** The part of the map the "open the map" link shows, in pixels: a phone cuts its sides, a desktop shows more. */
const VIEW_PX = 620;

interface CountyCopy {
  list: {
    title: string;
    heading: string;
    crumb: string;
    description: (largest: string, power: string) => string;
    lead: (place: string, power: string, total: string, share: string) => string;
    note: string;
    ranking: string;
    rowDetail: (plants: string, share: string) => string;
    columns: [string, string, string, string, string];
    legend: string;
    link: string;
  };
  title: (name: string) => string;
  heading: (name: string) => string;
  description: (place: string, plants: string, power: string, many: boolean) => string;
  /** "U Zadarskoj županiji rade 22 elektrane…" */
  finding: (place: string, plants: string, few: boolean, power: string, rank: string) => string;
  noPower: (place: string, plants: string, few: boolean) => string;
  none: (place: string) => string;
  /** for a search result, when there is no capacity to name */
  overview: string;
  most: string;
  least: string;
  renewable: { all: string; none: string; some: (share: string) => string };
  largest: (name: string, power: string) => string;
  over: string;
  under: string;
  figures: {
    running: string;
    rank: (rank: string, of: string) => string;
    planned: string;
    grid: string;
    gridNote: string;
    chargers: string;
  };
  plants: Forms;
  projects: Forms;
  surelyFast: Forms;
  onMap: string;
  picture: (name: string) => string;
  caption: { size: string; planned: string; missing: (count: string) => string };
  openMap: string;
  openMapText: string;
  byKind: string;
  byKindColumns: [string, string, string, string];
  withoutPower: (count: string) => string;
  all: string;
  columns: [string, string, string, string];
  rest: (count: string) => string;
  nameless: (count: string) => string;
  battery: string;
  unnamed: (kind: string) => string;
  roughly: string;
  planned: string;
  plannedColumns: [string, string, string, string, string];
  plannedNote: string;
  followed: string;
  and: string;
  grid: { heading: string; columns: [string, string]; note: string };
  chargers: {
    heading: string;
    columns: [string, string];
    fast: string;
    slow: string;
    unknown: string;
    note: string;
  };
  cities: { heading: string; air: string; use: string };
  about: { heading: string; items: (borders: string) => string[]; osm: string; gem: string };
  others: string;
  link: string;
  ownLink: (name: string) => string;
  keywords: string[];
}

const COPY: Record<Lang, CountyCopy> = {
  hr: {
    list: {
      title: "Županije po snazi elektrana",
      heading: "Elektrane po županijama",
      crumb: "Županije",
      description: (largest, power) =>
        `Koliko elektrana ima svaka hrvatska županija i kolika im je snaga. Najviše: ${largest}, ${power}.`,
      lead: (place, power, total, share) =>
        `Najviše je poznate snage ${place}: ${power} od ukupno ${total} u svim županijama (${share}). Svaka županija ima stranicu s elektranama, planiranim projektima, mrežom i punionicama.`,
      note: "Zbrojena je samo snaga elektrana u radu za koje je poznata. To nije količina proizvedene struje: za nju nema podataka po županijama. Grad Zagreb je i grad i županija.",
      ranking: "Poredak po poznatoj snazi",
      rowDetail: (plants, share) => `${plants}, obnovljivo ${share}`,
      columns: [
        "Županija",
        "Elektrane u radu",
        "Poznata snaga",
        "Udio obnovljivih izvora",
        "U gradnji i u planu",
      ],
      legend:
        "Udio obnovljivih izvora odnosi se na poznatu snagu. Reverzibilne hidroelektrane nisu ubrojene među obnovljive izvore.",
      link: "Elektrane po županijama",
    },
    title: (name) => `${name}: elektrane, mreža i punionice`,
    heading: (name) => `Energija: ${name}`,
    description: (place, plants, power, few) =>
      `U ${place} ${few ? "rade" : "radi"} ${plants}, poznate snage ${power}.`,
    finding: (place, plants, few, power, rank) =>
      `U ${place} ${few ? "rade" : "radi"} ${plants} ukupne poznate snage ${power}${rank}.`,
    noPower: (place, plants, few) =>
      `U ${place} ${few ? "rade" : "radi"} ${plants}, ali snaga nijedne nije upisana u izvorima.`,
    none: (place) => `Na karti nema elektrane u radu u ${place}.`,
    overview: "Pregled elektrana, planiranih projekata, trafostanica i punionica.",
    most: ", više nego u ijednoj drugoj županiji",
    least: ", manje nego u ijednoj drugoj županiji",
    renewable: {
      all: "Sva je ta snaga na obnovljive izvore.",
      none: "U toj snazi nema obnovljivih izvora.",
      some: (share) => `Obnovljivi izvori čine ${share} te snage.`,
    },
    largest: (name, power) => `Najveća elektrana: ${name} (${power}).`,
    over: "više od",
    under: "manje od",
    figures: {
      running: "Poznata snaga u radu",
      rank: (rank, of) => `${rank}. od ${of} po snazi`,
      planned: "U gradnji i u planu",
      grid: "Trafostanice",
      gridNote: "110 kV i više",
      chargers: "Punionice za aute",
    },
    plants: ["elektrana", "elektrane", "elektrana"],
    projects: ["projekt", "projekta", "projekata"],
    surelyFast: ["sigurno brza", "sigurno brze", "sigurno brzih"],
    onMap: "Gdje su elektrane?",
    picture: (name) => `${name}: obris i elektrane`,
    caption: {
      size: "Puni krug je elektrana u radu, njegova veličina je snaga, a boja izvor.",
      planned: "Isprekidani krug je projekt u gradnji ili u planu, često na približnom mjestu.",
      missing: (count) => `Bez imena, pa nisu na slici: ${count}.`,
    },
    openMap: "Otvori županiju na karti",
    openMapText: "elektrane, dalekovodi i trafostanice, uz filtre i pojedinosti",
    byKind: "Elektrane u radu po vrsti",
    byKindColumns: ["Vrsta", "Elektrane u radu", "Poznata snaga", "Bez poznate snage"],
    withoutPower: (count) => `Bez poznate snage: ${count}. U zbroj nisu uračunate.`,
    all: "Popis elektrana u radu",
    columns: ["Elektrana", "Vrsta", "Snaga", "U radu od"],
    rest: (count) => `Prikaži ostale (${count})`,
    nameless: (count) => `Bez upisanog imena i snage: ${count}. Nisu na popisu, ali su ubrojene.`,
    battery: "Među elektrane su, kao i na karti, ubrojeni i baterijski spremnici.",
    unnamed: (kind) => `${kind} bez imena`,
    roughly: "približan položaj",
    planned: "Što se gradi i planira?",
    plannedColumns: ["Projekt", "Vrsta", "Snaga", "Stanje", "Godina u izvoru"],
    plannedNote:
      "Najava nije dozvola ni početak gradnje. Projekt s približnim položajem mogao bi biti i u susjednoj županiji.",
    followed: "Najavljene rokove pratimo na zasebnoj stranici za ove projekte:",
    and: " i ",
    grid: {
      heading: "Trafostanice visokog napona",
      columns: ["Najviši napon", "Trafostanice"],
      note: "Ubrojena su i rasklopišta uz elektrane. Manje trafostanice i one bez upisanog napona nisu.",
    },
    chargers: {
      heading: "Punionice za električne aute",
      columns: ["Brzina", "Punionice"],
      fast: "sigurno brze (50 kW i više)",
      slow: "sporije",
      unknown: "brzina nije poznata",
      note: "Punionice u radu zabilježene u izvorima, bez privatnih. Stvarni broj može biti veći.",
    },
    cities: { heading: "Gradovi u županiji", air: "zrak zimi", use: "potrošnja struje" },
    about: {
      heading: "Odakle su podaci i što ne govore?",
      items: (borders) => [
        "Ovdje je snaga elektrana, a ne proizvodnja: podataka o proizvedenoj ni potrošenoj struji po županijama nemamo.",
        "Male krovne sunčane elektrane većinom nisu na karti, pa je stvarna snaga veća.",
        "Elektrana na granici ubraja se u županiju u kojoj je njezina točka na karti.",
        "Reverzibilne hidroelektrane nisu ubrojene među obnovljive izvore.",
        "Nekoliko je zapisa upisano ručno prema javnim izvorima; izvor je naveden uz objekt na karti.",
        `Granice županija preuzete su iz OpenStreetMapa ${borders}, a obala na slici iz Natural Eartha.`,
      ],
      osm: "© OpenStreetMap contributors (ODbL)",
      gem: "Global Energy Monitor (CC BY 4.0)",
    },
    others: "Sve županije",
    link: "Elektrane po županijama",
    ownLink: (name) => `Sve elektrane: ${name}`,
    keywords: ["poznata snaga elektrana u radu", "broj elektrana", "udio obnovljivih izvora u snazi"],
  },
  en: {
    list: {
      title: "Croatia's counties by power plant capacity",
      heading: "Power plants by county in Croatia",
      crumb: "Counties",
      description: (largest, power) =>
        `How many power plants each Croatian county has and their capacity. The most: ${largest}, ${power}.`,
      lead: (place, power, total, share) =>
        `The most known capacity is in ${place}: ${power} of the ${total} in all counties (${share}). Each county has a page with its plants, planned projects, grid and charging stations.`,
      note: "Only the capacity of plants in operation is added up, where it is known. It is not the electricity generated: there is no data on that by county. The City of Zagreb is both a city and a county.",
      ranking: "By known capacity",
      rowDetail: (plants, share) => `${plants}, ${share} renewable`,
      columns: [
        "County",
        "Plants in operation",
        "Known capacity",
        "Renewable share",
        "Under construction and planned",
      ],
      legend:
        "The renewable share is of the known capacity. Pumped-storage plants do not count as renewable.",
      link: "Power plants by county in Croatia",
    },
    title: (name) => `${name}: power plants, grid and charging`,
    heading: (name) => `Energy in ${name}`,
    description: (place, plants, power) =>
      `${place}, Croatia: ${plants} in operation, known capacity ${power}.`,
    finding: (place, plants, _few, power, rank) =>
      `In ${place}, ${plants} in operation have a total known capacity of ${power}${rank}.`,
    noPower: (place, plants) =>
      `The map has ${plants} in operation in ${place}, but the sources do not state the capacity.`,
    none: (place) => `The map has no power plant in operation in ${place}.`,
    overview: "An overview of its power plants, planned projects, substations and charging stations.",
    most: ", more than in any other county",
    least: ", less than in any other county",
    renewable: {
      all: "All of that capacity is renewable.",
      none: "None of that capacity is renewable.",
      some: (share) => `Renewable sources make up ${share} of it.`,
    },
    largest: (name, power) => `The largest plant: ${name} (${power}).`,
    over: "over",
    under: "under",
    figures: {
      running: "Known capacity in operation",
      rank: (rank, of) => `number ${rank} of ${of} by capacity`,
      planned: "Under construction and planned",
      grid: "Substations",
      gridNote: "110 kV and above",
      chargers: "Car charging stations",
    },
    plants: ["power plant", "power plants", "power plants"],
    projects: ["project", "projects", "projects"],
    surelyFast: ["known to be fast", "known to be fast", "known to be fast"],
    onMap: "Where are the power plants?",
    picture: (name) => `${name}: its outline and power plants`,
    caption: {
      size: "A full circle is a plant in operation, its size the capacity and its colour the source.",
      planned: "A dashed circle is a project under construction or planned, often at an approximate place.",
      missing: (count) => `Without a name and so not drawn: ${count}.`,
    },
    openMap: "Open the county on the map",
    openMapText: "plants, lines and substations, with filters and details",
    byKind: "Plants in operation by type",
    byKindColumns: ["Type", "Plants in operation", "Known capacity", "Capacity not known"],
    withoutPower: (count) => `Capacity not known: ${count}. They are not in the sum.`,
    all: "Plants in operation",
    columns: ["Plant", "Type", "Capacity", "Running since"],
    rest: (count) => `Show the rest (${count})`,
    nameless: (count) => `Without a recorded name and capacity: ${count}. Counted, but not in the list.`,
    battery: "As on the map, battery storage is counted among the plants.",
    unnamed: (kind) => `Unnamed ${kind}`,
    roughly: "approximate place",
    planned: "What is being built and planned?",
    plannedColumns: ["Project", "Type", "Capacity", "State", "Year in the source"],
    plannedNote:
      "An announcement is neither a permit nor the start of construction. A project with an approximate place may stand in the neighbouring county.",
    followed: "We follow the announced dates of these projects on a page of their own:",
    and: " and ",
    grid: {
      heading: "High-voltage substations",
      columns: ["Highest voltage", "Substations"],
      note: "Switchyards beside power plants are counted too. Smaller substations and those with no recorded voltage are not.",
    },
    chargers: {
      heading: "Charging stations for electric cars",
      columns: ["Speed", "Stations"],
      fast: "known to be fast (50 kW or more)",
      slow: "slower",
      unknown: "speed not known",
      note: "Stations in operation recorded in the sources, without private ones. The real number may be higher.",
    },
    cities: { heading: "Cities in the county", air: "winter air", use: "electricity use" },
    about: {
      heading: "Where is the data from, and what does it not say?",
      items: (borders) => [
        "This is the capacity of power plants, not generation: we have no data on electricity generated or used by county.",
        "Most small rooftop solar plants are not on the map, so the real capacity is higher.",
        "A plant on a border counts in the county its point on the map lies in.",
        "Pumped-storage plants do not count as renewable.",
        "A few records were added by hand from public sources; the map names the source of each.",
        `The county borders were taken from OpenStreetMap on ${borders}, the coast in the picture from Natural Earth.`,
      ],
      osm: "© OpenStreetMap contributors (ODbL)",
      gem: "Global Energy Monitor (CC BY 4.0)",
    },
    others: "All counties",
    link: "Power plants by county in Croatia",
    ownLink: (name) => `All power plants: ${name}`,
    keywords: ["known capacity of plants in operation", "number of plants", "renewable share of capacity"],
  },
};

const isRenewable = (technology: Technology): boolean => RENEWABLE.includes(technology);
const powerOf = (plants: readonly CountyPlant[]): number =>
  plants.reduce((sum, plant) => sum + (plant.capacityMw ?? 0), 0);
/** The largest first, those without a capacity last, then by name. */
const bySize = (a: CountyPlant, b: CountyPlant): number =>
  (b.capacityMw ?? -1) - (a.capacityMw ?? -1) || (a.name ?? "~").localeCompare(b.name ?? "~", "hr");

interface County {
  data: CountyData;
  running: CountyPlant[];
  projects: CountyPlant[];
  /** known capacity in operation, MW */
  mw: number;
  /** of it renewable, 0–1; null when no capacity is known */
  renewable: number | null;
  /** 1 for the most capacity */
  rank: number;
}

/** Every county that has an address here, the most capacity first. */
function ranked(counties: Counties): County[] {
  const all = counties.counties
    .filter((data) => data.code in COUNTIES)
    .map((data) => {
      const running = data.plants.filter((plant) => plant.status === "operating").sort(bySize);
      const mw = powerOf(running);
      return {
        data,
        running,
        projects: data.plants
          .filter((plant) => plant.status !== "operating")
          .sort((a, b) => a.status.localeCompare(b.status) || bySize(a, b)),
        mw,
        renewable: mw > 0 ? powerOf(running.filter((plant) => isRenewable(plant.technology))) / mw : null,
      };
    })
    .sort((a, b) => b.mw - a.mw || a.data.code.localeCompare(b.data.code));
  return all.map((county) => ({ ...county, rank: all.filter((each) => each.mw > county.mw).length + 1 }));
}

/** "Splitsko-dalmatinska županija" / "Split-Dalmatia County" */
const nameOf = (data: CountyData, lang: Lang): string =>
  lang === "hr" ? data.name : (COUNTIES[data.code]?.name ?? data.name);

/** After "u": "Splitsko-dalmatinskoj županiji", "Gradu Zagrebu"; after "in": "the City of Zagreb". */
export function placeName(name: string, lang: Lang): string {
  if (lang === "en") return name.startsWith("City of") ? `the ${name}` : name;
  return name === "Grad Zagreb" ? "Gradu Zagrebu" : name.replace(/a županija$/, "oj županiji");
}

const pathOf = (code: string, lang: Lang): string => PATHS[lang].county(COUNTIES[code]?.[lang] ?? "");

/** Megawatts as elsewhere, but a plant of 30 kW does not read "0 MW". */
const power = (mw: number, i18n: I18n): string =>
  mw > 0 && mw < 1 ? `${i18n.number(mw, 2)} ${i18n.t("unitMw")}` : i18n.power(mw);

/** A share that is not whole never reads as if it were: 99.97 % is "over 99 %". */
function shareText(share: number, i18n: I18n, copy: CountyCopy): string {
  if (share < 1 && share >= 0.9995) return `${copy.over} ${i18n.percent(0.99)}`;
  if (share > 0 && share < 0.0005) return `${copy.under} ${i18n.percent(0.01)}`;
  return i18n.percent(share);
}

const capital = (text: string): string => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** Everything the county pages look up by a plant's id, worked out once per release. */
interface Lookup {
  hits: Map<string, SearchHit>;
  countyOf: Map<string, CountyData>;
}
const lookups = new WeakMap<Counties, Lookup>();
function lookup(site: SiteData, counties: Counties): Lookup {
  let found = lookups.get(counties);
  if (!found) {
    const countyOf = new Map(
      counties.counties.flatMap((data) => data.plants.map((plant) => [plant.id, data] as const)),
    );
    const hits = new Map(
      site.index.rows.flatMap((row): [string, SearchHit][] => {
        const hit = toHit(row);
        return countyOf.has(hit.id) ? [[hit.id, hit]] : [];
      }),
    );
    found = { hits, countyOf };
    lookups.set(counties, found);
  }
  return found;
}

const ringsOf = (code: string): Ring[] =>
  ((outlines.counties as Record<string, number[][][]>)[code] ?? []).map((ring) =>
    ring.map(([lon = 0, lat = 0]) => [lon, lat] as const),
  );

/** The map's view that holds the whole county ("lat,lon,zoom"). */
export function viewOf(code: string): string {
  const points = ringsOf(code).flat();
  const [lons, lats] = [points.map(([lon]) => lon), points.map(([, lat]) => lat)];
  const [west, east] = [Math.min(...lons), Math.max(...lons)];
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const lat = (south + north) / 2;
  // MapLibre's world is 512 pixels wide at zoom 0; a degree of latitude is longer by 1/cos on Mercator
  const widest = Math.max(east - west, (north - south) / Math.cos((lat * Math.PI) / 180));
  const zoom = Math.log2((VIEW_PX * 360) / (512 * widest));
  return `${lat.toFixed(3)},${((west + east) / 2).toFixed(3)},${zoom.toFixed(1)}`;
}

class Words {
  readonly copy: CountyCopy;
  readonly i18n: I18n;
  constructor(
    readonly site: SiteData,
    readonly counties: Counties,
    readonly lang: Lang,
  ) {
    this.copy = COPY[lang];
    this.i18n = createI18n(lang);
  }

  name(plant: CountyPlant): string {
    if (plant.name !== null) return this.i18n.plantName(plant.name, plant.nameHr);
    const unnamed = this.copy.unnamed(PAGE_COPY[this.lang].asset.plant[plant.technology]);
    return capital(unnamed);
  }

  /** The linked name as a table's first cell, with a word when its place is only roughly known. */
  cell(plant: CountyPlant): string {
    return this.linked(plant) + (plant.approximate ? `, ${e(this.copy.roughly)}` : "");
  }

  /** The name, linked to the plant's page or to its place on the map. */
  linked(plant: CountyPlant): string {
    const name = e(this.name(plant));
    const hit = lookup(this.site, this.counties).hits.get(plant.id);
    if (!hit) return name;
    const href = pageWorthy(hit)
      ? PATHS[this.lang].asset(assetSlug(hit.id))
      : mapLink(this.lang, {
          sel: hit.id,
          v: `${hit.lat.toFixed(4)},${hit.lon.toFixed(4)},${String(ASSET_ZOOM)}`,
        });
    return `<a href="${e(href)}">${name}</a>`;
  }

  capacity(plant: CountyPlant): string {
    return plant.capacityMw === null
      ? PAGE_COPY[this.lang].labels.notStated
      : power(plant.capacityMw, this.i18n);
  }

  state(plant: CountyPlant): string {
    return plant.status === "planned" && plant.plannedPhase !== null
      ? this.i18n.t(`phase_${plant.plannedPhase}`)
      : this.i18n.t(`status_${plant.status}`).toLocaleLowerCase(this.lang);
  }
}

/** What the page says first: how many plants run, their capacity and place among the counties, and the largest. */
function findings(county: County, all: readonly County[], words: Words): string[] {
  const { copy, i18n, lang } = words;
  const place = placeName(nameOf(county.data, lang), lang);
  const count = county.running.length;
  if (count === 0) return [copy.none(place)];
  const plants = counted(lang, count, copy.plants);
  const few = new Intl.PluralRules(lang).select(count) === "few";
  if (county.mw === 0) return [copy.noPower(place, plants, few)];
  const alone = all.filter((each) => each.mw === county.mw).length === 1 && all.length > 1;
  const rank = !alone ? "" : county.rank === 1 ? copy.most : county.rank === all.length ? copy.least : "";
  const share = county.renewable ?? 0;
  const [largest] = county.running;
  return [
    copy.finding(place, plants, few, power(county.mw, i18n), rank),
    share === 1
      ? copy.renewable.all
      : share === 0
        ? copy.renewable.none
        : copy.renewable.some(shareText(share, i18n, copy)),
    ...(largest && count > 1 ? [copy.largest(words.name(largest), words.capacity(largest))] : []),
  ];
}

function pictureSection(county: County, words: Words): Section[] {
  const { site, copy, i18n, lang } = words;
  if (!site.outlines) return [];
  const { hits } = lookup(site, words.counties);
  const dots = county.data.plants.flatMap((plant): PictureDot[] => {
    const hit = hits.get(plant.id);
    const planned = plant.status !== "operating";
    return hit
      ? [
          {
            lon: hit.lon,
            lat: hit.lat,
            tech: plant.technology,
            mw: plant.capacityMw,
            planned,
            title: `${words.name(plant)}, ${words.capacity(plant)}${planned ? `, ${words.state(plant)}` : ""}`,
          },
        ]
      : [];
  });
  const missing = county.data.plants.length - dots.length;
  const caption = [
    ...(dots.some((dot) => !dot.planned) ? [copy.caption.size] : []),
    ...(dots.some((dot) => dot.planned) ? [copy.caption.planned] : []),
    ...(missing > 0 ? [copy.caption.missing(i18n.number(missing))] : []),
  ].join(" ");
  const html = areaPicture(site.outlines, ringsOf(county.data.code), dots, {
    label: copy.picture(nameOf(county.data, lang)),
    caption,
  });
  return html === "" ? [] : [{ heading: copy.onMap, html }];
}

function kindSection(county: County, words: Words): Section[] {
  const { copy, i18n, lang } = words;
  const { running, mw } = county;
  if (running.length === 0) return [];
  const rows = [...new Set(running.map((plant) => plant.technology))]
    .map((technology) => {
      const plants = running.filter((plant) => plant.technology === technology);
      const unknown = plants.filter((plant) => plant.capacityMw === null).length;
      return { technology, count: plants.length, mw: powerOf(plants), unknown };
    })
    .sort((a, b) => b.mw - a.mw || b.count - a.count);
  const amount = (row: { mw: number }): string =>
    row.mw === 0 ? PAGE_COPY[lang].labels.notStated : power(row.mw, i18n);
  const chart =
    mw > 0
      ? mixBar(rows.map((row) => ({ tech: row.technology, value: row.mw }))) +
        sourceBars(
          rows.map((row) => ({
            tech: row.technology,
            name: i18n.technology(row.technology),
            amount: amount(row),
            share: row.mw > 0 ? shareText(row.mw / mw, i18n, copy) : "",
            value: row.mw,
            before: null,
            change: counted(lang, row.count, copy.plants),
          })),
          { now: "", before: "" },
        )
      : "";
  const figures = table(
    copy.byKindColumns,
    rows.map((row) => [
      i18n.technology(row.technology),
      i18n.number(row.count),
      amount(row),
      i18n.number(row.unknown),
    ]),
  );
  const unknown = running.filter((plant) => plant.capacityMw === null).length;
  return [
    {
      heading: copy.byKind,
      html:
        (chart ? chart + tableBehind(CHART_COPY[lang].table, figures) : figures) +
        (unknown > 0 && mw > 0 ? `<p>${e(copy.withoutPower(i18n.number(unknown)))}</p>` : ""),
    },
  ];
}

function runningSection(county: County, words: Words): Section[] {
  const { copy, i18n } = words;
  // a plant with neither a name nor a capacity has nothing to say in a row of its own
  const told = county.running.filter((plant) => plant.name !== null || plant.capacityMw !== null);
  const silent = county.running.length - told.length;
  if (told.length === 0) return [];
  const rows = (plants: readonly CountyPlant[]): string =>
    linkedTable(
      copy.columns,
      plants.map((plant): [string, ...string[]] => [
        words.cell(plant),
        i18n.technology(plant.technology),
        words.capacity(plant),
        plant.year === null ? "–" : String(plant.year),
      ]),
    );
  // two or three more are shown at once: a click for so few would be a nuisance
  const cut = told.length > SHOWN_PLANTS + 3 ? SHOWN_PLANTS : told.length;
  const rest = told.slice(cut);
  return [
    {
      heading: copy.all,
      html:
        rows(told.slice(0, cut)) +
        (rest.length > 0 ? tableBehind(copy.rest(i18n.number(rest.length)), rows(rest)) : "") +
        (silent > 0 ? `<p>${e(copy.nameless(i18n.number(silent)))}</p>` : "") +
        (county.running.some((plant) => plant.technology === "battery") ? `<p>${e(copy.battery)}</p>` : ""),
    },
  ];
}

function projectSection(county: County, words: Words): Section[] {
  const { site, copy, i18n, lang } = words;
  if (county.projects.length === 0) return [];
  const followed = county.projects
    .filter((plant) => projectLink(site, lang, plant.id).length > 0)
    .map((plant) => `<a href="${PATHS[lang].promises}#${assetSlug(plant.id)}">${e(words.name(plant))}</a>`);
  return [
    {
      heading: copy.planned,
      html:
        linkedTable(
          copy.plannedColumns,
          county.projects.map((plant): [string, ...string[]] => [
            words.cell(plant),
            i18n.technology(plant.technology),
            words.capacity(plant),
            words.state(plant),
            plant.year === null ? "–" : String(plant.year),
          ]),
        ) +
        `<p>${e(copy.plannedNote)}</p>` +
        (followed.length > 0 ? `<p>${e(copy.followed)} ${listed(followed, copy.and)}.</p>` : ""),
    },
  ];
}

const gridCount = ({ substations }: CountyData): number =>
  substations["400"] + substations["220"] + substations["110"];
const chargerCount = ({ chargers }: CountyData): number => chargers.fast + chargers.slow + chargers.unknown;

function gridSection({ data }: County, words: Words): Section[] {
  const { site, copy, i18n, lang } = words;
  if (gridCount(data) === 0) return [];
  const rows = (["400", "220", "110"] as const).flatMap((level) =>
    data.substations[level] > 0
      ? [[`${level} ${i18n.t("unitKv")}`, i18n.number(data.substations[level])]]
      : [],
  );
  const capacity = site.capacity
    ? `<p><a href="${PATHS[lang].capacity}">${e(CAPACITY_COPY[lang].linkText)}</a></p>`
    : "";
  return [
    {
      heading: copy.grid.heading,
      html: `${table(copy.grid.columns, rows)}<p>${e(copy.grid.note)}</p>${capacity}`,
    },
  ];
}

function chargerSection({ data }: County, words: Words): Section[] {
  const { site, copy, i18n, lang } = words;
  if (chargerCount(data) === 0) return [];
  const { chargers } = copy;
  const rows = [
    [chargers.fast, i18n.number(data.chargers.fast)],
    [chargers.slow, i18n.number(data.chargers.slow)],
    [chargers.unknown, i18n.number(data.chargers.unknown)],
  ];
  const links = chargerLinks(site, lang);
  return [
    {
      heading: chargers.heading,
      html:
        `${table(chargers.columns, rows)}<p>${e(chargers.note)}</p>` +
        (links.length > 0 ? `<p>${links.join("")}</p>` : ""),
    },
  ];
}

/** The county's cities with a page of their own: about their winter air, or about the electricity they use. */
function citySection({ data }: County, words: Words): Section[] {
  const { site, copy, lang } = words;
  const air = (site.air?.cities ?? [])
    .filter(({ city }) => AIR_CITIES[city.id] === data.code && hasAirPage(site, city.id))
    .map(({ city }) => ({
      name: airCityName(lang, city),
      href: PATHS[lang].airCity(city.id),
      about: copy.cities.air,
    }));
  const use = site.index.rows.flatMap((row) => {
    if (USE_CITIES[row[0]] !== data.code) return [];
    const hit = toHit(row);
    return pageWorthy(hit)
      ? [{ name: hit.name, href: PATHS[lang].asset(assetSlug(hit.id)), about: copy.cities.use }]
      : [];
  });
  const cities = [...air, ...use].sort((a, b) => a.name.localeCompare(b.name, lang));
  return cities.length === 0
    ? []
    : [
        {
          heading: copy.cities.heading,
          html: list(
            cities.map(({ name, href, about }) => `<a href="${e(href)}">${e(name)}: ${e(about)}</a>`),
            "links",
          ),
        },
      ];
}

function aboutSection(words: Words): Section {
  const { site, copy, counties, i18n, lang } = words;
  return {
    heading: copy.about.heading,
    html: list([
      // a Croatian date ends in a full stop, which a comma after it does not take away
      ...copy.about.items(i18n.date(counties.bordersRetrievedAt)).map((item) => e(item)),
      `<a href="${SOURCE_TERMS.osm}">${e(copy.about.osm)}</a>, <a href="${SOURCE_TERMS.ccBy}">${e(copy.about.gem)}</a>`,
      ...promiseLinks(site, lang, "HR"),
    ]),
  };
}

function dataset(
  words: Words,
  path: string,
  name: string,
  description: string,
  place: string,
): Record<string, unknown> {
  const { site, copy, i18n, lang } = words;
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name,
    description,
    inLanguage: lang,
    ...DATASET_LICENSE,
    isAccessibleForFree: true,
    dateModified: site.current.createdAt,
    temporalCoverage: snapshotDay(site),
    spatialCoverage: {
      "@type": "Place",
      name: place,
      address: { "@type": "PostalAddress", addressCountry: "HR" },
    },
    variableMeasured: copy.keywords.map((each) => ({ "@type": "PropertyValue", name: each })),
    creator: publisher(site, i18n),
    ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
  };
}

const countyList = (all: readonly County[], lang: Lang): string =>
  list(
    [...all]
      .sort((a, b) => nameOf(a.data, lang).localeCompare(nameOf(b.data, lang), lang))
      .map(({ data }) => `<a href="${pathOf(data.code, lang)}">${e(nameOf(data, lang))}</a>`),
    "links",
  );

function countyPage(county: County, all: readonly County[], words: Words): StaticPage {
  const { site, copy, i18n, lang } = words;
  const { data, running, projects, mw } = county;
  const name = nameOf(data, lang);
  const place = placeName(name, lang);
  const path = pathOf(data.code, lang);
  const said = findings(county, all, words);
  const plants = counted(lang, running.length, copy.plants);
  const few = new Intl.PluralRules(lang).select(running.length) === "few";
  const description =
    mw > 0
      ? composed(capital(copy.description(place, plants, power(mw, i18n), few)), said.slice(1))
      : composed(said[0] ?? "", [copy.overview]);
  const [runningValue, runningUnit] = splitUnit(power(mw, i18n));
  const [projectValue, projectUnit] = splitUnit(power(powerOf(projects), i18n));
  return {
    path,
    lang,
    alternatePath: pathOf(data.code, other(lang)),
    title: copy.title(name),
    description,
    heading: copy.heading(lang === "hr" ? name : place),
    crumb: name,
    lead: `<p>${e(said.join(" "))}</p>`,
    figures: keyFigures(
      [
        ...(mw > 0
          ? [
              {
                label: copy.figures.running,
                value: runningValue,
                unit: runningUnit,
                note: copy.figures.rank(i18n.number(county.rank), i18n.number(all.length)),
              },
            ]
          : []),
        ...(powerOf(projects) > 0
          ? [
              {
                label: copy.figures.planned,
                value: projectValue,
                unit: projectUnit,
                note: counted(lang, projects.length, copy.projects),
              },
            ]
          : []),
        {
          label: copy.figures.grid,
          value: i18n.number(gridCount(data)),
          unit: "",
          note: copy.figures.gridNote,
        },
        {
          label: copy.figures.chargers,
          value: i18n.number(chargerCount(data)),
          unit: "",
          note: counted(lang, data.chargers.fast, copy.surelyFast),
        },
      ],
      CHART_COPY[lang].figures,
    ),
    doors: [
      {
        href: mapLink(lang, { v: viewOf(data.code) }),
        title: copy.openMap,
        text: copy.openMapText,
        icon: icon(MapIcon),
      },
    ],
    sections: [
      ...pictureSection(county, words),
      ...kindSection(county, words),
      ...runningSection(county, words),
      ...projectSection(county, words),
      ...gridSection(county, words),
      ...chargerSection(county, words),
      ...citySection(county, words),
      aboutSection(words),
    ],
    jsonLd: [dataset(words, path, copy.title(name), description, name)],
    lastModified: site.current.createdAt,
    breadcrumbs: [home(lang), croatiaCrumb(lang), { name: copy.list.crumb, path: PATHS[lang].counties }],
    nav: { heading: copy.others, html: countyList(all, lang) },
  };
}

function listPage(all: readonly County[], words: Words): StaticPage {
  const { site, copy, i18n, lang } = words;
  const path = PATHS[lang].counties;
  const total = all.reduce((sum, county) => sum + county.mw, 0);
  const [first] = all;
  const linked = ({ data }: County): string =>
    `<a href="${pathOf(data.code, lang)}">${e(nameOf(data, lang))}</a>`;
  const share = (county: County): string =>
    county.renewable === null ? "–" : shareText(county.renewable, i18n, copy);
  const known = (county: County): string =>
    county.mw > 0 ? power(county.mw, i18n) : PAGE_COPY[lang].labels.notStated;
  const top = first?.mw ?? 0;
  const place = first ? placeName(nameOf(first.data, lang), lang) : "";
  const description =
    first && top > 0
      ? copy.list.description(nameOf(first.data, lang), power(top, i18n))
      : `${copy.list.heading}.`;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].counties,
    title: copy.list.title,
    description,
    heading: copy.list.heading,
    crumb: copy.list.crumb,
    lead: [
      ...(top > 0
        ? [
            copy.list.lead(
              lang === "hr" ? `u ${place}` : place,
              power(top, i18n),
              power(total, i18n),
              i18n.percent(top / total),
            ),
          ]
        : []),
      copy.list.note,
    ]
      .map((text) => `<p>${e(text)}</p>`)
      .join(""),
    sections: [
      {
        heading: copy.list.ranking,
        html:
          rankBars(
            all.map((county) => ({
              name: linked(county),
              value: top > 0 ? county.mw / top : 0,
              text: known(county),
              detail: copy.list.rowDetail(counted(lang, county.running.length, copy.plants), share(county)),
            })),
            true,
          ) +
          `<p>${e(copy.list.legend)}</p>` +
          tableBehind(
            CHART_COPY[lang].table,
            linkedTable(
              copy.list.columns,
              all.map((county): [string, ...string[]] => [
                linked(county),
                i18n.number(county.running.length),
                known(county),
                share(county),
                powerOf(county.projects) > 0 ? power(powerOf(county.projects), i18n) : "–",
              ]),
            ),
          ),
      },
      aboutSection(words),
    ],
    jsonLd: [dataset(words, path, copy.list.title, description, i18n.country("HR"))],
    lastModified: site.current.createdAt,
    breadcrumbs: [home(lang), croatiaCrumb(lang)],
  };
}

/** The list and a page per county, in both languages; none while the build has no such file. */
export function countyPages(site: SiteData): StaticPage[] {
  const { counties } = site;
  if (!counties) return [];
  const all = ranked(counties);
  if (all.length === 0) return [];
  return LANGS.flatMap((lang) => {
    const words = new Words(site, counties, lang);
    return [listPage(all, words), ...all.map((county) => countyPage(county, all, words))];
  });
}

/** The link to the list, for the home page and Croatia's. */
export const countiesLinks = (site: SiteData, lang: Lang): string[] =>
  site.counties ? [`<a href="${PATHS[lang].counties}">${e(COPY[lang].link)}</a>`] : [];

/** From a plant's own page to its county's; empty for anything the counties do not list. */
export function countyLink(site: SiteData, lang: Lang, id: string): string[] {
  const data = site.counties ? lookup(site, site.counties).countyOf.get(id) : undefined;
  return data && data.code in COUNTIES
    ? [`<a href="${pathOf(data.code, lang)}">${e(COPY[lang].ownLink(nameOf(data, lang)))}</a>`]
    : [];
}
