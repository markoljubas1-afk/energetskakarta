/**
 * "Obećano i izgrađeno" (tasks/todo.md, „stranica „Obećano i izgrađeno””): the public dates of new power plants
 * and what came of them, one page per language and its CSV. Every date and state links to the page it was read on.
 *
 * What a date means is decided in data/promises.ts. The words keep to what was found: "we found no confirmation
 * that it runs", never "it was not built"; no reasons and no blame. The list is a choice, not a sample, and the
 * page says so instead of giving a share of late projects.
 */
import {
  isMoved,
  isStale,
  outcomeOf,
  type Outcome,
  type PlantPromise,
  type ProjectState,
  type PromisedProject,
} from "../data/promises";
import { toHit, type SearchHit } from "../data/search";
import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { createI18n, type I18n } from "../i18n";
import { CSV_BOM, toCsv, type Cell } from "../share/csv";
import { LANGS, type Lang } from "../state/url";
import { displayName, pageWorthy } from "./assetPages";
import { keyFigures } from "./charts";
import { AUTHOR } from "./copy";
import { localDate } from "./energyPages";
import { KOSOVO_NOTE } from "./kosovo";
import { SOURCE_TERMS } from "./license";
import { counted, e, fullStop, list, listed, scrollable, table, type Forms } from "./markup";
import { monthName } from "./reportCopy";
import {
  ASSET_ZOOM,
  assetSlug,
  home,
  mapLink,
  other,
  PATHS,
  pressLink,
  publisher,
  SOURCE_REPOSITORY,
  type Section,
  type SiteData,
  type StaticPage,
} from "./site";

interface PromiseCopy {
  title: string;
  description: (total: string) => string;
  heading: string;
  projects: Forms;
  finding: (total: string, running: string, passed: string) => string;
  findingAhead: (total: string, running: string, ahead: string) => string;
  lead: string;
  choice: string;
  checked: (day: string) => string;
  figures: { label: string; total: string; running: string; ahead: string; passed: string; undated: string };
  figuresNote: { moved: (count: string) => string; passed: string; media: (count: string) => string };
  outcomes: Record<Outcome, string>;
  states: Record<ProjectState, string>;
  by: Record<PlantPromise["by"], string>;
  summary: {
    text: string;
    country: string;
    outcomes: Record<Outcome, string>;
    total: string;
    cell: (count: string, power: string) => string;
  };
  croatia: string;
  neighbours: string;
  chart: string;
  key: { first: string; latest: string; passed: string; running: string; today: string };
  columns: [string, string, string, string];
  noDate: string;
  noLater: string;
  undatedPage: string;
  asOf: (day: string) => string;
  stale: (day: string) => string;
  notes: string;
  quarter: (quarter: string, year: string) => string;
  half: (half: string, year: string) => string;
  summer: (year: string) => string;
  year: (year: string) => string;
  years: {
    heading: string;
    since: (day: string, plants: string) => string;
    plants: Forms;
    none: string;
    columns: [string, string, string];
    more: string;
  };
  method: { heading: string; items: string[] };
  take: {
    heading: string;
    csv: string;
    license: string;
    fix: string;
    mail: string;
    issue: string;
    or: string;
  };
  and: string;
  /** opens the counts of Croatia's projects on the page for journalists */
  followed: (count: string) => string;
  link: string;
  ownLink: string;
  variables: string[];
}

