/**
 * "Punionice na autocestama" (plan in tasks/todo.md, 2026-12-28): the rest areas with a charging station along
 * each of Croatia's motorways, by direction, and the longest stretch without one known to be fast. About a third
 * of the stops have no recorded speed, so the page never says "no fast station", only "none known to be fast",
 * and names the stops of unknown speed within a stretch. It gives no advice for a trip: whether a station works
 * or is taken is not in the data.
 */
import { Map as MapIcon, Zap } from "lucide-react";

import {
  driven,
  type Motorway,
  type MotorwayChargers,
  type MotorwayStop,
  type Towards,
} from "../data/motorwayChargers";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { keyFigures } from "./charts";
import { SOURCE_TERMS } from "./license";
import { anchor, e, linkedTable, list, listed } from "./markup";
import { icon } from "./pageDoors";
import {
  ASSET_ZOOM,
  croatiaCrumb,
  home,
  mapLink,
  other,
  PATHS,
  publisher,
  type Section,
  type SiteData,
  type StaticPage,
} from "./site";

type Speed = MotorwayStop["speed"];

interface MotorwayCopy {
  title: string;
  heading: string;
  crumb: string;
  description: (km: string, ref: string) => string;
  and: string;
  towards: (town: string) => string;
  unnamed: (km: string) => string;
  /** the finding: the longest stretch of all, and where it is */
  finding: (km: string, where: string) => string;
  both: (ref: string, first: string, second: string) => string;
  one: (ref: string, towards: string, stretch: string) => string;
  /** the stops within the longest stretch whose speed nobody wrote down */
  within: (names: string) => string;
  apart: string;
  read: (date: string, byHand: boolean) => string;
  figures: {
    label: string;
    longest: string;
    stops: string;
    each: string;
    fast: string;
    of: (all: string) => string;
  };
  doors: { fast: [string, string]; all: [string, string] };
  overview: { heading: string; columns: string[]; note: string };
  stretch: {
    intro: string;
    between: (km: string, from: string, to: string) => string;
    whole: (km: string) => string;
    from: string;
    to: string;
    stop: (name: string) => string;
    start: (town: string) => string;
    end: (town: string) => string;
    unknown: (names: string) => string;
  };
  noStop: string;
  columns: [km: string, speed: string, operator: string];
  speed: Record<Speed, string>;
  power: (kw: string) => string;
  noPower: string;
  noOperator: string;
  key: Record<Speed, string> & { longest: string };
  none: { heading: string; text: (refs: string, one: boolean) => string };
  counted: { heading: string; items: string[] };
  source: { heading: string; byHand: string; both: string; kvarner: string; add: string };
  teaser: { heading: string; link: string };
}

