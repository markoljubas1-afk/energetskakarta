/**
 * "Punionice u Hrvatskoj" (plan in tasks/todo.md, 2026-12-27): how many charging stations OpenStreetMap has
 * for Croatia, with a few at motorway rest areas kept by hand, how many of them are known to be fast, whose they are and how far the nearest fast one is from
 * each county seat. The speed of about half is unknown, so the page always says how many, ranks no countries
 * and never says that a place has no fast station, only that none is recorded.
 */
import { Map as MapIcon, MapPin, Zap } from "lucide-react";

import { NEAREST_WITHIN_KM, nearestFast, type FastChargers } from "../data/fastChargers";
import type { ChargerStats } from "../data/stats";
import { isOneOf, SCOPE_COUNTRIES, SOCKET_KINDS } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { keyFigures } from "./charts";
import { COUNTY_SEATS } from "./countySeats";
import { KOSOVO_NOTE } from "./kosovo";
import { SOURCE_TERMS } from "./license";
import { counted, e, linkedTable, list, table, type Forms } from "./markup";
import { motorwayTeaser } from "./motorwayPages";
import { icon } from "./pageDoors";
import { croatiaCrumb, home, mapLink, other, PATHS, publisher, type SiteData, type StaticPage } from "./site";

interface ChargerCopy {
  title: string;
  heading: string;
  /** as the object of "ima": "ima 581 upisanu punionicu" */
  stations: Forms;
  description: (stations: string, fast: string) => string;
  lead: (stations: string, fast: string, unknown: string, read: string) => string;
  caveat: string;
  /** what the hand-kept list added and completed; said only when it did */
  byHand: (added: string, completed: string) => string;
  figures: { label: string; stations: string; fast: string; unknown: string };
  doors: { all: [string, string]; fast: [string, string]; nearest: [string, (button: string) => string] };
  fast: { heading: string; text: string; known: (fast: string, slower: string, unknown: string) => string };
  operators: {
    heading: string;
    columns: string[];
    missing: (count: string, share: string) => string;
    mixed: string;
  };
  sockets: { heading: string; columns: string[]; note: string };
  seats: {
    heading: string;
    within: (count: string, all: string) => string;
    farthest: (name: string, distance: string) => string;
    columns: string[];
    none: string;
    unnamed: string;
    note: string;
  };
  countries: { heading: string; columns: string[]; note: string };
  source: { heading: string; items: string[]; seats: string; add: string };
  link: string;
}