const COPY: Record<Lang, PromiseCopy> = {
  hr: {
    title: "Obećano i izgrađeno: rokovi novih elektrana",
    description: (total) =>
      `Kada je najavljeno da će nove elektrane u Hrvatskoj i susjedstvu početi raditi i što od toga radi: ${total}, svaki rok i stanje s izvorom.`,
    heading: "Obećano i izgrađeno",
    projects: ["projekt", "projekta", "projekata"],
    finding: (total, running, passed) =>
      `Od praćenih projekata (${total}) radi ${running}, a rok je prošao bez potvrde rada za ${passed}`,
    findingAhead: (total, running, ahead) =>
      `Od praćenih projekata (${total}) radi ${running}, a rok još traje za ${ahead}`,
    lead: "Za kada su nove elektrane najavljene i što od toga radi. Svaki rok i svako stanje vodi na stranicu na kojoj smo ga pročitali.",
    choice:
      "Ovo je izbor, a ne uzorak: svi hrvatski projekti u planu ili gradnji kojima je baza Global Energy Monitor u prosincu 2026. navodila godinu i projekti iz susjedstva za koje smo pročitali izvor. Zato se iz njega ne može izračunati koliki dio projekata kasni.",
    checked: (day) => `Popis je provjeren ${day}`,
    figures: {
      label: "Praćeni projekti",
      total: "Praćeni projekti",
      running: "Rade",
      ahead: "Rok još traje",
      passed: "Rok je prošao",
      undated: "Bez javnog roka",
    },
    figuresNote: {
      moved: (count) => `s pomaknutim rokom: ${count}`,
      passed: "nismo našli potvrdu da rade",
      media: (count) => `uz to prema datumu iz medija: ${count}`,
    },
    outcomes: {
      running: "radi",
      ahead: "rok još traje",
      passed: "rok je prošao, nismo našli potvrdu da radi",
      passed_media: "datum naveden u medijima je prošao, nismo našli potvrdu da radi",
      undated: "javni rok nismo našli",
    },
    states: {
      operating: "u pogonu",
      trial: "u probnom radu",
      building: "u gradnji",
      preparing: "u pripremi",
      unknown: "stanje nije poznato",
    },
    by: { investor: "investitor", authority: "nadležno tijelo", media: "mediji" },
    summary: {
      text: "Broj projekata i njihova snaga prema karti. „Prošao” znači da nismo našli potvrdu da elektrana radi.",
      country: "Zemlja",
      outcomes: {
        running: "Radi",
        passed: "Rok prošao",
        passed_media: "Datum iz medija prošao",
        ahead: "Rok još traje",
        undated: "Bez javnog roka",
      },
      total: "Ukupno",
      cell: (count, power) => `${count} (${power})`,
    },
    croatia: "Hrvatska",
    neighbours: "Susjedne zemlje",
    chart: "Od prvog do zadnjeg objavljenog roka, za projekte koji ga imaju:",
    key: {
      first: "prvi objavljeni datum",
      latest: "zadnji datum, tek dolazi",
      passed: "zadnji datum, prošao bez potvrde rada",
      running: "radi",
      today: "ovaj mjesec",
    },
    columns: ["Elektrana", "Prvi objavljeni rok", "Kasniji rok", "Stanje"],
    noDate: "nismo našli",
    noLater: "nismo našli",
    undatedPage: "bez datuma objave",
    asOf: (day) => `prema izvoru od ${day}`,
    stale: (day) => `zadnja provjera ${day}`,
    notes: "Napomene",
    quarter: (quarter, year) => `${quarter}. tromjesečje ${year}.`,
    half: (half, year) => `${half}. polugodište ${year}.`,
    summer: (year) => `ljeto ${year}.`,
    year: (year) => `${year}.`,
    years: {
      heading: "Pomiču li se godine u izvorima karte?",
      since: (day, plants) =>
        `Izvori karte, najviše Global Energy Monitor, pamte samo zadnju godinu puštanja u rad. Zato je od ${day} bilježimo pri svakoj izgradnji karte, zasad za ${plants} u planu i gradnji. To su godine iz baze, a ne javna obećanja.`,
      plants: ["elektranu", "elektrane", "elektrana"],
      none: "Od tada se nijedna godina nije promijenila.",
      columns: ["Elektrana", "Zemlja", "Godina i dan kad smo je prvi put vidjeli"],
      more: "Godine koje su se od tada promijenile:",
    },
    method: {
      heading: "Kako računamo?",
      items: [
        "Rok je dan do kojeg je najavljen početak rada: „2026.” traje do 31. prosinca 2026., a „ljeto 2027.” do kraja rujna.",
        "Da je rok prošao pišemo samo kad ga je naveo investitor ili nadležno tijelo. Datum koji navode samo mediji tako je i označen.",
        "„Nismo našli potvrdu da radi” znači upravo to. Elektrana možda radi, a da o tome nismo našli javni izvor.",
        "Početak gradnje, priključenje na mrežu i postavljanje turbina nisu rok početka rada. Navedeni su u napomenama.",
        "Probni rad računamo kao rad.",
        "Razloge ne navodimo ako ih ne navodi izvor.",
        "Popis vodimo ručno i pregledavamo ga svaka tri mjeseca. Uz projekt čija je provjera starija od 90 dana piše njezin datum.",
        "Ime i snaga elektrane su s karte, pa se mogu razlikovati od onih u izvoru.",
      ],
    },
    take: {
      heading: "Preuzimanje i ispravci",
      csv: "Preuzmi tablicu (CSV)",
      license: "Popis je dostupan pod licencijom ODbL 1.0, uz navođenje izvora: GridAtlas.",
      fix: "Znate li noviji rok ili imate izvor da elektrana radi? Pošaljite poveznicu",
      mail: "e-poštom",
      issue: "na GitHubu",
      or: "ili",
    },
    and: " i ",
    followed: (count) => `Hrvatski projekti koje pratimo: ${count}. Od toga`,
    link: "Obećano i izgrađeno: rokovi novih elektrana",
    ownLink: "Rok i stanje ovog projekta: Obećano i izgrađeno",
    variables: ["objavljeni rok početka rada", "stanje projekta", "snaga"],
  },
  en: {
    title: "Promised and built: when new power plants were due",
    description: (total) =>
      `When new power plants in Croatia and its neighbours were announced to start, and what runs today: ${total}, every date with its source.`,
    heading: "Promised and built",
    projects: ["project", "projects", "projects"],
    finding: (total, running, passed) =>
      `Of the projects followed (${total}), running: ${running}; past their date with no confirmation that they run: ${passed}`,
    findingAhead: (total, running, ahead) =>
      `Of the projects followed (${total}), running: ${running}; with a date still to come: ${ahead}`,
    lead: "When new power plants were announced to start, and what runs today. Every date and every state links to the page we read it on.",
    choice:
      "This is a choice, not a sample: every Croatian project planned or under construction that Global Energy Monitor gave a year for in December 2026, and projects in the neighbouring countries whose sources we have read. So it cannot tell what share of projects is late.",
    checked: (day) => `The list was checked on ${day}`,
    figures: {
      label: "Projects followed",
      total: "Projects followed",
      running: "Running",
      ahead: "Date still to come",
      passed: "Date has passed",
      undated: "No public date",
    },
    figuresNote: {
      moved: (count) => `with a date moved: ${count}`,
      passed: "no confirmation found that they run",
      media: (count) => `also, by a date in the media: ${count}`,
    },
    outcomes: {
      running: "running",
      ahead: "the date is still to come",
      passed: "the date has passed, we found no confirmation that it runs",
      passed_media: "the date given in the media has passed, we found no confirmation that it runs",
      undated: "we found no public date",
    },
    states: {
      operating: "in operation",
      trial: "in trial operation",
      building: "under construction",
      preparing: "in preparation",
      unknown: "state not known",
    },
    by: { investor: "investor", authority: "authority", media: "media" },
    summary: {
      text: "Number of projects and their capacity on the map. “Passed” means that we found no confirmation that the plant runs.",
      country: "Country",
      outcomes: {
        running: "Running",
        passed: "Date passed",
        passed_media: "Media date passed",
        ahead: "Still to come",
        undated: "No public date",
      },
      total: "Total",
      cell: (count, power) => `${count} (${power})`,
    },
    croatia: "Croatia",
    neighbours: "Neighbouring countries",
    chart: "From the first to the latest published date, for the projects that have one:",
    key: {
      first: "first published date",
      latest: "latest date, still to come",
      passed: "latest date, passed with no confirmation",
      running: "running",
      today: "this month",
    },
    columns: ["Power plant", "First published date", "Later date", "State"],
    noDate: "none found",
    noLater: "none found",
    undatedPage: "page not dated",
    asOf: (day) => `per a source of ${day}`,
    stale: (day) => `last checked ${day}`,
    notes: "Notes",
    quarter: (quarter, year) => `Q${quarter} ${year}`,
    half: (half, year) => `H${half} ${year}`,
    summer: (year) => `summer ${year}`,
    year: (year) => year,
    years: {
      heading: "Do the years in the map's sources move?",
      since: (day, plants) =>
        `The map's sources, mostly Global Energy Monitor, keep only the latest start year. So since ${day} we record it with every build of the map, at present for ${plants} planned or under construction. These are years from a database, not public promises.`,
      plants: ["power plant", "power plants", "power plants"],
      none: "No year has changed since then.",
      columns: ["Power plant", "Country", "Year and the day we first saw it"],
      more: "The years that have changed since then:",
    },
    method: {
      heading: "How do we count?",
      items: [
        "A date lasts to its last day: “2026” to 31 December 2026, “summer 2027” to the end of September.",
        "We say that a date has passed only when the investor or an authority gave it. A date that only the media gave is marked as such.",
        "“We found no confirmation that it runs” means just that. The plant may be running without a public source that we found.",
        "The start of construction, the grid connection and the installation of turbines are not the start of operation. They are in the notes.",
        "Trial operation counts as running.",
        "We give no reasons unless the source does.",
        "The list is kept by hand and reviewed every three months. A project last checked more than 90 days ago shows the date of the check.",
        "A plant's name and capacity are those on the map, so they may differ from the source.",
      ],
    },
    take: {
      heading: "Download and corrections",
      csv: "Download the table (CSV)",
      license: "The list is available under the ODbL 1.0 licence, with attribution: GridAtlas.",
      fix: "Do you know a newer date, or have a source showing that a plant runs? Send the link",
      mail: "by email",
      issue: "on GitHub",
      or: "or",
    },
    and: " and ",
    followed: (count) => `Croatian projects we follow: ${count}. Of these,`,
    link: "Promised and built: when new power plants were due",
    ownLink: "This project's date and state: Promised and built",
    variables: ["published start date", "state of the project", "capacity"],
  },
};