const COPY: Record<Lang, MotorwayCopy> = {
  hr: {
    title: "Punionice na autocestama u Hrvatskoj, po smjeru",
    heading: "Punionice na autocestama u Hrvatskoj",
    crumb: "Punionice na autocestama",
    description: (km, ref) =>
      `Odmorišta s punionicom na hrvatskim autocestama, po smjeru. Najduža dionica bez poznate brze: oko ${km}, na ${ref}.`,
    and: " i ",
    towards: (town) => `smjer ${town}`,
    unnamed: (km) => `bez upisanog imena (${km})`,
    finding: (km, where) =>
      `Najduža dionica hrvatskih autocesta bez punionice za koju znamo da je brza duga je oko ${km}: ${where}.`,
    both: (ref, first, second) => `na ${ref}, između odmorišta ${first} i ${second}, u oba smjera`,
    one: (ref, towards, stretch) => `na ${ref}, ${towards}, ${stretch}`,
    within: (names) => `Na njoj ima punionica kojima brzina nije poznata, na odmorištima: ${names}.`,
    apart:
      "Vozač može stati samo na odmorištu uz svoj kolnik, zato su smjerovi odvojeni. Stranica ne govori je li punionica zauzeta ili u kvaru.",
    read: (date, byHand) =>
      `Podaci su iz OpenStreetMapa${byHand ? " i iz našeg ručnog popisa" : ""}. OpenStreetMap je preuzet ${date}`,
    figures: {
      label: "Ključne brojke",
      longest: "Najduža dionica bez poznate brze",
      stops: "Stajališta s punionicom",
      each: "svaki smjer broji se zasebno",
      fast: "Od toga s brzom",
      of: (all) => `od ${all}; ostala su sporija ili nepoznate brzine`,
    },
    doors: {
      fast: [
        "Brze punionice na karti",
        "karta Hrvatske, a prikazane su samo punionice za koje se zna da su brze",
      ],
      all: ["Sve punionice u Hrvatskoj", "ukupan broj, mreže, priključci i udaljenost do najbliže brze"],
    },
    overview: {
      heading: "Gdje je najduža dionica bez poznate brze punionice?",
      columns: ["Autocesta i smjer", "Najduža dionica bez poznate brze", "Stajališta", "S brzom"],
      note: "Dionica može početi ili završiti i na kraju autoceste. Ondje se može puniti i izvan nje, a te punionice ovdje se ne računaju.",
    },
    stretch: {
      intro: "Najduža dionica bez punionice za koju znamo da je brza:",
      between: (km, from, to) => `oko ${km}, ${from} ${to}`,
      whole: (km) => `cijela autocesta, oko ${km}`,
      from: "od",
      to: "do",
      stop: (name) => `odmorišta ${name}`,
      start: (town) => `početka vožnje autocestom (${town})`,
      end: (town) => `kraja autoceste (${town})`,
      unknown: (names) => `na njoj su s nepoznatom brzinom: ${names}`,
    },
    noStop: "u ovom smjeru nije upisano nijedno odmorište s punionicom",
    columns: ["Km", "Brzina", "Operater"],
    speed: { fast: "brza", slower: "sporija", unknown: "nije poznata" },
    power: (kw) => `do ${kw}\u00a0kW`,
    noPower: "snaga nije upisana",
    noOperator: "nije upisan",
    key: {
      fast: "brza",
      slower: "sporija",
      unknown: "brzina nije poznata",
      longest: "najduža dionica bez poznate brze",
    },
    none: {
      heading: "Na kojim autocestama nije upisana nijedna punionica?",
      text: (refs, one) =>
        `${one ? "Na autocesti" : "Na autocestama"} ${refs} nije upisano nijedno odmorište s punionicom. To ne znači da je ondje nema, nego da je nema u podacima.`,
    },
    counted: {
      heading: "Što se ovdje računa, a što ne?",
      items: [
        "Brza je punionica snage 50 kW ili više. Ako snaga nije upisana, brzom se smatra ona s priključkom CCS, CHAdeMO ili Tesla Supercharger te ona za koju to navodi objavljeni izvor.",
        "Računaju se samo punionice na odmorištima uz autocestu. One kod izlaza, u gradovima i na naplatnim postajama ne ulaze u popis.",
        "Odmorište koje služi obama smjerovima navedeno je u oba.",
        "Kilometri su približni: izmjereni su po trasi iz OpenStreetMapa, od mjesta koje je u nazivu autoceste prvo, i mogu se razlikovati od oznaka uz cestu.",
      ],
    },
    source: {
      heading: "Odakle su podaci?",
      byHand: "izvor i datum provjere pišu na kartici punionice na karti",
      both: "Odmorišta za oba smjera: prema tablici Hrvatskih autocesta",
      kvarner: "Kvarner za oba smjera: prema Končaru, koji je ondje gradio punionicu",
      add: "Nedostaje punionica ili njezina snaga? Dopunite je u OpenStreetMapu, a stranica je preuzima s tjednom obradom.",
    },
    teaser: { heading: "Punionice na autocestama", link: "Punionice na autocestama, po smjeru" },
  },
  en: {
    title: "EV charging on Croatia’s motorways, by direction",
    heading: "EV charging on Croatia’s motorways",
    crumb: "Motorway charging",
    description: (km, ref) =>
      `Rest areas with EV charging on Croatia’s motorways, by direction. Longest stretch without a known fast station: about ${km}, on the ${ref}.`,
    and: ", and ",
    towards: (town) => `towards ${town}`,
    unnamed: (km) => `with no recorded name (${km})`,
    finding: (km, where) =>
      `The longest stretch of Croatia’s motorways without a charging station known to be fast is about ${km}: ${where}.`,
    both: (ref, first, second) =>
      `on the ${ref}, between the rest areas ${first} and ${second}, in both directions`,
    one: (ref, towards, stretch) => `on the ${ref}, ${towards}, ${stretch}`,
    within: (names) => `It has stations whose speed is not known, at the rest areas: ${names}.`,
    apart:
      "A driver can stop only at the rest areas on their own side of the road, so the directions are kept apart. The page does not say whether a station is occupied or out of order.",
    read: (date, byHand) =>
      `The data comes from OpenStreetMap${byHand ? " and from our hand-kept list" : ""}. OpenStreetMap was read on ${date}`,
    figures: {
      label: "Key figures",
      longest: "Longest stretch without a known fast one",
      stops: "Stops with a station",
      each: "each direction counts separately",
      fast: "Of these, with a fast one",
      of: (all) => `of ${all}; the others are slower or of unknown speed`,
    },
    doors: {
      fast: ["Fast stations on the map", "the map of Croatia with only the stations known to be fast"],
      all: [
        "All charging stations in Croatia",
        "how many, networks, plugs and the distance to the nearest fast one",
      ],
    },
    overview: {
      heading: "Where is the longest stretch without a known fast station?",
      columns: [
        "Motorway and direction",
        "Longest stretch without a known fast one",
        "Stops",
        "With a fast one",
      ],
      note: "A stretch can also begin or finish at an end of the motorway. There you can charge off the motorway too, and those stations are not counted here.",
    },
    stretch: {
      intro: "The longest stretch without a station known to be fast:",
      between: (km, from, to) => `about ${km}, ${from} ${to}`,
      whole: (km) => `the whole motorway, about ${km}`,
      from: "from",
      to: "to",
      stop: (name) => `the rest area ${name}`,
      start: (town) => `where the drive on the motorway starts (${town})`,
      end: (town) => `the end of the motorway (${town})`,
      unknown: (names) => `of unknown speed along it: ${names}`,
    },
    noStop: "no rest area with a station is recorded in this direction",
    columns: ["Km", "Speed", "Operator"],
    speed: { fast: "fast", slower: "slower", unknown: "not known" },
    power: (kw) => `up to ${kw}\u00a0kW`,
    noPower: "power not recorded",
    noOperator: "not recorded",
    key: {
      fast: "fast",
      slower: "slower",
      unknown: "speed not known",
      longest: "longest stretch without a known fast one",
    },
    none: {
      heading: "Which motorways have no recorded charging station?",
      text: (refs, one) =>
        `No rest area with a charging station is recorded on the ${one ? "motorway" : "motorways"} ${refs}. That does not mean there is none, only that the data has none.`,
    },
    counted: {
      heading: "What is counted here, and what is not?",
      items: [
        "A station is fast at 50 kW or more. Where no power is recorded, a station counts as fast when it has a CCS, CHAdeMO or Tesla Supercharger plug, or when a published source says so.",
        "Only stations at rest areas beside the motorway count. Those by exits, in towns and at toll plazas are left out.",
        "A rest area that serves both directions is listed in both.",
        "The kilometres are approximate: they are measured along the road in OpenStreetMap, from the place named first in the motorway’s name, and may differ from the signs by the road.",
      ],
    },
    source: {
      heading: "Where is the data from?",
      byHand: "the station’s card on the map names the source and the day it was checked",
      both: "Rest areas for both directions: from the table of Hrvatske autoceste, the motorway company",
      kvarner: "Kvarner for both directions: from Končar, which built the station there",
      add: "Is a station or its power missing? Add it to OpenStreetMap, and the page takes it over with the weekly update.",
    },
    teaser: { heading: "Charging on the motorways", link: "EV charging on the motorways, by direction" },
  },
};