const COPY: Record<Lang, ChargerCopy> = {
  hr: {
    title: "Punionice za električna vozila u Hrvatskoj: broj i karta",
    heading: "Punionice za električna vozila u Hrvatskoj",
    stations: ["upisanu punionicu", "upisane punionice", "upisanih punionica"],
    description: (stations, fast) =>
      `Hrvatska ima ${stations} za električna vozila, a brzih je ${fast}. Mreže, priključci, udaljenost do najbliže brze i karta.`,
    lead: (stations, fast, unknown, read) =>
      `Hrvatska ima ${stations} za električna vozila u pogonu. Brzih je ${fast}, a brzina nije poznata za njih ${unknown}. Podaci su preuzeti iz OpenStreetMapa ${read}`,
    caveat:
      "To je broj upisanih punionica, a ne službeni registar. Stvarni broj može biti drukčiji, a jedno mjesto može biti upisano kao više punionica.",
    byHand: (added, completed) =>
      `Neke punionice na odmorištima autocesta OpenStreetMap nema ili im ne navodi brzinu. Zato vodimo i vlastiti popis prema objavljenim izvorima: dodanih je ${added}, a dopunjenih ${completed}. Izvor i datum provjere pišu na kartici punionice na karti.`,
    figures: {
      label: "Ključne brojke",
      stations: "Upisanih punionica",
      fast: "Brzih",
      unknown: "Brzina nije poznata",
    },
    doors: {
      all: ["Sve punionice na karti", "karta Hrvatske s uključenim slojem punionica"],
      fast: ["Samo brze punionice", "ista karta, a prikazane su samo punionice za koje se zna da su brze"],
      nearest: [
        "Pronađi najbližu",
        (button) =>
          `na karti u Filtrima, ispod sloja punionica, odaberite „${button}”; lokacija ostaje u pregledniku`,
      ],
    },
    fast: {
      heading: "Što je brza punionica?",
      text: "Ovdje je brza punionica ona snage 50 kW ili više. Ako snaga nije upisana, brzom se smatra punionica s priključkom CCS, CHAdeMO ili Tesla Supercharger, koji puni istosmjernom strujom.",
      known: (fast, slower, unknown) =>
        `Upisanih brzih punionica je ${fast}, sporijih ${slower}, a za ${unknown} nisu upisani ni snaga ni priključak, pa se ne zna jesu li brze.`,
    },
    operators: {
      heading: "Tko ima najviše punionica u Hrvatskoj?",
      columns: ["Mreža ili operater", "Punionica", "Brzih"],
      missing: (count, share) =>
        `Punionica bez upisanog operatera: ${count} (${share}), pa neka mreža može imati i više.`,
      mixed:
        "U OpenStreetMapu se kao operater ponekad navodi vlasnik mjesta, primjerice trgovina, a ne mreža punjenja.",
    },
    sockets: {
      heading: "Koje priključke imaju punionice?",
      columns: ["Priključak", "Punionica"],
      note: "Punionica s više vrsta priključaka broji se kod svake od njih. Priključci nisu upisani za sve punionice.",
    },
    seats: {
      heading: "Koliko je daleko najbliža brza punionica?",
      within: (count, all) =>
        `Upisanu brzu punionicu unutar 10 km zračne udaljenosti ima ${count} od ${all} županijskih središta.`,
      farthest: (name, distance) => `Najveća udaljenost: ${name}, ${distance}.`,
      columns: ["Središte županije", "Do najbliže brze", "Operater", "Bliže, nepoznate brzine"],
      none: `više od ${String(NEAREST_WITHIN_KM)} km`,
      unnamed: "nije upisan",
      note: "Udaljenost je zračna i mjeri se od središta grada. Velika udaljenost znači da bliže nijedna brza punionica nije upisana, a ne da je nema: zadnji stupac pokazuje koliko je bližih punionica kojima brzina nije poznata. Punionice koje nisu javne ovdje se ne računaju.",
    },
    countries: {
      heading: "Punionice u Hrvatskoj i susjedstvu",
      columns: ["Zemlja", "Punionica", "Brzih", "Brzina nepoznata"],
      note: "Ovo nije poredak zemalja. Udio punionica nepoznate brzine jako se razlikuje, pa brojke govore i o tome koliko je podataka upisano, a ne samo koliko punionica ima.",
    },
    source: {
      heading: "Odakle su podaci i što ne govore?",
      items: [
        "Podaci ne govore je li punionica slobodna ili u kvaru ni koliko punjenje stoji.",
        "Ukupan broj uključuje i punionice namijenjene samo kupcima i gostima te nekoliko onih koje nisu javne.",
        "Datum puštanja u rad rijetko je upisan, pa stranica ne prikazuje kretanje broja kroz godine.",
      ],
      seats: "Položaji županijskih središta: GeoNames (CC BY 4.0)",
      add: "Nedostaje punionica ili podatak? Dopunite ga u OpenStreetMapu, a karta ga preuzima s tjednom obradom.",
    },
    link: "Punionice za električna vozila u Hrvatskoj",
  },
  en: {
    title: "EV charging stations in Croatia: how many and where",
    heading: "Electric vehicle charging stations in Croatia",
    stations: ["recorded charging station", "recorded charging stations", "recorded charging stations"],
    description: (stations, fast) =>
      `Croatia has ${stations} for electric vehicles, ${fast} of them fast. Networks, plugs, the distance to the nearest fast one and a map.`,
    lead: (stations, fast, unknown, read) =>
      `Croatia has ${stations} for electric vehicles in operation. Of these, ${fast} are fast, and the speed of ${unknown} is not known. The data was taken from OpenStreetMap on ${read}`,
    caveat:
      "This is the number of recorded stations, not an official register. The real number may differ, and one place may be recorded as several stations.",
    byHand: (added, completed) =>
      `OpenStreetMap lacks some stations at motorway rest areas, or does not say how fast they are. We therefore also keep a list of our own from published sources: ${added} added and ${completed} completed. The station’s card on the map names the source and the day it was checked.`,
    figures: {
      label: "Key figures",
      stations: "Recorded stations",
      fast: "Fast",
      unknown: "Speed not known",
    },
    doors: {
      all: ["All charging stations on the map", "the map of Croatia with the charging stations layer on"],
      fast: ["Fast charging stations only", "the same map with only the stations known to be fast"],
      nearest: [
        "Find the nearest one",
        (button) =>
          `on the map, in Filters, choose “${button}” under the charging stations layer; your location stays in the browser`,
      ],
    },
    fast: {
      heading: "What is a fast charging station?",
      text: "Here a station is fast at 50 kW or more. Where no power is recorded, a station counts as fast when it has a CCS, CHAdeMO or Tesla Supercharger plug, which charge with direct current.",
      known: (fast, slower, unknown) =>
        `The recorded stations are ${fast} fast ones and ${slower} slower ones; for ${unknown} neither the power nor a plug is recorded, so their speed is not known.`,
    },
    operators: {
      heading: "Who has the most charging stations in Croatia?",
      columns: ["Network or operator", "Stations", "Fast"],
      missing: (count, share) =>
        `The operator is not recorded for ${count} stations (${share}), so a network may have more.`,
      mixed:
        "OpenStreetMap sometimes names the owner of the place as the operator, such as a shop, and not the charging network.",
    },
    sockets: {
      heading: "Which plugs do the stations have?",
      columns: ["Plug", "Stations"],
      note: "A station with several kinds of plug counts under each of them. Plugs are not recorded for every station.",
    },
    seats: {
      heading: "How far is the nearest fast charging station?",
      within: (count, all) =>
        `A recorded fast station lies within 10 km in a straight line for ${count} of the ${all} county seats.`,
      farthest: (name, distance) => `The largest distance: ${name}, ${distance}.`,
      columns: ["County seat", "To the nearest fast one", "Operator", "Nearer, speed not known"],
      none: `more than ${String(NEAREST_WITHIN_KM)} km`,
      unnamed: "not recorded",
      note: "The distance is a straight line from the centre of the town. A large distance means that no nearer fast station is recorded, not that there is none: the last column shows how many nearer stations have an unknown speed. Stations that are not public are left out here.",
    },
    countries: {
      heading: "Charging stations in Croatia and its neighbourhood",
      columns: ["Country", "Stations", "Fast", "Speed not known"],
      note: "This is not a ranking of countries. The share of stations with an unknown speed varies widely, so the figures also show how much has been recorded, not only how many stations there are.",
    },
    source: {
      heading: "Where is the data from, and what does it not say?",
      items: [
        "The data does not say whether a station is occupied or out of order, or what charging costs.",
        "The total includes stations for customers and guests only, and a few that are not public.",
        "The date a station opened is rarely recorded, so the page shows no change over the years.",
      ],
      seats: "Locations of the county seats: GeoNames (CC BY 4.0)",
      add: "Is a station or a detail missing? Add it to OpenStreetMap, and the map takes it over with its weekly update.",
    },
    link: "EV charging stations in Croatia",
  },
};

