/**
 * The learning corner's worksheets (tasks/todo.md, "Plan: kviz i radni listovi u Edukaciji"): the list with notes
 * for teachers, three sheets of one A4 page each, and one page with all the answers. The words are in worksheets.ts.
 *
 * A sheet is an ordinary page that prints as a sheet: the print rules in style.ts leave out the site's bar, foot
 * and card and print black on white from the dark theme too. The drawings are our own, with no piece of the map.
 */
import { BookOpenCheck, FileText } from "lucide-react";

import { createI18n } from "../i18n";
import { LANGS, type Lang } from "../state/url";
import { COPY } from "./copy";
import { doors, e, linkedTable, list, table } from "./markup";
import { icon } from "./pageDoors";
import { home, other, PATHS, publisher, type SiteData, type StaticPage } from "./site";
import {
  CAPACITIES,
  SHEET_KEYS,
  SHEETS,
  SOURCE_NAMES,
  type Figure,
  type Sheet,
  type SheetKey,
  type Task,
} from "./worksheets";

interface ListCopy {
  title: string;
  crumb: string;
  description: string;
  lead: string;
  sheetsHeading: string;
  answersCard: [title: string, text: string];
  notesHeading: string;
  notes: string[];
  linksHeading: string;
  linksIntro: string;
  linksHead: string[];
  /** the last note, with its links to the learning page and the quiz */
  review: (learn: string, quiz: string) => string;
  /** first cell: text and, for the Croatian curricula, its address in Narodne novine */
  links: [subject: string, href: string | null, sheet: string, what: string][];
  /** one sheet, in its page's title */
  sheet: string;
  tasks: string;
  print: string;
  name: string;
  group: string;
  sources: string;
  reuse: string;
  answersTitle: string;
  answersCrumb: string;
  answersDescription: string;
  answersLead: string;
  mistake: string;
}

