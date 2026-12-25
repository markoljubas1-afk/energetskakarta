/**
 * "Uvoz i izvoz", the picture at the top: a country's borders in the middle, what came in on the left and what
 * went out on the right, one panel for each of the last twelve months. The month is chosen with radio buttons
 * and CSS (style.ts, `.months`), so the page works without a script. Without styles every month stands in turn.
 */
import type { CountryMonth, NeighbourFlow } from "../data/exchange";
import type { I18n } from "../i18n";
import type { Lang } from "../state/url";
import { e } from "./markup";
import { monthName, REPORT_COPY } from "./reportCopy";

export const MONTHS_OFFERED = 12;
/** differences below this (GWh) read as "0,0" */
const EVEN = 0.05;

interface MonthsCopy {
  choose: string;
  more: (month: string, amount: string) => string;
  less: (month: string, amount: string) => string;
  even: (month: string) => string;
  came: string;
  out: string;
  neighbour: string;
  caption: string;
  missing: string;
  dash: string;
  /** the lead: twelve months, all of them whole */
  yearMore: (from: string, to: string, amount: string) => string;
  yearLess: (from: string, to: string, amount: string) => string;
}

export const MONTHS_COPY: Record<Lang, MonthsCopy> = {
  hr: {
    choose: "Odaberite mjesec",
    more: (month, amount) => `${month}: ušlo je ${amount} struje više nego što je izašlo`,
    less: (month, amount) => `${month}: izašlo je ${amount} struje više nego što je ušlo`,
    even: (month) => `${month}: ušlo je jednako struje koliko je izašlo`,
    came: "Ušlo",
    out: "Izašlo",
    neighbour: "Susjed",
    caption: "Struja preko granice sa svakim susjedom, u GWh. Mjerilo je isto u svim mjesecima.",
    missing: "Mjesec bez stupca nije u cijelosti izmjeren pa se ne može odabrati.",
    dash: "Crtica znači da za taj smjer nema podatka.",
    yearMore: (from, to, amount) =>
      `U dvanaest mjeseci (${from} – ${to}) preko granica je u zemlju ušlo ${amount} struje više nego što je izašlo.`,
    yearLess: (from, to, amount) =>
      `U dvanaest mjeseci (${from} – ${to}) preko granica je iz zemlje izašlo ${amount} struje više nego što je ušlo.`,
  },
  en: {
    choose: "Choose a month",
    more: (month, amount) => `${month}: ${amount} more electricity came in than went out`,
    less: (month, amount) => `${month}: ${amount} more electricity went out than came in`,
    even: (month) => `${month}: as much electricity came in as went out`,
    came: "In",
    out: "Out",
    neighbour: "Neighbour",
    caption:
      "Electricity across the border with each neighbour, in GWh. The scale is the same in every month.",
    missing: "A month without a column was not measured in full, so it cannot be chosen.",
    dash: "A dash means there is no figure for that direction.",
    yearMore: (from, to, amount) =>
      `In twelve months (${from} – ${to}), ${amount} more electricity came into the country across its borders than went out.`,
    yearLess: (from, to, amount) =>
      `In twelve months (${from} – ${to}), ${amount} more electricity left the country across its borders than came in.`,
  },
};

const gwh = (value: number, i18n: I18n): string => i18n.number(value, value >= 100 ? 0 : 1);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The twelve calendar months that end with the newest whole one; one that is not whole keeps its place. */
export function offeredMonths(months: readonly CountryMonth[]): CountryMonth[] {
  const last = months.findLastIndex((each) => each.complete);
  return last < 0 ? [] : months.slice(Math.max(0, last + 1 - MONTHS_OFFERED), last + 1);
}

function finding(month: CountryMonth, lang: Lang, i18n: I18n): string {
  const copy = MONTHS_COPY[lang];
  const name = capital(monthName(lang, month.month));
  const net = month.imported - month.exported;
  if (Math.abs(net) < EVEN) return copy.even(name);
  return (net > 0 ? copy.more : copy.less)(name, `${gwh(Math.abs(net), i18n)} GWh`);
}