const OSM = "https://www.openstreetmap.org/copyright";
const HAC = "https://www.hac.hr/hr/servisne-informacije/informacije-o-odmoristima?rests=1";
const KVARNER =
  "https://www.koncar.hr/en/references/ultra-fast-ev-charging-station-commissioned-kvarner-rest-area";
const DIRECTIONS: readonly Towards[] = ["end", "start"];
const SPEEDS: readonly Speed[] = ["fast", "slower", "unknown"];
/** The map's view of Croatia, as on the page about all charging stations. */
const CROATIA_VIEW = "44.5,16.4,5.7";

/** "Odmorište Sokolac - zapad" → "Sokolac zapad": what is left is the name the signs carry. */
export const shortName = (name: string): string =>
  name.replace(/^odmorište\s+/i, "").replace(/\s+[-–]\s+/g, " ");

/** "Gradna jug" → "Gradna": the two halves of one rest area are named after their sides of the road. */
const withoutSide = (name: string): string => name.replace(/\s+(sjever|jug|istok|zapad)$/i, "");

/** What the page says about one language's motorways. */
class Words {
  readonly copy: MotorwayCopy;
  readonly i18n: I18n;

  constructor(readonly lang: Lang) {
    this.copy = COPY[lang];
    this.i18n = createI18n(lang);
  }