type PlantHit = Extract<SearchHit, { kind: "plant" }>;

interface Row {
  project: PromisedProject;
  hit: PlantHit;
  outcome: Outcome;
}

interface Shown {
  rows: Row[];
  /** the day the page speaks of: a year's promise passes on 1 January, and the pages are built every day */
  today: string;
  checked: string;
}

const shownBySite = new WeakMap<SiteData, Shown | null>();

/** The projects the map still has, worked out once per release; null without the list. */
function shown(site: SiteData): Shown | null {
  const known = shownBySite.get(site);
  if (known !== undefined) return known;
  const listed = site.promises;
  let found: Shown | null = null;
  if (listed) {
    const wanted = new Set(listed.projects.map((project) => project.id));
    const hits = new Map(
      site.index.rows.flatMap((row): [string, PlantHit][] => {
        const hit = toHit(row);
        return hit.kind === "plant" && wanted.has(hit.id) ? [[hit.id, hit]] : [];
      }),
    );
    const today = localDate(site.builtAt ?? site.energyUpdatedAt ?? site.current.createdAt, "Europe/Zagreb");
    const rows = listed.projects.flatMap((project): Row[] => {
      const hit = hits.get(project.id);
      return hit ? [{ project, hit, outcome: outcomeOf(project, today) }] : [];
    });
    if (rows.length > 0) found = { rows, today, checked: listed.checked };
  }
  shownBySite.set(site, found);
  return found;
}