/** What twelve whole months add up to, for the lead; null when one of them is missing or not whole. */
export function yearFinding(months: readonly CountryMonth[], lang: Lang, i18n: I18n): string | null {
  const offered = offeredMonths(months);
  const [first] = offered;
  const last = offered.at(-1);
  if (!first || !last || offered.length < MONTHS_OFFERED || offered.some((each) => !each.complete))
    return null;
  const net = offered.reduce((sum, each) => sum + each.imported - each.exported, 0);
  if (Math.abs(net) < EVEN) return null;
  const copy = MONTHS_COPY[lang];
  return (net > 0 ? copy.yearMore : copy.yearLess)(
    monthName(lang, first.month),
    monthName(lang, last.month),
    `${gwh(Math.abs(net), i18n)} GWh`,
  );
}

export function borderMonths(months: readonly CountryMonth[], lang: Lang, i18n: I18n): string {
  const offered = offeredMonths(months);
  const whole = offered.filter((each) => each.complete);
  if (whole.length === 0) return "";
  const copy = MONTHS_COPY[lang];
  const part = (value: number, top: number, size: number): number =>
    top > 0 ? Math.round((value / top) * size) : 0;
  // one order and one scale for all months, so that choosing another moves the bars and nothing else
  const sums = new Map<string, number>();
  for (const { neighbours } of whole)
    for (const { neighbour, imported, exported } of neighbours)
      sums.set(neighbour, (sums.get(neighbour) ?? 0) + (imported ?? 0) + (exported ?? 0));
  const order = [...sums].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([code]) => code);
  const widest = Math.max(
    ...whole.flatMap((each) => each.neighbours.flatMap((one) => [one.imported ?? 0, one.exported ?? 0])),
  );
  // the small columns share one height: the most that came in stands above the line, the most that went out below
  const above = Math.max(...whole.map((each) => each.imported));
  const height = above + Math.max(...whole.map((each) => each.exported));
  const line = part(above, height, 100);

  const bar = (value: number | null, way: "in" | "out"): string => {
    const length = part(value ?? 0, widest, 1000);
    return `<svg viewBox="0 0 1000 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="f-${way}" x="${String(way === "in" ? 1000 - length : 0)}" width="${String(length)}" height="10"/></svg>`;
  };
  const text = (value: number | null): string => `<span>${value === null ? "–" : e(gwh(value, i18n))}</span>`;
  const row = (code: string, flow: NeighbourFlow): string =>
    `<tr><td>${bar(flow.imported, "in")}${text(flow.imported)}</td><th scope="row">${e(i18n.country(code))}</th><td>${text(flow.exported)}${bar(flow.exported, "out")}</td></tr>`;
  const panel = (month: CountryMonth): string => {
    if (!month.complete) return "<div></div>";
    const rows = order.flatMap((code) => {
      const flow = month.neighbours.find((each) => each.neighbour === code);
      return flow ? [row(code, flow)] : [];
    });
    return (
      `<div><h3>${e(finding(month, lang, i18n))}</h3>` +
      `<table class="duel"><thead><tr><th scope="col">${e(`${copy.came} ${gwh(month.imported, i18n)} GWh`)}</th><th scope="col">${e(copy.neighbour)}</th><th scope="col">${e(`${copy.out} ${gwh(month.exported, i18n)} GWh`)}</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`
    );
  };
  const id = (month: CountryMonth): string => `m-${month.month}`;
  const inputs = offered.map(
    (each, index) =>
      `<input type="radio" name="month" id="${id(each)}" aria-label="${e(monthName(lang, each.month))}"${each.complete ? "" : " disabled"}${index === offered.length - 1 ? " checked" : ""}>`,
  );
  const labels = offered.map((each) => {
    const up = each.complete ? part(each.imported, height, 100) : 0;
    const down = each.complete ? part(each.exported, height, 100) : 0;
    const name = REPORT_COPY[lang].figures.shortMonths[Number(each.month.slice(5, 7)) - 1] ?? each.month;
    return `<label for="${id(each)}"><svg viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="f-in" y="${String(line - up)}" width="10" height="${String(up)}"/><rect class="f-out" y="${String(line)}" width="10" height="${String(down)}"/></svg>${e(name)}</label>`;
  });
  const dashed = whole.some((each) =>
    each.neighbours.some((one) => one.imported === null || one.exported === null),
  );
  const notes = [
    copy.caption,
    ...(dashed ? [copy.dash] : []),
    ...(whole.length < offered.length ? [copy.missing] : []),
  ];
  return (
    `<div class="months" role="group" aria-label="${e(copy.choose)}">${inputs.join("")}` +
    `<div class="pick">${labels.join("")}</div><div class="panels">${offered.map(panel).join("")}</div></div>` +
    `<p>${e(notes.join(" "))}</p>`
  );
}