  km(value: number): string {
    return `${this.i18n.number(value)} km`;
  }

  name(stop: MotorwayStop): string {
    return stop.name === null ? this.copy.unnamed(this.km(stop.km)) : shortName(stop.name);
  }

  towards(motorway: Motorway, towards: Towards): string {
    return this.copy.towards(motorway[towards]);
  }

  listed(items: readonly string[]): string {
    return listed(items, this.copy.and);
  }

  names(motorway: Motorway, indexes: readonly number[]): string[] {
    return indexes.flatMap((index) => {
      const stop = motorway.stops[index];
      return stop ? [this.name(stop)] : [];
    });
  }

  /** "oko 134 km, od odmorišta Prokljan jug do odmorišta Rašćane Gornje" */
  stretch(motorway: Motorway, towards: Towards, withKm = true): string {
    const { stretch } = this.copy;
    const { km, after, before } = motorway.longest[towards];
    if (after === null && before === null) return stretch.whole(this.km(km));
    const at = (index: number | null): string | undefined =>
      index === null ? undefined : this.names(motorway, [index]).map(stretch.stop)[0];
    const from = `${stretch.from} ${at(after) ?? stretch.start(motorway[towards === "end" ? "start" : "end"])}`;
    const to = `${stretch.to} ${at(before) ?? stretch.end(motorway[towards])}`;
    return withKm ? stretch.between(this.km(km), from, to) : `${from} ${to}`;
  }

  heading(motorway: Motorway): string {
    return `${motorway.ref} ${motorway.start} – ${motorway.end}`;
  }

  power(stop: MotorwayStop): string {
    const { speed, power, noPower } = this.copy;
    if (stop.speed === "unknown") return speed.unknown;
    return `${speed[stop.speed]}, ${stop.maxKw === null ? noPower : power(this.i18n.number(stop.maxKw))}`;
  }
}

/** The longest stretch of all, as a sentence, with the stops of unknown speed along it. */
function finding(data: MotorwayChargers, words: Words): { km: string; ref: string; text: string } | null {
  const [longest] = data.motorways
    .flatMap((motorway) =>
      DIRECTIONS.map((towards) => ({ motorway, towards, stretch: motorway.longest[towards] })),
    )
    .sort((a, b) => b.stretch.km - a.stretch.km);
  if (!longest) return null;
  const { motorway, towards, stretch } = longest;
  const { copy } = words;
  const plain = (indexes: readonly (number | null)[]): string[] =>
    words
      .names(
        motorway,
        indexes.filter((index) => index !== null),
      )
      .map(withoutSide);
  // the same two rest areas in the other direction, equally far apart: one sentence for both
  const back = motorway.longest[towards === "end" ? "start" : "end"];
  const [first, second] = plain([stretch.after, stretch.before]);
  const same =
    first !== undefined &&
    second !== undefined &&
    back.km === stretch.km &&
    plain([back.before, back.after]).join("|") === `${first}|${second}`;
  const where = same
    ? copy.both(motorway.ref, first, second)
    : copy.one(motorway.ref, words.towards(motorway, towards), words.stretch(motorway, towards, false));
  const unknown = same
    ? [...new Set([...plain(stretch.unknown), ...plain(back.unknown)])]
    : words.names(motorway, stretch.unknown);
  const km = words.km(stretch.km);
  return {
    km,
    ref: motorway.ref,
    text: [copy.finding(km, where), ...(unknown.length > 0 ? [copy.within(words.listed(unknown))] : [])].join(
      " ",
    ),
  };
}

/** Where the two carriageways run in the drawing: traffic keeps right, so the way to the end is the lower one. */
const LANE: Record<Towards, number> = { start: 12, end: 40 };
const DRAWN_HEIGHT = 52;

/**
 * The motorway as a straight line, its start on the left: a lane for each direction with its stops, and the
 * longest stretch without a known fast station. A mark is a point drawn with a round stroke, which stays round
 * while the drawing is stretched to the page's width. Hidden from assistive technology: the tables say the same.
 */