/** "2028-08" → "kolovoz 2028.", "2026-Q2" → "2. tromjesečje 2026.", "2026" → "2026." */
export function dueText(due: string, lang: Lang): string {
  const copy = COPY[lang];
  const [year = "", part = ""] = due.split("-");
  if (part === "") return copy.year(year);
  if (part === "summer") return copy.summer(year);
  if (part.startsWith("Q")) return copy.quarter(part.slice(1), year);
  if (part.startsWith("H")) return copy.half(part.slice(1), year);
  return monthName(lang, due);
}

const siteName = (url: string): string => new URL(url).hostname.replace(/^www\./, "");

/** Everything one language's page says about a row. */
class Words {
  readonly copy: PromiseCopy;
  readonly i18n: I18n;

  constructor(
    readonly lang: Lang,
    readonly today: string,
  ) {
    this.copy = COPY[lang];
    this.i18n = createI18n(lang);
  }

  name({ hit }: Row): string {
    return displayName(hit, this.i18n);
  }

  /** Kosovo carries the EU's footnote wherever it is named */
  country({ hit }: Row): string {
    return hit.country ? this.i18n.country(hit.country) + (hit.country === "XK" ? "*" : "") : "";
  }

  promise(promise: PlantPromise): string {
    const { copy, i18n, lang } = this;
    const when = promise.said === undefined ? copy.undatedPage : i18n.date(promise.said);
    return `<a href="${e(promise.source)}" rel="noopener">${e(dueText(promise.due, lang))}</a> (${e(copy.by[promise.by])}, ${e(when)})`;
  }

  state({ project, outcome }: Row): string {
    const { copy, i18n } = this;
    const { state, seen, source } = project.now;
    const word = e(copy.states[state]);
    const known =
      source === undefined || seen === undefined
        ? word
        : `<a href="${e(source)}" rel="noopener">${word}</a> (${e(copy.asOf(i18n.date(seen)))})`;
    return [
      known,
      // "in trial operation" already says that it runs, and the empty dates that there are none
      ...(outcome === "running" || outcome === "undated" ? [] : [e(copy.outcomes[outcome])]),
      ...(isStale(project, this.today) ? [e(copy.stale(i18n.date(project.checked)))] : []),
    ].join("; ");
  }
}