const LIST_COPY: Record<Lang, ListCopy> = {
  hr: {
    title: "Radni listovi o energiji",
    crumb: "Radni listovi",
    description:
      "Tri besplatna radna lista o struji i energiji za osnovnu školu i gimnaziju, spremna za ispis na A4, s rješenjima i uputama za nastavnike.",
    lead: "Tri lista za nastavu, svaki na jednoj stranici A4, s rješenjima. Smiju se slobodno umnožavati za nastavu uz navođenje GridAtlasa (gridatlas.eu) i izvora s lista.",
    sheetsHeading: "Listovi",
    answersCard: ["Rješenja svih listova", "odgovori, postupak i česta pogreška uz svaki list"],
    notesHeading: "Upute nastavnicima",
    notes: [
      "Svaki je list predviđen za jedan školski sat. Zadaci idu od lakših prema težima, pa se zadnji mogu dati i za domaću zadaću.",
      "Ispis: otvorite list i upotrijebite ispis u pregledniku (Ctrl+P, na Macu ⌘P). Izbornik i podnožje stranice ne ispisuju se. Listovi su crno-bijeli.",
      "Jedino zadnji zadatak na listu „Put struje” traži internet. Dovoljan je jedan uređaj po skupini.",
      "Rješenja su javna, pa ih mogu pronaći i učenici.",
      "Brojke na listovima su stalne i imaju datum ili godinu. Karta se redovito osvježava, pa se na njoj s vremenom mogu razlikovati.",
    ],
    review: (learn, quiz) =>
      `Za uvod može poslužiti <a href="${learn}">Edukacija</a>, a za ponavljanje <a href="${quiz}">kviz</a>.`,
    linksHeading: "Povezano s ishodima",
    linksIntro:
      "Oznake su iz kurikuluma objavljenih u Narodnim novinama 2019. Povezanost je naša procjena, a ne odobrenje Ministarstva.",
    linksHead: ["Kurikulum", "List", "Ishodi"],
    links: [
      [
        "Tehnička kultura (NN 7/2019)",
        "https://narodne-novine.nn.hr/clanci/sluzbeni/2019_01_7_161.html",
        "Put struje",
        "TK OŠ B.8.2",
      ],
      [
        "Fizika (NN 10/2019)",
        "https://narodne-novine.nn.hr/clanci/sluzbeni/2019_01_10_210.html",
        "Snaga i energija",
        "FIZ OŠ D.7.6 i FIZ OŠ D.8.3",
      ],
      [
        "Geografija (NN 7/2019)",
        "https://narodne-novine.nn.hr/clanci/sluzbeni/2019_01_7_145.html",
        "Izvori energije",
        "GEO OŠ C.6.4 i, za zadatke sa zvjezdicom, GEO SŠ B.C.2.8",
      ],
    ],
    sheet: "Radni list",
    tasks: "Zadaci",
    print:
      "Za ispis upotrijebite ispis u pregledniku (Ctrl+P, na Macu ⌘P). List stane na jednu stranicu A4, a izbornik i podnožje se ne ispisuju.",
    name: "Ime i prezime",
    group: "Razred",
    sources: "Izvori",
    reuse: "Smije se umnožavati za nastavu uz navođenje GridAtlasa (gridatlas.eu) i izvora s lista.",
    answersTitle: "Rješenja radnih listova",
    answersCrumb: "Rješenja",
    answersDescription:
      "Rješenja triju radnih listova o struji i energiji, s postupkom i čestom pogreškom uz svaki list. Za nastavnike.",
    answersLead: "Za nastavnike: odgovori i postupak za svaki zadatak te pogreška na koju vrijedi paziti.",
    mistake: "Česta pogreška",
  },
  en: {
    title: "Worksheets about energy",
    crumb: "Worksheets",
    description:
      "Three free worksheets about electricity and energy for ages 11 to 17, ready to print on A4, with answers and notes for teachers.",
    lead: "Three sheets for the classroom, one A4 page each, with answers. They may be copied freely for teaching with credit to GridAtlas (gridatlas.eu) and the sources on the sheet.",
    sheetsHeading: "The sheets",
    answersCard: [
      "Answers to all the sheets",
      "the answers, the working and a common mistake for each sheet",
    ],
    notesHeading: "Notes for teachers",
    notes: [
      "Each sheet is meant for one lesson. The tasks go from easier to harder, so the last ones can also be homework.",
      "To print, open a sheet and use your browser's print command (Ctrl+P, on a Mac ⌘P). The menu and the foot of the page are not printed. The sheets are black and white.",
      "Only the last task on “The path of electricity” needs the internet. One device per group is enough.",
      "The answers are public, so pupils can find them too.",
      "The figures on the sheets are fixed and carry a date or a year. The map is updated regularly, so its figures may come to differ.",
    ],
    review: (learn, quiz) =>
      `The <a href="${learn}">learning corner</a> can serve as an introduction, and the <a href="${quiz}">quiz</a> as a review.`,
    linksHeading: "Age and subject",
    linksIntro: "The sheets were written with Croatian schools in mind. The ages are our own suggestion.",
    linksHead: ["Subject", "Sheet", "Age"],
    links: [
      ["Technology", null, "The path of electricity", "13 to 15"],
      ["Physics", null, "Power and energy", "13 to 15"],
      ["Geography", null, "Energy sources", "11 to 13; tasks with an asterisk 15 to 17"],
    ],
    sheet: "Worksheet",
    tasks: "Tasks",
    print:
      "To print, use your browser's print command (Ctrl+P, on a Mac ⌘P). The sheet fits one A4 page; the menu and the foot of the page are not printed.",
    name: "Name",
    group: "Class",
    sources: "Sources",
    reuse: "May be copied for teaching with credit to GridAtlas (gridatlas.eu) and the sources on the sheet.",
    answersTitle: "Answers to the worksheets",
    answersCrumb: "Answers",
    answersDescription:
      "Answers to the three worksheets about electricity and energy, with the working and a common mistake for each sheet. For teachers.",
    answersLead: "For teachers: the answer and the working for every task, and a mistake worth watching for.",
    mistake: "A common mistake",
  },
};

const SHEET_ICON = icon(FileText);
const ANSWERS_ICON = icon(BookOpenCheck);

