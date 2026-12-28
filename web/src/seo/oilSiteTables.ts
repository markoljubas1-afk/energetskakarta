/**
 * The section "Larger oil terminals and refineries" of the page about oil stocks: the hand-kept list of the map's
 * layer (data/oilSites.ts) as two tables, because a terminal's cubic metres and a refinery's tonnes a year are
 * not to be read against each other.
 */
import { oilCapacity, oilNote, type OilKind, type OilSite, type OilSites } from "../data/oilSites";
import { DEFAULT_LAYER_KEYS, SCOPE_COUNTRIES } from "../domain";
import { createI18n } from "../i18n";
import type { Lang } from "../state/url";
import { e, linkedTable, list } from "./markup";
import { mapLink } from "./site";

const LAYERS = [...DEFAULT_LAYER_KEYS, "oil"].join(",");
const SITE_ZOOM = "11";
/** The list's countries: the whole region the map covers, from Sicily to Vienna. */
const REGION_VIEW = "43.5,15.5,5.2";

interface Copy {
  heading: string;
  intro: string;
  map: string;
  kinds: Record<OilKind, { heading: string; columns: string[] }>;
  shared: (name: string) => string;
  group: (name: string, capacity: string) => string;
  notes: string;
  sources: string;
  checked: (date: string) => string;
}

const COPY: Record<Lang, Copy> = {
  hr: {
    heading: "Gdje su veći naftni terminali i rafinerije?",
    intro:
      "Popis vodimo ručno i nije potpun. Kapacitet je naveden samo ako ga objavljuje operater, javno tijelo ili strukovna udruga. Koliko je pojedini objekt trenutačno popunjen, nitko ne objavljuje.",
    map: "Terminali i rafinerije na karti",
    kinds: {
      terminal: {
        heading: "Terminali",
        columns: ["Terminal", "Kapacitet skladišta", "Zemlja", "Operator", "Status"],
      },
      refinery: {
        heading: "Rafinerije",
        columns: ["Rafinerija", "Kapacitet prerade", "Zemlja", "Operator", "Status"],
      },
    },
    shared: (name) => `Zajednički, ${name}`,
    group: (name, capacity) =>
      `${name} objavljuje samo zajednički kapacitet svojih terminala: ${capacity}. Koliko od toga ima pojedini terminal, ne navodi.`,
    notes: "Napomene",
    sources: "Izvori popisa",
    checked: (date) => `Lokacije su iz OpenStreetMapa (ODbL). Najstarija provjera izvora: ${date}`,
  },
  en: {
    heading: "Where are the larger oil terminals and refineries?",
    intro:
      "We keep the list by hand and it is not complete. A capacity is given only where the operator, a public body or an industry association publishes it. Nobody publishes how full a single site is at the moment.",
    map: "Terminals and refineries on the map",
    kinds: {
      terminal: {
        heading: "Terminals",
        columns: ["Terminal", "Storage capacity", "Country", "Operator", "Status"],
      },
      refinery: {
        heading: "Refineries",
        columns: ["Refinery", "Processing capacity", "Country", "Operator", "Status"],
      },
    },
    shared: (name) => `Shared, ${name}`,
    group: (name, capacity) =>
      `${name} publishes only one capacity for all its terminals together: ${capacity}. It does not say how much of it each terminal has.`,
    notes: "Notes",
    sources: "Sources of the list",
    checked: (date) => `Locations are OpenStreetMap’s (ODbL). Oldest check of a source: ${date}`,
  },
};

/** In the site's order of countries, then by name. */
const ordered = (sites: readonly OilSite[], lang: Lang): OilSite[] =>
  [...sites].sort(
    (a, b) =>
      SCOPE_COUNTRIES.indexOf(a.country) - SCOPE_COUNTRIES.indexOf(b.country) ||
      a.name.localeCompare(b.name, lang),
  );

export function oilSitesSection(doc: OilSites, lang: Lang): { heading: string; html: string } {
  const i18n = createI18n(lang);
  const { t } = i18n;
  const copy = COPY[lang];
  const sites = ordered(doc.sites, lang);
  const groupName = (site: OilSite): string | null =>
    doc.groups.find((group) => group.id === site.group)?.name ?? null;

  const kindTable = (kind: OilKind): string => {
    const rows = sites
      .filter((site) => site.kind === kind)
      .map((site): [string, ...string[]] => {
        const [lon, lat] = site.location;
        const shared = groupName(site);
        return [
          `<a href="${e(mapLink(lang, { l: LAYERS, v: `${lat},${lon},${SITE_ZOOM}` }))}">${e(site.name)}</a>`,
          // right after the name: on a phone the last columns wait for a scroll
          shared === null ? (oilCapacity(site, i18n) ?? t("oilUnknown")) : copy.shared(shared),
          i18n.country(site.country),
          site.operator ?? t("unknown"),
          t(`oilStatus_${site.status}`),
        ];
      });
    return rows.length === 0
      ? ""
      : `<h3>${e(copy.kinds[kind].heading)}</h3>${linkedTable(copy.kinds[kind].columns, rows)}`;
  };

  const groups = doc.groups
    .map((group) => `<p>${e(copy.group(group.name, oilCapacity(group, i18n) ?? t("oilUnknown")))}</p>`)
    .join("");
  const notes = sites.flatMap((site) => {
    const note = oilNote(site, i18n);
    return note === null ? [] : [`${e(site.name)}: ${e(note)}`];
  });
  // one address can stand for many sites: it is linked once, with the sites it speaks of
  const cited = new Map<string, Set<string>>();
  const cite = (url: string | undefined, name: string): void => {
    if (url !== undefined) cited.set(url, (cited.get(url) ?? new Set()).add(name));
  };
  for (const site of sites) {
    cite(site.capacitySource, site.name);
    cite(site.source, site.name);
  }
  for (const group of doc.groups) cite(group.capacitySource, group.name);

  return {
    heading: copy.heading,
    html:
      `<p>${e(copy.intro)}</p>` +
      `<p><a href="${e(mapLink(lang, { l: LAYERS, v: REGION_VIEW }))}">${e(copy.map)}</a></p>` +
      kindTable("terminal") +
      groups +
      kindTable("refinery") +
      (notes.length > 0 ? `<h3>${e(copy.notes)}</h3>${list(notes)}` : "") +
      `<h3>${e(copy.sources)}</h3>` +
      list([
        ...[...cited].map(
          ([url, names]) =>
            `<a href="${e(url)}">${e(new URL(url).hostname.replace(/^www\./, ""))}</a>: ${e([...names].join(", "))}`,
        ),
        e(copy.checked(i18n.date(doc.checked))),
      ]),
  };
}