const powerOf = (rows: readonly Row[]): number =>
  rows.reduce((sum, { hit }) => sum + (hit.capacityMw ?? 0), 0);

/** The page's two parts: Croatia, then the neighbours. */
const isHome = ({ hit }: Row): boolean => hit.country === "HR";

const ORDER: Record<Outcome, number> = { running: 0, passed: 1, passed_media: 2, ahead: 3, undated: 4 };

/** What runs, then what is past its date, then what is still to come by date, then what has none. */
const inOrder = (rows: readonly Row[]): Row[] =>
  [...rows].sort((a, b) => {
    const until = (row: Row): string => row.project.promises.at(-1)?.until ?? "";
    return (
      ORDER[a.outcome] - ORDER[b.outcome] ||
      until(a).localeCompare(until(b)) ||
      (b.hit.capacityMw ?? 0) - (a.hit.capacityMw ?? 0) ||
      a.hit.id.localeCompare(b.hit.id)
    );
  });

/** A day as a place on an axis of whole years, 0 to 1000. */
function placeOn(day: string, from: number, years: number): string {
  const year = Number(day.slice(0, 4));
  const start = Date.UTC(year, 0, 1);
  const part = (Date.parse(day) - start) / (Date.UTC(year + 1, 0, 1) - start);
  return (((year - from + part) / years) * 1000).toFixed(1);
}

const MARK: Record<Outcome, string> = {
  running: "runs",
  ahead: "ahead",
  passed: "passed",
  passed_media: "passed",
  undated: "ahead",
};

/**
 * One line per project with a date: a ring where it was first due, a dot at the latest date, and for a plant
 * that runs the day a page first said so. Marks are points drawn with a round stroke, which stay round while the
 * drawing is stretched (motorwayPages.ts). Hidden from assistive technology: the table under it says the same.
 */
function timeline(rows: readonly Row[], all: readonly Row[], words: Words): string {
  const { copy } = words;
  const dated = inOrder(rows).filter((row) => row.project.promises.length > 0);
  if (dated.length === 0) return "";
  // both parts of the page share one scale
  const days = [
    words.today,
    ...all.flatMap(({ project, outcome }) => [
      ...project.promises.map((promise) => promise.until),
      ...(outcome === "running" && project.now.seen ? [project.now.seen] : []),
    ]),
  ].map((day) => Number(day.slice(0, 4)));
  const from = Math.min(...days);
  const years = Math.max(...days) - from + 1;
  const x = (day: string): string => placeOn(day, from, years);
  const grid = Array.from({ length: years + 1 }, (_, i) => {
    const at = ((i / years) * 1000).toFixed(1);
    return `<path class="tick" d="M${at} 0V24"/>`;
  }).join("");
  // drawn at the start of the month: every due date is a month's last day, so nothing changes sides within one, and
  // the page's hash (prerender.ts) does not change with every day's build
  const now = `<path class="now" d="M${x(`${words.today.slice(0, 7)}-01`)} 0V24"/>`;
  const lines = dated.map((row) => {
    const { project, outcome } = row;
    const [first] = project.promises;
    const latest = project.promises.at(-1);
    if (!first || !latest) return "";
    const runs = outcome === "running" ? project.now.seen : undefined;
    const last = runs ?? latest.until;
    const ring = first.until !== last;
    const marks =
      (ring
        ? `<path class="span" d="M${x(first.until)} 12H${x(last)}"/><path class="first" d="M${x(first.until)} 12h0"/><path class="hole" d="M${x(first.until)} 12h0"/>`
        : "") + `<path class="${MARK[outcome]}" d="M${x(last)} 12h0"/>`;
    const said = [
      dueText(first.due, words.lang),
      ...(runs ? [copy.key.running] : latest === first ? [] : [dueText(latest.due, words.lang)]),
    ].join(" → ");
    return `<div class="drow"><span class="dname">${e(words.name(row))}</span><svg viewBox="0 0 1000 24" preserveAspectRatio="none" focusable="false">${grid}${now}${marks}</svg><span class="dsaid">${e(said)}</span></div>`;
  });
  const labels = Array.from({ length: years }, (_, i) => `<span>${String(from + i)}</span>`).join("");
  const kinds = [
    ...(lines.some((line) => line.includes('class="first"')) ? (["first"] as const) : []),
    ...(dated.some((row) => row.outcome === "running") ? (["running"] as const) : []),
    ...(dated.some((row) => row.outcome === "ahead") ? (["latest"] as const) : []),
    ...(dated.some((row) => MARK[row.outcome] === "passed") ? (["passed"] as const) : []),
    "today" as const,
  ];
  const key = kinds.map((kind) => `<span><i class="d-${kind}"></i>${e(copy.key[kind])}</span>`).join("");
  return `<p>${e(copy.chart)}</p><div class="dues" aria-hidden="true">${lines.join("")}<div class="drow years"><span></span><div class="ticks">${labels}</div><span></span></div><div class="key">${key}</div></div>`;
}