function road(motorway: Motorway, words: Words): string {
  const x = (km: number): string => ((Math.min(km, motorway.km) / motorway.km) * 1000).toFixed(1);
  const { copy } = words;
  const lanes = DIRECTIONS.map((towards) => {
    const y = LANE[towards];
    const { after, before } = motorway.longest[towards];
    const at = (index: number | null, end: number): number =>
      index === null ? end : (motorway.stops[index]?.km ?? end);
    const [from, to] = towards === "end" ? [0, motorway.km] : [motorway.km, 0];
    return (
      `<path class="lane" d="M0 ${String(y)}H1000"/>` +
      `<path class="gap" d="M${x(at(after, from))} ${String(y)}H${x(at(before, to))}"/>`
    );
  });
  const marks = motorway.stops.map((stop) => {
    const point = `d="M${x(stop.km)} ${String(LANE[stop.towards])}h0"`;
    return `<path class="edge" ${point}/><path class="${stop.speed}" ${point}/>${
      stop.speed === "unknown" ? `<path class="hole" ${point}/>` : ""
    }`;
  });
  const shown = SPEEDS.filter((speed) => motorway.stops.some((stop) => stop.speed === speed));
  const key = [...shown, "longest" as const].map(
    (kind) => `<span><i class="${kind}"></i>${e(copy.key[kind])}</span>`,
  );
  return (
    `<div class="road" aria-hidden="true"><div class="ends"><span>← ${e(words.towards(motorway, "start"))}</span><span>${e(words.km(motorway.km))}</span></div>` +
    `<svg viewBox="0 0 1000 ${String(DRAWN_HEIGHT)}" preserveAspectRatio="none" focusable="false">${lanes.join("")}${marks.join("")}</svg>` +
    `<div class="ends"><span>${e(words.km(0))}</span><span>${e(words.towards(motorway, "end"))} →</span></div><div class="key">${key.join("")}</div></div>`
  );
}

function motorwaySection(motorway: Motorway, words: Words): Section {
  const { copy, lang } = words;
  const ways = DIRECTIONS.map((towards) => ({ towards, stops: driven(motorway, towards) }));
  const stretches = ways.map(({ towards, stops }) => {
    const unknown = words.names(motorway, motorway.longest[towards].unknown);
    const text = [
      words.stretch(motorway, towards),
      ...(stops.length === 0 ? [copy.noStop] : []),
      ...(unknown.length > 0 ? [copy.stretch.unknown(words.listed(unknown))] : []),
    ].join("; ");
    return `<b>${e(words.towards(motorway, towards))}</b>: ${e(text)}`;
  });
  const tables = ways
    .filter(({ stops }) => stops.length > 0)
    .map(({ towards, stops }) =>
      linkedTable(
        [`${motorway.ref}, ${words.towards(motorway, towards)}`, ...copy.columns],
        stops.map((stop) => {
          const link = mapLink(lang, {
            l: "lines,chargers",
            sel: stop.stations[0] ?? "",
            v: `${stop.lat.toFixed(4)},${stop.lon.toFixed(4)},${String(ASSET_ZOOM)}`,
          });
          return [
            `<a href="${e(link)}">${e(words.name(stop))}</a>`,
            words.i18n.number(stop.km),
            words.power(stop),
            stop.operators.join(", ") || copy.noOperator,
          ];
        }),
      ),
    );
  return {
    heading: words.heading(motorway),
    html: `${road(motorway, words)}<p>${e(copy.stretch.intro)}</p>${list(stretches)}${tables.join("")}`,
  };
}