const OSM = "https://www.openstreetmap.org/copyright";
const GEONAMES = "https://www.geonames.org";
const NEAR_M = 10_000;
/** The map's view of Croatia: a country in the address filters the map but does not move it. */
const CROATIA_VIEW = "44.5,16.4,5.7";

interface ChargerSite {
  croatia: ChargerStats;
  countries: Record<string, ChargerStats>;
  fast: FastChargers;
}

/** Both files of a build that has them; without them there is no page and nothing links to it. */
function chargerSite(site: SiteData): ChargerSite | null {
  const countries = site.stats.chargers;
  const croatia = countries?.HR;
  return countries && croatia && croatia.count > 0 && site.fastChargers
    ? { croatia, countries, fast: site.fastChargers }
    : null;
}

/** One decimal under 10 km, whole kilometres above: a town's centre is no exacter place than that. */
const distance = (metres: number, i18n: I18n): string =>
  `${i18n.number(metres / 1000, metres < NEAR_M ? 1 : 0)} km`;

export interface SeatDistance {
  name: string;
  /** null: no recorded fast station within reach (NEAREST_WITHIN_KM) */
  metres: number | null;
  operator: string | null;
  country: string | null;
  unknownNearer: number;
}

/** Each county seat's nearest fast station, the farthest first; public ones only, as in the file itself. */
export function seatDistances(fast: FastChargers): SeatDistance[] {
  return COUNTY_SEATS.map((seat) => {
    const { places, unknownNearer } = nearestFast(fast, seat);
    const [place] = places;
    return {
      name: seat.name,
      metres: place?.metres ?? null,
      operator: place?.label ?? null,
      country: place?.country ?? null,
      unknownNearer,
    };
  }).sort((a, b) => (b.metres ?? Infinity) - (a.metres ?? Infinity) || a.name.localeCompare(b.name, "hr"));
}