function projectTable(rows: readonly Row[], words: Words, withCountry: boolean, name: string): string {
  const { copy, i18n, lang } = words;
  const body = inOrder(rows).map((row) => {
    const { hit, project } = row;
    const [first, ...later] = project.promises;
    const link = pageWorthy(hit)
      ? PATHS[lang].asset(assetSlug(hit.id))
      : mapLink(lang, {
          sel: hit.id,
          v: `${hit.lat.toFixed(4)},${hit.lon.toFixed(4)},${String(ASSET_ZOOM)}`,
        });
    const about = [
      ...(withCountry ? [words.country(row)] : []),
      ...(hit.capacityMw === null ? [] : [i18n.power(hit.capacityMw)]),
    ].join(", ");
    const cells = [
      first ? words.promise(first) : e(copy.noDate),
      later.length > 0
        ? later.map((each) => words.promise(each)).join("; ")
        : first && row.outcome !== "running"
          ? e(copy.noLater)
          : "–",
      words.state(row),
    ];
    return `<tr id="${assetSlug(hit.id)}"><th scope="row"><a href="${e(link)}">${e(words.name(row))}</a>${about ? `, ${e(about)}` : ""}</th>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`;
  });
  const head = copy.columns.map((column) => `<th scope="col">${e(column)}</th>`).join("");
  return scrollable(
    `<table class="due"><thead><tr>${head}</tr></thead><tbody>${body.join("")}</tbody></table>`,
    [name, ...copy.columns],
  );
}

function notes(rows: readonly Row[], words: Words): string {
  const { copy, lang } = words;
  const items = inOrder(rows).flatMap((row) => {
    const { noteHr, noteEn, noteSources } = row.project;
    const note = lang === "hr" ? noteHr : noteEn;
    if (note === undefined) return [];
    const sources = noteSources.map((url) => `<a href="${e(url)}" rel="noopener">${e(siteName(url))}</a>`);
    return [`<b>${e(words.name(row))}</b>: ${e(fullStop(note))} (${listed(sources, copy.and)})`];
  });
  return items.length > 0 ? `<h3>${e(copy.notes)}</h3>${list(items)}` : "";
}

const kosovoNote = (lang: Lang): string => `<p>* ${e(KOSOVO_NOTE[lang])}</p>`;

function partSection(heading: string, rows: readonly Row[], all: readonly Row[], words: Words): Section[] {
  if (rows.length === 0) return [];
  const kosovo = rows.some(({ hit }) => hit.country === "XK");
  return [
    {
      heading,
      html:
        timeline(rows, all, words) +
        projectTable(
          rows,
          words,
          rows.some((row) => !isHome(row)),
          heading,
        ) +
        (kosovo ? kosovoNote(words.lang) : "") +
        notes(rows, words),
    },
  ];
}

/** The years the map's sources give planned plants: what has moved since the record began. */
function yearsSection(site: SiteData, words: Words): Section[] {
  const record = site.plannedYears;
  if (!record?.since) return [];
  const { copy, i18n, lang } = words;
  const names = new Map(
    site.index.rows.flatMap((row): [string, string][] => {
      const hit = toHit(row);
      return hit.kind === "plant" && hit.id in record.plants ? [[hit.id, displayName(hit, i18n)]] : [];
    }),
  );
  const followed = Object.values(record.plants).filter((plant) => !plant.gone).length;
  const moved = Object.entries(record.plants)
    .filter(([, plant]) => plant.years.length > 1)
    .map(([id, plant]) => [
      names.get(id) ?? plant.name ?? id,
      i18n.country(plant.country) + (plant.country === "XK" ? "*" : ""),
      plant.years
        .map(({ year, seen }) => `${year === null ? "–" : copy.year(String(year))} (${i18n.date(seen)})`)
        .join(" → "),
    ])
    .sort((a, b) => (a[0] ?? "").localeCompare(b[0] ?? "", lang));
  return [
    {
      heading: copy.years.heading,
      html:
        `<p>${e(copy.years.since(i18n.date(record.since), counted(lang, followed, copy.years.plants)))}</p>` +
        (moved.length === 0
          ? `<p>${e(copy.years.none)}</p>`
          : `<p>${e(copy.years.more)}</p>${table([...copy.years.columns], moved)}`),
    },
  ];
}