function motorwayPage(site: SiteData, data: MotorwayChargers, lang: Lang): StaticPage | null {
  const words = new Words(lang);
  const { copy, i18n } = words;
  const found = finding(data, words);
  if (!found) return null;
  const withStops = data.motorways.filter((motorway) => motorway.stops.length > 0);
  const without = data.motorways.filter((motorway) => motorway.stops.length === 0);
  const stops = withStops.flatMap((motorway) => motorway.stops);
  const fast = stops.filter((stop) => stop.speed === "fast").length;
  const byHand = stops.some((stop) => stop.stations.some((id) => id.startsWith("ev:")));
  const read = data.readAt ?? site.current.createdAt;
  // a Croatian date already ends in a full stop
  const readOn = `${copy.read(i18n.date(read), byHand).replace(/\.$/, "")}.`;
  const none =
    without.length > 0
      ? copy.none.text(words.listed(without.map((motorway) => motorway.ref)), without.length === 1)
      : null;
  const description = copy.description(found.km, found.ref);
  const path = PATHS[lang].motorways;
  const hasChargerPage = site.fastChargers && (site.stats.chargers?.HR?.count ?? 0) > 0;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].motorways,
    title: copy.title,
    description,
    heading: copy.heading,
    crumb: copy.crumb,
    lead: [found.text, copy.apart, readOn].map((text) => `<p>${e(text)}</p>`).join(""),
    figures: keyFigures(
      [
        { label: copy.figures.longest, value: found.km.replace(/ km$/, ""), unit: "km", note: found.ref },
        { label: copy.figures.stops, value: i18n.number(stops.length), unit: "", note: copy.figures.each },
        {
          label: copy.figures.fast,
          value: i18n.number(fast),
          unit: "",
          note: copy.figures.of(i18n.number(stops.length)),
        },
      ],
      copy.figures.label,
    ),
    doors: [
      {
        href: mapLink(lang, { l: "lines,chargers", c: "HR", v: CROATIA_VIEW, brze: "1" }),
        title: copy.doors.fast[0],
        text: copy.doors.fast[1],
        icon: icon(Zap),
      },
      ...(hasChargerPage
        ? [
            {
              href: PATHS[lang].chargers,
              title: copy.doors.all[0],
              text: copy.doors.all[1],
              icon: icon(MapIcon),
            },
          ]
        : []),
    ],
    sections: [
      ...(withStops.length > 0
        ? [
            {
              heading: copy.overview.heading,
              html:
                linkedTable(
                  copy.overview.columns,
                  withStops.flatMap((motorway) =>
                    DIRECTIONS.map((towards): [string, ...string[]] => {
                      const mine = driven(motorway, towards);
                      return [
                        `<a href="#${anchor(words.heading(motorway))}">${e(`${motorway.ref}, ${words.towards(motorway, towards)}`)}</a>`,
                        words.km(motorway.longest[towards].km),
                        i18n.number(mine.length),
                        i18n.number(mine.filter((stop) => stop.speed === "fast").length),
                      ];
                    }),
                  ),
                ) + `<p>${e(copy.overview.note)}</p>`,
            },
          ]
        : []),
      ...withStops.map((motorway) => motorwaySection(motorway, words)),
      ...(none === null ? [] : [{ heading: copy.none.heading, html: `<p>${e(none)}</p>` }]),
      { heading: copy.counted.heading, html: list(copy.counted.items.map((item) => e(item))) },
      {
        heading: copy.source.heading,
        html: list([
          `<a href="${OSM}">${e(i18n.t("attr_openstreetmap"))}</a>`,
          ...(byHand ? [`${e(i18n.t("attr_manual"))}: ${e(copy.source.byHand)}`] : []),
          `<a href="${HAC}">${e(copy.source.both)}</a>`,
          `<a href="${KVARNER}">${e(copy.source.kvarner)}</a>`,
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
        isBasedOn: [OSM],
        license: SOURCE_TERMS.osm,
        creditText: [i18n.t("attr_openstreetmap"), ...(byHand ? [i18n.t("attr_manual")] : [])].join("; "),
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: [
          [copy.overview.heading, found.text],
          ...(none === null ? [] : [[copy.none.heading, none]]),
          [copy.counted.heading, copy.counted.items.join(" ")],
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

/** The page in both languages; none while the build has no such file. */
export function motorwayPages(site: SiteData): StaticPage[] {
  const data = site.motorwayChargers;
  return data ? LANGS.flatMap((lang) => motorwayPage(site, data, lang) ?? []) : [];
}

/** The link to the page, for Croatia's page; none while the build has no such file. */
export function motorwayLinks(site: SiteData, lang: Lang): string[] {
  return site.motorwayChargers
    ? [`<a href="${e(PATHS[lang].motorways)}">${e(COPY[lang].teaser.link)}</a>`]
    : [];
}

/** The longest stretch in a sentence, as the page opens with it; null while the build has no such file. */
export const motorwayFinding = (site: SiteData, lang: Lang): string | null =>
  (site.motorwayChargers && finding(site.motorwayChargers, new Words(lang))?.text) ?? null;

/** The finding and the way to the page, for the page about all charging stations. */
export function motorwayTeaser(site: SiteData, lang: Lang): Section[] {
  const found = motorwayFinding(site, lang);
  return found
    ? [
        {
          heading: COPY[lang].teaser.heading,
          html: `<p>${e(found)}</p><p>${motorwayLinks(site, lang).join("")}</p>`,
        },
      ]
    : [];
}
