import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { DataSource, Technology, VoltageClass } from "../domain";
import type { Lang } from "../state/url";
import { en } from "./en";
import { hr, type Dictionary, type MessageKey, type PluralKey } from "./hr";

const DICTIONARIES: Record<Lang, Dictionary> = { hr, en };
const LOCALES: Record<Lang, string> = { hr: "hr-HR", en: "en-GB" };
const VOLTAGE_KEYS: Record<VoltageClass, MessageKey> = {
  "380+": "voltage_380",
  "220-379": "voltage_220",
  "110-219": "voltage_110",
  "60-109": "voltage_60",
  "<60": "voltage_lt60",
  unknown: "voltage_unknown",
};

export interface I18n {
  lang: Lang;
  locale: string;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  /** Plural-aware message; `{count}` is filled with the formatted number. */
  plural: (key: PluralKey, count: number) => string;
  /** up to `digits` decimals: trailing zeros go ("1,6"), which reads well in a sentence */
  number: (value: number, digits?: number) => string;
  /**
   * Exactly `digits` decimals ("1,60", "45,0", "5,0"): for figures that stand side by side (a picture's
   * figures, a table's column, a legend), where "1,36" next to "1,6" reads as a different precision.
   */
  fixed: (value: number, digits: number) => string;
  /** 12.3 MW, or 1.2 GW from 1000 MW upwards */
  power: (mw: number) => string;
  km: (value: number) => string;
  /** a distance in metres as people say it: "850 m", "1,1 km", "12 km" */
  distance: (metres: number) => string;
  /** MWh, GWh or TWh, whichever reads best; `fixed` keeps the decimals (see `fixed`) */
  energy: (mwh: number, fixed?: boolean) => string;
  /**
   * One unit for a whole axis, chosen by its largest value (`energy` chooses per value, so an axis would mix
   * GWh and TWh): the unit's name and a value in it, without the unit.
   */
  energyScale: (maxMwh: number) => { unit: string; tick: (mwh: number) => string };
  /** "srp 2025" / "Jul 2025" for "2025-07"; a year stays as it is */
  period: (key: string) => string;
  /** short month names, January first */
  months: string[];
  /** "33,8 %"; `fixed` keeps the decimal ("5,0 %") for percentages shown side by side */
  percent: (share: number, fixed?: boolean) => string;
  /** date and time, e.g. "16. 9. 2026. 12:12" */
  dateTime: (iso: string) => string;
  /** the time of day in Croatia, "09:00": the zone of the live layer's hours and of its links */
  time: (iso: string) => string;
  date: (iso: string) => string;
  /** Localised country name for an ISO code (scope countries and neighbours alike). */
  country: (code: string) => string;
  technology: (tech: Technology) => string;
  /**
   * A plant's name as this language says it: the pipeline's Croatian name (names.py: GEM's English "X solar
   * farm" is "Sunčana elektrana X") on the Croatian page when there is one, else the plant's own name.
   */
  plantName: (name: string, nameHr: string | null) => string;
  voltage: (klass: VoltageClass) => string;
  /** "OpenStreetMap, Global Energy Monitor" */
  sources: (list: readonly DataSource[]) => string;
  /** Map attribution line for the sources a build uses. */
  attribution: (list: readonly DataSource[]) => string;
  /** The same sources by their short names, for the line that stays while the full one is folded. */
  shortAttribution: (list: readonly DataSource[]) => string;
}

/** Sources whose usual name is too long for a phone's one or two lines, or needs its ©; the same in both languages. */
const SHORT_SOURCES: Partial<Record<DataSource, string>> = {
  openstreetmap: "©\u00a0OpenStreetMap",
  gem: "GEM",
  com: "JRC",
  gie: "GIE",
  eea: "©\u00a0EEA",
};

const made = new Map<Lang, I18n>();

/**
 * The language's texts and formats, made once and shared: the browser's formatters are slow to make, and the
 * static pages ask for them on every page (making them anew took most of the time of building the reports).
 */
export function createI18n(lang: Lang): I18n {
  const i18n = made.get(lang) ?? makeI18n(lang);
  made.set(lang, i18n);
  return i18n;
}