function promisePage(site: SiteData, data: Shown, lang: Lang): StaticPage {
  const words = new Words(lang, data.today);
  const { copy, i18n } = words;
  const { rows } = data;
  const count = (outcomes: readonly Outcome[]): number =>
    rows.filter((row) => outcomes.includes(row.outcome)).length;
  const n = (value: number): string => i18n.number(value);
  const [running, passed, ahead] = [count(["running"]), count(["passed"]), count(["ahead"])];
  const media = count(["passed_media"]);
  const croatian = rows.filter(isHome);
  const abroad = rows.filter((row) => !isHome(row));
  const total = counted(lang, rows.length, copy.projects);
  const found =
    passed > 0
      ? copy.finding(n(rows.length), n(running), n(passed))
      : copy.findingAhead(n(rows.length), n(running), n(ahead));
  const cell = (some: readonly Row[]): string =>
    some.length === 0 ? "–" : copy.summary.cell(n(some.length), i18n.power(powerOf(some)));
  const shownOutcomes = (Object.keys(ORDER) as Outcome[]).filter((outcome) => count([outcome]) > 0);
  const cells = (some: readonly Row[]): string[] => [
    ...shownOutcomes.map((outcome) => cell(some.filter((row) => row.outcome === outcome))),
    cell(some),
  ];
  const countries = SCOPE_COUNTRIES.filter((code) => rows.some(({ hit }) => hit.country === code));
  const summary =
    table(
      [
        copy.summary.country,
        ...shownOutcomes.map((outcome) => copy.summary.outcomes[outcome]),
        copy.summary.total,
      ],
      [
        ...countries.map((code) => [
          i18n.country(code) + (code === "XK" ? "*" : ""),
          ...cells(rows.filter(({ hit }) => hit.country === code)),
        ]),
        [copy.summary.total, ...cells(rows)],
      ],
    ) + (countries.includes("XK") ? kosovoNote(lang) : "");
  const { take } = copy;
  const path = PATHS[lang].promises;
  const description = copy.description(total);
  const csv = PATHS[lang].promisesCsv;
  return {
    path,
    lang,
    alternatePath: PATHS[other(lang)].promises,
    title: copy.title,
    description,
    heading: copy.heading,
    lead: [copy.lead, copy.choice, fullStop(copy.checked(i18n.date(data.checked)))]
      .map((paragraph) => `<p>${e(paragraph)}</p>`)
      .join(""),
    figures: keyFigures(
      [
        {
          label: copy.figures.total,
          value: n(rows.length),
          unit: "",
          note: copy.figuresNote.moved(n(rows.filter(({ project }) => isMoved(project)).length)),
        },
        { label: copy.figures.running, value: n(running), unit: "" },
        {
          label: copy.figures.passed,
          value: n(passed),
          unit: "",
          note: [copy.figuresNote.passed, ...(media > 0 ? [copy.figuresNote.media(n(media))] : [])].join(
            "; ",
          ),
        },
        { label: copy.figures.ahead, value: n(ahead), unit: "" },
        { label: copy.figures.undated, value: n(count(["undated"])), unit: "" },
      ],
      copy.figures.label,
      true,
    ),
    sections: [
      { heading: found, html: `<p>${e(copy.summary.text)}</p>${summary}` },
      ...partSection(copy.croatia, croatian, rows, words),
      ...partSection(copy.neighbours, abroad, rows, words),
      ...yearsSection(site, words),
      { heading: copy.method.heading, html: list(copy.method.items.map((item) => e(item))) },
      {
        heading: take.heading,
        html: list([
          `<a href="${csv}" download>${e(take.csv)}</a>`,
          `<a href="${SOURCE_TERMS.osm}">${e(take.license)}</a>`,
          `${e(take.fix)} <a href="mailto:${e(AUTHOR.email)}">${e(take.mail)}</a> ${e(take.or)} <a href="${SOURCE_REPOSITORY}/issues">${e(take.issue)}</a>.`,
          pressLink(lang),
        ]),
      },
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: copy.title,
        description,
        inLanguage: lang,
        isAccessibleForFree: true,
        dateModified: data.checked,
        spatialCoverage: SCOPE_COUNTRIES.filter((code) => rows.some(({ hit }) => hit.country === code)).map(
          (code) => ({ "@type": "Place", name: i18n.country(code) }),
        ),
        variableMeasured: copy.variables.map((name) => ({ "@type": "PropertyValue", name })),
        license: SOURCE_TERMS.osm,
        publisher: publisher(site, i18n),
        ...(site.siteUrl
          ? {
              url: site.siteUrl + path,
              distribution: [
                { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: site.siteUrl + csv },
              ],
            }
          : {}),
      },
    ],
    lastModified: site.energyUpdatedAt ?? site.current.createdAt,
    breadcrumbs: [home(lang)],
  };
}