/** From the plant to the house, in black lines; a number stands above each part, its name is the pupil's work. */
function pathDrawing(label: string): string {
  const numbers = [50, 149, 250, 385, 505, 630]
    .map(
      (x, at) =>
        `<circle cx="${String(x)}" cy="16" r="13"/><text x="${String(x)}" y="22">${String(at + 1)}</text>`,
    )
    .join("");
  const pylon = (x: number): string =>
    `<path d="M${String(x - 14)} 126L${String(x)} 40L${String(x + 14)} 126M${String(x - 20)} 56h40M${String(x - 16)} 72h32M${String(x - 9)} 98h18"/>`;
  const pole = (x: number): string => `<path d="M${String(x)} 126V74M${String(x - 12)} 82h24"/>`;
  return `<svg viewBox="0 0 680 132" role="img" aria-label="${e(label)}">${[
    '<path d="M0 126h680"/>',
    // the plant: a hall with a chimney and a bolt
    '<path d="M18 126V80h64v46M62 80V44h12v36M50 86l-9 16h12l-7 16"/>',
    '<path d="M82 104h40"/><circle cx="138" cy="104" r="16"/><circle cx="160" cy="104" r="16"/>',
    // the high line, sagging between its pylons
    `<path d="M176 100Q196 62 200 56"/>${pylon(210)}<path d="M230 56Q250 70 270 56M226 72Q250 86 274 72"/>${pylon(290)}<path d="M310 56Q330 82 350 92"/>`,
    // the substation behind its fence
    '<path d="M350 126V82h70v44"/><circle cx="377" cy="105" r="12"/><circle cx="393" cy="105" r="12"/>',
    `<path d="M420 92Q440 92 458 82"/>${pole(470)}<path d="M482 82Q505 92 528 82"/>${pole(540)}<path d="M552 82Q580 92 602 88"/>`,
    '<path d="M602 126V84l28-26 28 26v42M622 126v-24h16v24"/>',
    numbers,
  ].join("")}</svg>`;
}

/**
 * The capacities as a small table per country with a bar in each row, so they read the same to an eye, a screen
 * reader and in Markdown. Croatian writes them without the thousands' dot, which a pupil may take for a comma.
 */