function makeI18n(lang: Lang): I18n {
  const dict = DICTIONARIES[lang];
  const locale = LOCALES[lang];
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  const formatters = new Map<string, Intl.NumberFormat>();
  const format = (value: number, digits: number, least: number): string => {
    const key = `${String(digits)}:${String(least)}`;
    let formatter = formatters.get(key);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, {
        maximumFractionDigits: digits,
        minimumFractionDigits: least,
      });
      formatters.set(key, formatter);
    }
    return formatter.format(value);
  };
  const number = (value: number, digits = 0): string => format(value, digits, 0);
  const fixed = (value: number, digits: number): string => format(value, digits, digits);
  const t = (key: MessageKey, vars?: Record<string, string | number>): string =>
    dict[key].replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = vars?.[name];
      return value === undefined ? match : String(value);
    });
  const rules = new Intl.PluralRules(locale);
  const percentOf = (least: number): Intl.NumberFormat =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: 1,
      minimumFractionDigits: least,
    });
  const percent = percentOf(0);
  const percentFixed = percentOf(1);
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const monthYear = new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" });
  // the day and hour in Croatia, whatever the time zone of the machine that formats them (Faza 31)
  const timeZone = "Europe/Zagreb";
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone });
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short", timeZone });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone });
  const plural = (key: PluralKey, count: number): string => {
    const category = rules.select(count);
    const form: MessageKey = category === "one" || category === "few" ? `${key}_${category}` : `${key}_other`;
    return t(form, { count: number(count) });
  };
  return {
    lang,
    locale,
    t,
    plural,
    number,
    fixed,
    power: (mw) =>
      mw >= 1000 ? `${number(mw / 1000, 2)} ${dict.unitGw}` : `${number(mw, mw < 10 ? 1 : 0)} ${dict.unitMw}`,
    km: (value) => `${number(value)} ${dict.unitKm}`,
    distance: (metres) =>
      metres < 1000
        ? `${number(metres)} ${dict.unitM}`
        : `${number(metres / 1000, metres < 10_000 ? 1 : 0)} ${dict.unitKm}`,
    energy: (mwh, keep = false) => {
      const size = Math.abs(mwh);
      const n = keep ? fixed : number;
      if (size >= 1e6) return `${n(mwh / 1e6, 2)} ${dict.unitTwh}`;
      if (size >= 1e3) return `${n(mwh / 1e3, size >= 1e5 ? 0 : 1)} ${dict.unitGwh}`;
      return `${number(mwh)} ${dict.unitMwh}`;
    },
    energyScale: (maxMwh) => {
      const size = Math.abs(maxMwh);
      if (size >= 1e6) return { unit: dict.unitTwh, tick: (mwh) => number(mwh / 1e6, 2) };
      if (size >= 1e3) return { unit: dict.unitGwh, tick: (mwh) => number(mwh / 1e3, 1) };
      return { unit: dict.unitMwh, tick: (mwh) => number(mwh) };
    },
    period: (key) => {
      const [year, month] = key.split("-");
      if (!month) return key;
      return monthYear.format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
    },
    months: Array.from({ length: 12 }, (_, i) => month.format(new Date(Date.UTC(2020, i, 1)))),
    time: (iso) => time.format(new Date(iso)),
    dateTime: (iso) => dateTime.format(new Date(iso)),
    percent: (share, keep = false) => (keep ? percentFixed : percent).format(share),
    date: (iso) => date.format(new Date(iso)),
    // the browser writes "Bosnia & Herzegovina"; prose and titles use the full form (Faza 31)
    country: (code) =>
      lang === "en" && code === "BA" ? "Bosnia and Herzegovina" : (regions.of(code) ?? code),
    technology: (tech) => t(`tech_${tech}`),
    plantName: (name, nameHr) => (lang === "hr" ? (nameHr ?? name) : name),
    voltage: (klass) => t(VOLTAGE_KEYS[klass]),
    sources: (list) => list.map((source) => t(`source_${source}`)).join(", "),
    attribution: (list) => list.map((source) => t(`attr_${source}`)).join(" | "),
    shortAttribution: (list) =>
      list.map((source) => SHORT_SOURCES[source] ?? t(`source_${source}`)).join(", "),
  };
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo(() => createI18n(lang), [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