/** The page in both languages; none while the build has no such list. */
export function promisePages(site: SiteData): StaticPage[] {
  const data = shown(site);
  return data ? LANGS.map((lang) => promisePage(site, data, lang)) : [];
}

const CSV_HEADER = [
  "id",
  "name",
  "country",
  "capacity_mw",
  "first_due",
  "first_due_until",
  "first_due_said",
  "first_due_by",
  "first_due_source",
  "latest_due",
  "latest_due_until",
  "latest_due_said",
  "latest_due_by",
  "latest_due_source",
  "state",
  "state_seen",
  "state_source",
  "outcome",
  "outcome_on",
  "note",
  "note_sources",
  "checked",
];

/** The page's table as CSV, one file beside each language's page: path → content. */
export function promiseCsvFiles(site: SiteData): [string, string][] {
  const data = shown(site);
  if (!data) return [];
  return LANGS.map((lang) => {
    const words = new Words(lang, data.today);
    const due = (promise: PlantPromise | undefined): Cell[] =>
      promise
        ? [promise.due, promise.until, promise.said ?? null, promise.by, promise.source]
        : [null, null, null, null, null];
    const rows = [
      ...inOrder(data.rows.filter(isHome)),
      ...inOrder(data.rows.filter((row) => !isHome(row))),
    ].map((row): Cell[] => {
      const { project, hit, outcome } = row;
      return [
        hit.id,
        words.name(row),
        hit.country,
        hit.capacityMw,
        ...due(project.promises[0]),
        ...due(project.promises.at(-1)),
        project.now.state,
        project.now.seen ?? null,
        project.now.source ?? null,
        outcome,
        data.today,
        (lang === "hr" ? project.noteHr : project.noteEn) ?? null,
        project.noteSources.join(" ") || null,
        project.checked,
      ];
    });
    return [PATHS[lang].promisesCsv, CSV_BOM + toCsv({ header: CSV_HEADER, rows })];
  });
}

/** Croatia's projects by what came of their dates, in the words and with the counts of the page's first table. */
export function croatianPromises(site: SiteData, lang: Lang): string | null {
  const rows = shown(site)?.rows.filter(isHome) ?? [];
  if (rows.length === 0) return null;
  const copy = COPY[lang];
  const i18n = createI18n(lang);
  const counts = (Object.keys(ORDER) as Outcome[]).flatMap((outcome) => {
    const count = rows.filter((row) => row.outcome === outcome).length;
    // that none runs, or that no date passed, is said too; the other states only when there are such projects
    return count > 0 || outcome === "running" || outcome === "passed"
      ? [`${copy.summary.outcomes[outcome].toLocaleLowerCase(lang)}: ${i18n.number(count)}`]
      : [];
  });
  return `${copy.followed(i18n.number(rows.length))} ${counts.join("; ")}.`;
}

/** A link to the page: for a country, only when the list has a project there; for other pages, always. */
export function promiseLinks(site: SiteData, lang: Lang, code: CountryCode | null): string[] {
  const data = shown(site);
  if (!data || (code !== null && !data.rows.some(({ hit }) => hit.country === code))) return [];
  return [`<a href="${PATHS[lang].promises}">${e(COPY[lang].link)}</a>`];
}

/** From a plant's own page to its row; empty for a plant that is not on the list. */
export function projectLink(site: SiteData, lang: Lang, id: string): string[] {
  return shown(site)?.rows.some(({ hit }) => hit.id === id)
    ? [`<a href="${PATHS[lang].promises}#${assetSlug(id)}">${e(COPY[lang].ownLink)}</a>`]
    : [];
}