function chargerPage(site: SiteData, data: ChargerSite, lang: Lang): StaticPage {
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  const { croatia, countries, fast } = data;
  const n = (value: number): string => i18n.number(value);
  const share = (part: number, whole: number): string => i18n.percent(Math.round((part / whole) * 100) / 100);
  const stations = counted(lang, croatia.count, copy.stations);
  const unknown = `${n(croatia.unknownSpeed)} (${share(croatia.unknownSpeed, croatia.count)})`;
  const read = fast.retrievedAt ?? site.current.createdAt;
  // a Croatian date already ends in a full stop
  const lead = `${copy.lead(stations, n(croatia.fast), unknown, i18n.date(read)).replace(/\.$/, "")}.`;
  const description = copy.description(stations, n(croatia.fast));
  const { added = 0, completed = 0 } = croatia.handKept ?? {};
  const byHand = added + completed > 0 ? [copy.byHand(n(added), n(completed))] : [];

  const known = copy.fast.known(
    n(croatia.fast),
    n(croatia.count - croatia.fast - croatia.unknownSpeed),
    n(croatia.unknownSpeed),
  );
  const noOperator = croatia.count - croatia.withOperator;
  const plugs = Object.entries(croatia.sockets)
    .flatMap(([kind, count]) => (isOneOf(SOCKET_KINDS, kind) ? [{ kind, count }] : []))
    .sort((a, b) => b.count - a.count);

  const seats = seatDistances(fast);
  const far = (seat: SeatDistance): string =>
    seat.metres === null ? copy.seats.none : distance(seat.metres, i18n);
  const near = seats.filter((seat) => seat.metres !== null && seat.metres <= NEAR_M).length;
  const [farthest] = seats;
  const reach = [
    copy.seats.within(n(near), n(seats.length)),
    ...(farthest ? [copy.seats.farthest(farthest.name, far(farthest))] : []),
  ].join(" ");
  const operator = (seat: SeatDistance): string => {
    if (seat.metres === null) return "–";
    const name = seat.operator ?? copy.seats.unnamed;
    return seat.country !== null && seat.country !== "HR" && isOneOf(SCOPE_COUNTRIES, seat.country)
      ? `${name} (${i18n.country(seat.country)})`
      : name;
  };

  const map = { l: "lines,chargers", c: "HR", v: CROATIA_VIEW };
  const path = PATHS[lang].chargers;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].chargers,
    title: copy.title,
    description,
    heading: copy.heading,
    lead: [lead, copy.caveat, ...byHand].map((text) => `<p>${e(text)}</p>`).join(""),
    figures: keyFigures(
      [
        { label: copy.figures.stations, value: n(croatia.count), unit: "" },
        { label: copy.figures.fast, value: n(croatia.fast), unit: "" },
        { label: copy.figures.unknown, value: n(croatia.unknownSpeed), unit: "" },
      ],
      copy.figures.label,
    ),
    doors: [
      { href: mapLink(lang, map), title: copy.doors.all[0], text: copy.doors.all[1], icon: icon(MapIcon) },
      {
        href: mapLink(lang, { ...map, brze: "1" }),
        title: copy.doors.fast[0],
        text: copy.doors.fast[1],
        icon: icon(Zap),
      },
      {
        href: mapLink(lang, { ...map, brze: "1" }),
        title: copy.doors.nearest[0],
        text: copy.doors.nearest[1](i18n.t("nearCharger")),
        icon: icon(MapPin),
      },
    ],
    sections: [
      { heading: copy.fast.heading, html: `<p>${e(copy.fast.text)}</p><p>${e(known)}</p>` },
      ...(croatia.operators.length > 0
        ? [
            {
              heading: copy.operators.heading,
              html:
                table(
                  copy.operators.columns,
                  croatia.operators.map(([name, count, quick]) => [name, n(count), n(quick)]),
                ) +
                (noOperator > 0
                  ? `<p>${e(copy.operators.missing(n(noOperator), share(noOperator, croatia.count)))}</p>`
                  : "") +
                `<p>${e(copy.operators.mixed)}</p>`,
            },
          ]
        : []),
      ...(plugs.length > 0
        ? [
            {
              heading: copy.sockets.heading,
              html:
                table(
                  copy.sockets.columns,
                  plugs.map(({ kind, count }) => [i18n.t(`socket_${kind}`), n(count)]),
                ) + `<p>${e(copy.sockets.note)}</p>`,
            },
          ]
        : []),
      {
        heading: copy.seats.heading,
        html:
          `<p>${e(reach)}</p>` +
          table(
            copy.seats.columns,
            seats.map((seat) => [seat.name, far(seat), operator(seat), n(seat.unknownNearer)]),
          ) +
          `<p>${e(copy.seats.note)}</p>`,
      },
      ...motorwayTeaser(site, lang),
      {
        heading: copy.countries.heading,
        html:
          linkedTable(
            copy.countries.columns,
            SCOPE_COUNTRIES.map((code) => {
              const each = countries[code];
              return [
                `<a href="${e(PATHS[lang].country(code.toLowerCase()))}">${e(i18n.country(code))}</a>`,
                n(each?.count ?? 0),
                n(each?.fast ?? 0),
                each ? `${n(each.unknownSpeed)} (${share(each.unknownSpeed, each.count)})` : "–",
              ];
            }),
          ) + `<p>${e(copy.countries.note)}</p><p>${e(i18n.country("XK"))}: ${e(KOSOVO_NOTE[lang])}</p>`,
      },
      {
        heading: copy.source.heading,
        html: list([
          `<a href="${OSM}">${e(i18n.t("attr_openstreetmap"))}</a>`,
          ...(byHand.length > 0 ? [e(i18n.t("attr_manual"))] : []),
          `<a href="${GEONAMES}">${e(copy.source.seats)}</a>`,
          ...copy.source.items.map((item) => e(item)),
          `<a href="https://www.openstreetmap.org/">${e(copy.source.add)}</a>`,
        ]),
      },
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.heading,
        description,
        inLanguage: lang,
        isAccessibleForFree: true,
        dateModified: read,
        spatialCoverage: { "@type": "Place", name: i18n.country("HR") },
        isBasedOn: [OSM, GEONAMES],
        license: [SOURCE_TERMS.osm, SOURCE_TERMS.ccBy],
        creditText: [
          i18n.t("attr_openstreetmap"),
          ...(byHand.length > 0 ? [i18n.t("attr_manual")] : []),
          copy.source.seats,
        ].join("; "),
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: [
          [copy.fast.heading, `${copy.fast.text} ${known}`],
          [copy.seats.heading, `${reach} ${copy.seats.note}`],
          [copy.source.heading, copy.source.items.join(" ")],
        ].map(([name, text]) => ({
          "@type": "Question",
          name,
          acceptedAnswer: { "@type": "Answer", text },
        })),
      },
    ],
    lastModified: site.current.createdAt,
    breadcrumbs: [home(lang), croatiaCrumb(lang)],
  };
}

export function chargerPages(site: SiteData): StaticPage[] {
  const data = chargerSite(site);
  return data ? LANGS.map((lang) => chargerPage(site, data, lang)) : [];
}

/** The link to the page, for the home page and Croatia's; none while the build has no such page. */
export function chargerLinks(site: SiteData, lang: Lang): string[] {
  return chargerSite(site) ? [`<a href="${e(PATHS[lang].chargers)}">${e(COPY[lang].link)}</a>`] : [];
}
