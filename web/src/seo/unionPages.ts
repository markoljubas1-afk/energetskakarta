/**
 * "Planirani projekti" (Faza U, step U-3): every project of the Union list of PCIs and PMIs that touches the
 * map's countries, in one page per language, the ones the map cannot draw included. The names are the act's
 * own, in its Croatian and English texts. The act gives no state of works, year, power or cost, and the page
 * says so instead of adding them from elsewhere.
 */
import { Map as MapIcon } from "lucide-react";

import {
  hasCroatianNames,
  UNION_KINDS,
  unionCounts,
  type UnionKind,
  type UnionProject,
  type UnionProjects,
} from "../data/unionProjects";
import { DEFAULT_LAYER_KEYS, SCOPE_COUNT_WORD, SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { KOSOVO_NOTE } from "./kosovo";
import { SOURCE_TERMS } from "./license";
import { counted, e, linkedTable, list, listed, type Forms } from "./markup";
import { icon } from "./pageDoors";
import { promiseLinks } from "./promisePages";
import { home, mapLink, other, PATHS, publisher, type SiteData, type StaticPage } from "./site";

interface UnionCopy {
  title: string;
  heading: string;
  description: (total: string) => string;
  projects: Forms;
  /** "u 1 projektu": how many projects a country takes part in */
  inProjects: Forms;
  kinds: Record<UnionKind, { heading: string; forms: Forms }>;
  and: string;
  lead: (total: string, kinds: string, drawn: string) => string;
  notPromise: string;
  what: { heading: string; items: string[] };
  croatia: { heading: string; some: (count: string, names: string) => string; none: string };
  columns: string[];
  drawn: string;
  notDrawn: (reason: string) => string;
  countries: { heading: string; note: string; columns: string[] };
  silent: { heading: string; items: string[]; plants: string };
  source: {
    heading: string;
    act: string;
    checked: (date: string) => string;
    names: string;
    places: string;
  };
  door: { title: string; text: string };
  link: (country: string, count: string) => string;
}

const COPY: Record<Lang, UnionCopy> = {
  hr: {
    title: "Planirani projekti EU-a: vodovi, skladišta i pametne mreže",
    heading: "Planirani energetski projekti EU-a u Hrvatskoj i regiji",
    description: (total) =>
      `Unijin popis PCI i PMI za Hrvatsku i regiju: ${total}, od interkonekcija do pametnih mreža, sa zemljama i poveznicama na kartu.`,
    projects: ["projekt", "projekta", "projekata"],
    inProjects: ["projektu", "projekta", "projekata"],
    kinds: {
      interconnector: {
        heading: "Interkonekcije između zemalja",
        forms: ["interkonekcija", "interkonekcije", "interkonekcija"],
      },
      internal_line: {
        heading: "Vodovi unutar jedne zemlje",
        forms: ["vod unutar zemlje", "voda unutar zemlje", "vodova unutar zemlje"],
      },
      storage: {
        heading: "Skladišta energije",
        forms: ["skladište energije", "skladišta energije", "skladišta energije"],
      },
      smart_grid: {
        heading: "Pametne mreže",
        forms: ["pametna mreža", "pametne mreže", "pametnih mreža"],
      },
    },
    and: " i ",
    lead: (total, kinds, drawn) =>
      `Unijin popis projekata od zajedničkog i uzajamnog interesa sadrži ${total} za struju u kojima sudjeluje barem jedna od ${SCOPE_COUNT_WORD.hr} zemalja na karti: ${kinds}. Na karti ih je ucrtano ${drawn}.`,
    notPromise: "Popis navodi prioritete Europske unije. Nije potvrda da će se projekt izgraditi.",
    what: {
      heading: "Što su projekti PCI i PMI?",
      items: [
        "PCI je projekt od zajedničkog interesa: energetska infrastruktura važna za više zemalja, koju je Europska unija uvrstila među prioritete.",
        "PMI je projekt od uzajamnog interesa: povezuje Uniju sa zemljom izvan nje, primjerice sa Srbijom ili Crnom Gorom.",
        "Projekti s popisa imaju prednost u postupcima izdavanja dozvola i, pod propisanim uvjetima, mogu tražiti sredstva Instrumenta za povezivanje Europe.",
      ],
    },
    croatia: {
      heading: "Koji projekti uključuju Hrvatsku?",
      some: (count, names) => `Hrvatska sudjeluje u ${count} s popisa: ${names}.`,
      none: "Hrvatska ne sudjeluje ni u jednom projektu s popisa.",
    },
    columns: ["Projekt", "Oznaka", "Zemlje", "Na karti"],
    drawn: "da",
    notDrawn: (reason) => `ne: ${reason}`,
    countries: {
      heading: "Koliko projekata ima koja zemlja?",
      note: "Projekt koji povezuje više zemalja broji se u svakoj od njih, pa je zbroj veći od broja projekata.",
      columns: ["Zemlja", "Broj projekata", "Oznake"],
    },
    silent: {
      heading: "Što popis ne govori?",
      items: [
        "Popis ne navodi stanje radova, godinu dovršetka, snagu ni cijenu, pa ih nema ni ovdje.",
        "Vod na karti je ravna crta između krajnjih točaka koje akt imenuje. To nije trasa.",
        "Ovdje su samo projekti za struju. Isti popis sadrži i projekte za plin, vodik i ugljikov dioksid.",
      ],
      plants: "Elektrane u izgradnji i u planu, izvan ovog popisa",
    },
    source: {
      heading: "Odakle su podaci?",
      act: "Popis Unije u Službenom listu",
      checked: (date) => `Popis je zadnji put uspoređen s aktom ${date}`,
      names: "Nazivi projekata preuzeti su iz hrvatskog teksta akta (Europska komisija, CC BY 4.0).",
      places:
        "Položaji krajnjih točaka su iz OpenStreetMapa (ODbL) i baze Global Energy Monitor (CC BY 4.0).",
    },
    door: {
      title: "Otvori projekte na karti",
      text: "karta s uključenim slojem projekata EU-a uz postojeće dalekovode",
    },
    link: (country, count) => `Planirani projekti EU-a, ${country}: ${count}`,
  },
  en: {
    title: "Planned EU energy projects: lines, storage and smart grids",
    heading: "Planned EU energy projects in Croatia and the region",
    description: (total) =>
      `The Union list of PCIs and PMIs for Croatia and the region: ${total}, from interconnectors to smart grids, with countries and map links.`,
    projects: ["project", "projects", "projects"],
    inProjects: ["project", "projects", "projects"],
    kinds: {
      interconnector: {
        heading: "Interconnectors between countries",
        forms: ["interconnector", "interconnectors", "interconnectors"],
      },
      internal_line: {
        heading: "Lines within one country",
        forms: ["line within a country", "lines within a country", "lines within a country"],
      },
      storage: {
        heading: "Energy storage",
        forms: ["energy storage project", "energy storage projects", "energy storage projects"],
      },
      smart_grid: { heading: "Smart grids", forms: ["smart grid", "smart grids", "smart grids"] },
    },
    and: ", and ",
    lead: (total, kinds, drawn) =>
      `The Union list of projects of common and mutual interest holds ${total} for electricity that involve at least one of the ${SCOPE_COUNT_WORD.en} countries on the map: ${kinds}. The map draws ${drawn} of them.`,
    notPromise:
      "The list names the European Union's priorities. It does not confirm that a project will be built.",
    what: {
      heading: "What are PCI and PMI projects?",
      items: [
        "A PCI is a project of common interest: energy infrastructure that matters to several countries and that the European Union counts among its priorities.",
        "A PMI is a project of mutual interest: it links the Union with a country outside it, such as Serbia or Montenegro.",
        "Projects on the list have priority in permit procedures and, under set conditions, may apply for funds of the Connecting Europe Facility.",
      ],
    },
    croatia: {
      heading: "Which projects involve Croatia?",
      some: (count, names) => `Croatia takes part in ${count} on the list: ${names}.`,
      none: "Croatia takes part in none of the projects on the list.",
    },
    columns: ["Project", "Code", "Countries", "On the map"],
    drawn: "yes",
    notDrawn: (reason) => `no: ${reason}`,
    countries: {
      heading: "How many projects does each country have?",
      note: "A project that links several countries counts in each of them, so the sum is larger than the number of projects.",
      columns: ["Country", "Projects", "Codes"],
    },
    silent: {
      heading: "What does the list not say?",
      items: [
        "The list gives no state of works, year of completion, power or cost, so there are none here.",
        "A line on the map is drawn straight between the end points the act names. It is not the route.",
        "Only the electricity projects are here. The same list also holds gas, hydrogen and carbon dioxide projects.",
      ],
      plants: "Power plants under construction and planned, outside this list",
    },
    source: {
      heading: "Where is the data from?",
      act: "The Union list in the Official Journal",
      checked: (date) => `The list was last compared with the act on ${date}`,
      names: "The projects' names are those of the act's English text (European Commission, CC BY 4.0).",
      places:
        "The end points' locations are from OpenStreetMap (ODbL) and Global Energy Monitor (CC BY 4.0).",
    },
    door: {
      title: "Open the projects on the map",
      text: "the map with the EU projects layer on, next to the existing transmission lines",
    },
    link: (country, count) => `Planned EU projects, ${country}: ${count}`,
  },
};

const LAYERS = [...DEFAULT_LAYER_KEYS, "union"].join(",");

/** The list, once a build publishes it with the act's Croatian names; without them there is no page. */
const pageDoc = (site: SiteData): UnionProjects | null =>
  site.union && hasCroatianNames(site.union) ? site.union : null;

const mark = (project: UnionProject): string => `${project.list} ${project.code}`;

/** The act's name in the page's language, with the name the project is known by. */
function projectName(project: UnionProject, lang: Lang): string {
  const name = lang === "hr" ? (project.nameHr ?? project.name) : project.name;
  const known = lang === "hr" ? (project.knownAsHr ?? project.knownAs) : project.knownAs;
  return known === null ? name : `${name}, ${known}`;
}

/** A width and height in pixels every map has room for, a phone's included. */
const VIEW_PX = 320;
/** MapLibre's world is 512 px wide at zoom 0. */
const WORLD_PX = 512;
const SITE_ZOOM = 9;

/** The view that holds the whole project, as the map's `v` parameter; null for one that is not drawn. */
export function projectView(project: UnionProject): string | null {
  const { geometry } = project;
  if (geometry === null) return null;
  const points =
    geometry.type === "Point"
      ? [geometry.coordinates]
      : geometry.type === "LineString"
        ? geometry.coordinates
        : geometry.coordinates.flat();
  const lons = points.map(([lon]) => lon);
  const lats = points.map(([, lat]) => lat);
  const [west, east] = [Math.min(...lons), Math.max(...lons)];
  const [south, north] = [Math.min(...lats), Math.max(...lats)];
  const lat = (south + north) / 2;
  // a degree of latitude is drawn 1/cos(lat) times as long as one of longitude
  const span = Math.max(east - west, (north - south) / Math.cos((lat * Math.PI) / 180));
  const zoom = span === 0 ? SITE_ZOOM : Math.min(SITE_ZOOM, Math.log2((360 * VIEW_PX) / (WORLD_PX * span)));
  return `${lat.toFixed(3)},${((west + east) / 2).toFixed(3)},${zoom.toFixed(1)}`;
}

function kindTable(projects: readonly UnionProject[], lang: Lang, i18n: I18n): string {
  const copy = COPY[lang];
  return linkedTable(
    copy.columns,
    projects.map((project) => {
      const view = projectView(project);
      const name = e(projectName(project, lang));
      const reason = lang === "hr" ? (project.notDrawnHr ?? project.notDrawn) : project.notDrawn;
      return [
        view === null ? name : `<a href="${e(mapLink(lang, { l: LAYERS, v: view }))}">${name}</a>`,
        // the code stays on one line
        mark(project).replace(" ", "\u00a0"),
        project.countries.map((code) => i18n.country(code)).join(", "),
        view === null ? copy.notDrawn(reason ?? "–") : copy.drawn,
      ];
    }),
  );
}

const inCountry = (doc: UnionProjects, code: CountryCode): UnionProject[] =>
  doc.projects.filter((project) => project.countries.includes(code));

function unionPage(site: SiteData, doc: UnionProjects, lang: Lang): StaticPage {
  const i18n = createI18n(lang);
  const copy = COPY[lang];
  const byKind = UNION_KINDS.map((kind) => ({
    kind,
    projects: doc.projects.filter((project) => project.kind === kind),
  })).filter((group) => group.projects.length > 0);
  const total = counted(lang, doc.projects.length, copy.projects);
  const said = copy.lead(
    total,
    listed(
      byKind.map(({ kind, projects }) => counted(lang, projects.length, copy.kinds[kind].forms)),
      copy.and,
    ),
    i18n.number(unionCounts(doc).drawn),
  );
  const croatian = inCountry(doc, "HR");
  const croatia =
    croatian.length === 0
      ? copy.croatia.none
      : copy.croatia.some(
          counted(lang, croatian.length, copy.inProjects),
          croatian.map((project) => `${projectName(project, lang)}, ${mark(project)}`).join("; "),
        );
  const description = copy.description(total);
  const path = PATHS[lang].union;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].union,
    title: copy.title,
    description,
    heading: copy.heading,
    lead: `<p>${e(said)}</p><p>${e(copy.notPromise)}</p>`,
    doors: [
      {
        href: mapLink(lang, { l: LAYERS }),
        title: copy.door.title,
        text: copy.door.text,
        icon: icon(MapIcon),
      },
    ],
    sections: [
      { heading: copy.what.heading, html: list(copy.what.items.map((item) => e(item))) },
      { heading: copy.croatia.heading, html: `<p>${e(croatia)}</p>` },
      ...byKind.map(({ kind, projects }) => ({
        heading: copy.kinds[kind].heading,
        html: kindTable(projects, lang, i18n),
      })),
      {
        heading: copy.countries.heading,
        html:
          linkedTable(
            copy.countries.columns,
            SCOPE_COUNTRIES.map((code) => {
              const projects = inCountry(doc, code);
              return [
                `<a href="${e(PATHS[lang].country(code.toLowerCase()))}">${e(i18n.country(code))}</a>`,
                i18n.number(projects.length),
                projects.map(mark).join(", "),
              ];
            }),
          ) + `<p>${e(copy.countries.note)}</p><p>${e(i18n.country("XK"))}: ${e(KOSOVO_NOTE[lang])}</p>`,
      },
      {
        heading: copy.silent.heading,
        html: list([
          ...copy.silent.items.map((item) => e(item)),
          `<a href="${e(PATHS[lang].largest)}">${e(copy.silent.plants)}</a>`,
          ...promiseLinks(site, lang, null),
        ]),
      },
      {
        heading: copy.source.heading,
        html: list([
          `<a href="${e(doc.actUrl)}">${e(copy.source.act)}</a>: <span lang="en">${e(doc.act)}</span>`,
          e(`${copy.source.checked(i18n.date(doc.reviewed)).replace(/\.$/, "")}.`),
          e(copy.source.names),
          e(copy.source.places),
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
        dateModified: doc.reviewed,
        spatialCoverage: SCOPE_COUNTRIES.map((code) => ({ "@type": "Place", name: i18n.country(code) })),
        isBasedOn: [doc.actUrl],
        license: [SOURCE_TERMS.ccBy, SOURCE_TERMS.osm],
        creditText: i18n.t("attr_eu"),
        publisher: publisher(site, i18n),
        ...(site.siteUrl ? { url: site.siteUrl + path } : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: [
          [copy.what.heading, copy.what.items.join(" ")],
          [copy.croatia.heading, croatia],
          [copy.silent.heading, copy.silent.items.join(" ")],
        ].map(([name, text]) => ({
          "@type": "Question",
          name,
          acceptedAnswer: { "@type": "Answer", text },
        })),
      },
    ],
    lastModified: site.current.createdAt,
    breadcrumbs: [home(lang)],
  };
}

export function unionPages(site: SiteData): StaticPage[] {
  const doc = pageDoc(site);
  return doc ? LANGS.map((lang) => unionPage(site, doc, lang)) : [];
}

/** A link to the page: for a country, only when it has a project, with how many; for the home page, always. */
export function unionLinks(site: SiteData, lang: Lang, code: CountryCode | null): string[] {
  const doc = pageDoc(site);
  if (!doc) return [];
  const link = (text: string): string[] => [`<a href="${e(PATHS[lang].union)}">${e(text)}</a>`];
  if (code === null) return link(COPY[lang].heading);
  const count = inCountry(doc, code).length;
  return count === 0
    ? []
    : link(COPY[lang].link(createI18n(lang).country(code), createI18n(lang).number(count)));
}