function capacities(column: string, lang: Lang): string {
  const i18n = createI18n(lang);
  const most = Math.max(...CAPACITIES.flatMap(({ sources }) => sources.map(([, mw]) => mw)));
  const bar = (mw: number): string =>
    `<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect width="${((mw / most) * 100).toFixed(1)}" height="10"/></svg>`;
  const tables = CAPACITIES.map(({ country, sources }) => {
    const rows = sources.map(
      ([source, mw]) =>
        `<tr><th scope="row">${e(SOURCE_NAMES[lang][source])}</th><td><span>${lang === "hr" ? String(mw) : i18n.number(mw)}</span>${bar(mw)}</td></tr>`,
    );
    return `<table><thead><tr><th scope="col">${e(i18n.country(country))}</th><th scope="col">${e(column)}</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
  });
  return `<div class="mw">${tables.join("")}</div>`;
}

function figureHtml(figure: Figure, lang: Lang): string {
  if (figure.kind === "fill") return `<div class="fill">${table(figure.head, figure.rows)}</div>`;
  if (figure.kind === "capacities") return capacities(figure.column, lang);
  return `<p>${e(figure.words)}</p><div class="path scroll" role="region" tabindex="0" aria-label="${e(
    LIST_COPY[lang].tasks,
  )} 1">${pathDrawing(figure.label)}</div><div class="blanks" aria-hidden="true">${[1, 2, 3, 4, 5, 6]
    .map((n) => `<span>${String(n)}</span>`)
    .join("")}</div>`;
}

const question = (task: Task, at: number): string => `<p><b>${String(at + 1)}.</b> ${e(task.text)}</p>`;

function sheetHtml(sheet: Sheet, lang: Lang): string {
  const copy = LIST_COPY[lang];
  const recall = sheet.recall
    ? `<div class="recall">${sheet.recall.map(([term, text]) => `<p><b>${e(term)}</b> ${e(text)}</p>`).join("")}</div>`
    : "";
  const tasks = sheet.tasks.map(
    (task, at) =>
      `<div class="task">${question(task, at)}${task.figure ? figureHtml(task.figure, lang) : ""}${
        task.lines > 0 ? `<div class="lines" aria-hidden="true">${"<i></i>".repeat(task.lines)}</div>` : ""
      }</div>`,
  );
  return `<div class="sheet"><p class="kind">${e(sheet.kind)}</p><div class="who" aria-hidden="true"><span>${e(
    copy.name,
  )}:</span><span>${e(copy.group)}:</span></div>${recall}${tasks.join("")}<p class="from">${e(
    copy.sources,
  )}: ${e(sheet.sources)} ${e(copy.reuse)}</p></div>`;
}

function answersHtml(sheet: Sheet, lang: Lang): string {
  const tasks = sheet.tasks.map(
    (task, at) => `<div class="task">${question(task, at)}<p class="answer">${e(task.answer)}</p></div>`,
  );
  return `<div class="answers">${tasks.join("")}<p><b>${e(LIST_COPY[lang].mistake)}:</b> ${e(sheet.mistake)}</p></div>`;
}

/** What every page of the worksheets shares; the rest is its own. */
function pageOf(
  site: SiteData,
  lang: Lang,
  own: Pick<
    StaticPage,
    "path" | "alternatePath" | "title" | "description" | "heading" | "crumb" | "lead" | "sections"
  >,
  resource: { type: string; age: string },
): StaticPage {
  const list = { name: LIST_COPY[lang].crumb, path: PATHS[lang].worksheets };
  return {
    ...own,
    lang,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "LearningResource",
        name: own.title,
        description: own.description,
        inLanguage: lang,
        learningResourceType: resource.type,
        typicalAgeRange: resource.age,
        isAccessibleForFree: true,
        publisher: publisher(site, createI18n(lang)),
        ...(site.siteUrl ? { url: site.siteUrl + own.path } : {}),
      },
    ],
    lastModified: site.current.createdAt,
    breadcrumbs: [
      home(lang),
      { name: COPY[lang].nav.learn, path: PATHS[lang].learn },
      ...(own.path === list.path ? [] : [list]),
    ],
    // each sheet says itself how to credit it
    citable: false,
  };
}

function listPage(site: SiteData, lang: Lang): StaticPage {
  const copy = LIST_COPY[lang];
  const paths = PATHS[lang];
  const sheets = SHEET_KEYS.map((key) => ({
    href: paths.worksheet(key),
    title: SHEETS[lang][key].title,
    text: SHEETS[lang][key].summary,
    icon: SHEET_ICON,
  }));
  const [title, text] = copy.answersCard;
  return pageOf(
    site,
    lang,
    {
      path: paths.worksheets,
      alternatePath: PATHS[other(lang)].worksheets,
      title: copy.title,
      description: copy.description,
      heading: copy.title,
      crumb: copy.crumb,
      lead: `<p>${e(copy.lead)}</p>`,
      sections: [
        {
          heading: copy.sheetsHeading,
          html: doors([...sheets, { href: paths.worksheetAnswers, title, text, icon: ANSWERS_ICON }]),
        },
        {
          heading: copy.notesHeading,
          html: list([...copy.notes.map(e), copy.review(paths.learn, paths.quiz)]),
        },
        {
          heading: copy.linksHeading,
          html: `<p>${e(copy.linksIntro)}</p>${linkedTable(
            copy.linksHead,
            copy.links.map(([subject, href, ...rest]) => [
              href === null ? e(subject) : `<a href="${e(href)}" rel="noopener">${e(subject)}</a>`,
              ...rest,
            ]),
          )}`,
        },
      ],
    },
    { type: "Worksheet", age: "11-17" },
  );
}

function sheetPage(site: SiteData, lang: Lang, key: SheetKey): StaticPage {
  const copy = LIST_COPY[lang];
  const sheet = SHEETS[lang][key];
  return pageOf(
    site,
    lang,
    {
      path: PATHS[lang].worksheet(key),
      alternatePath: PATHS[other(lang)].worksheet(key),
      title: `${copy.sheet}: ${sheet.title.toLowerCase()}`,
      description: sheet.description,
      heading: sheet.title,
      crumb: sheet.title,
      lead: `<p>${e(copy.print)}</p>`,
      sections: [{ heading: copy.tasks, html: sheetHtml(sheet, lang) }],
    },
    { type: "Worksheet", age: sheet.age },
  );
}

function answersPage(site: SiteData, lang: Lang): StaticPage {
  const copy = LIST_COPY[lang];
  return pageOf(
    site,
    lang,
    {
      path: PATHS[lang].worksheetAnswers,
      alternatePath: PATHS[other(lang)].worksheetAnswers,
      title: copy.answersTitle,
      description: copy.answersDescription,
      heading: copy.answersTitle,
      crumb: copy.answersCrumb,
      lead: `<p>${e(copy.answersLead)}</p>`,
      sections: SHEET_KEYS.map((key) => ({
        heading: SHEETS[lang][key].title,
        html: answersHtml(SHEETS[lang][key], lang),
      })),
    },
    { type: "Answer key", age: "11-17" },
  );
}

/** Both languages: the list first, then the sheets and the answers. */
export function worksheetPages(site: SiteData): StaticPage[] {
  return LANGS.flatMap((lang) => [
    listPage(site, lang),
    ...SHEET_KEYS.map((key) => sheetPage(site, lang, key)),
    answersPage(site, lang),
  ]);
}
