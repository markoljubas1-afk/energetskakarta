/**
 * The terms of the air page (Z3b, step 4: explanations in three levels) and where each explanation comes from.
 * Every health claim and every limit names a source that was read in its own text before it was written here
 * (tasks/todo.md, "Izvori provjereni 2026-12-19"); a term that is plain statistics (median, percentile) needs
 * none. The words are in the language files (airTerm…); the sources are names and addresses, the same in both.
 */
import type { MessageKey } from "../i18n/hr";

export interface TermSource {
  name: string;
  url: string;
}

export const SOURCES = {
  whoGuidelines: {
    name: "WHO global air quality guidelines (2021)",
    url: "https://iris.who.int/handle/10665/345329",
  },
  whoRelease: {
    name: "WHO, 22 September 2021",
    url: "https://www.who.int/news/item/22-09-2021-new-who-global-air-quality-guidelines-aim-to-save-millions-of-lives-from-air-pollution",
  },
  eeaStatus: {
    name: "EEA, Air quality status in Europe 2026: PM2.5",
    url: "https://www.eea.europa.eu/en/analysis/publications/air-quality-status-report-2026/particulate-matter-pm2.5",
  },
  eeaHealth: {
    name: "EEA, How air pollution affects our health",
    url: "https://www.eea.europa.eu/en/topics/in-depth/air-pollution/how-it-affects-our-health",
  },
  ecmwf: {
    name: "ECMWF, parameter 159: boundary layer height",
    url: "https://codes.ecmwf.int/grib/param-db/159",
  },
  noaa: { name: "NOAA National Weather Service, Inversions", url: "https://www.weather.gov/lmk/inversion" },
  openMeteo: {
    name: "Open-Meteo, Historical Weather API",
    url: "https://open-meteo.com/en/docs/historical-weather-api",
  },
  directive: {
    name: "Directive (EU) 2024/2881, Annex I and Annex V",
    url: "https://eur-lex.europa.eu/eli/dir/2024/2881/oj",
  },
  decision: {
    name: "Implementing Decision 2011/850/EU, Article 10",
    url: "https://eur-lex.europa.eu/eli/dec_impl/2011/850/oj",
  },
} as const satisfies Record<string, TermSource>;

export type TermId =
  | "pm25"
  | "pm10"
  | "layer"
  | "inversion"
  | "median"
  | "p90"
  | "validated"
  | "reanalysis"
  | "euLimits"
  | "whoGuidelines";

export interface Term {
  id: TermId;
  name: MessageKey;
  text: MessageKey;
  sources: readonly TermSource[];
}

/** in the order the page meets them */
export const GLOSSARY: readonly Term[] = [
  {
    id: "pm25",
    name: "airTermPm25",
    text: "airTermPm25Text",
    sources: [SOURCES.whoGuidelines, SOURCES.whoRelease],
  },
  {
    id: "pm10",
    name: "airTermPm10",
    text: "airTermPm10Text",
    sources: [SOURCES.whoGuidelines, SOURCES.whoRelease],
  },
  { id: "layer", name: "airTermLayer", text: "airTermLayerText", sources: [SOURCES.ecmwf] },
  { id: "inversion", name: "airTermInversion", text: "airTermInversionText", sources: [SOURCES.noaa] },
  { id: "median", name: "airTermMedian", text: "airTermMedianText", sources: [] },
  { id: "p90", name: "airTermP90", text: "airTermP90Text", sources: [] },
  { id: "validated", name: "airTermValidated", text: "airTermValidatedText", sources: [SOURCES.decision] },
  {
    id: "reanalysis",
    name: "airTermReanalysis",
    text: "airTermReanalysisText",
    sources: [SOURCES.openMeteo],
  },
  { id: "euLimits", name: "airTermEuLimits", text: "airTermEuLimitsText", sources: [SOURCES.directive] },
  {
    id: "whoGuidelines",
    name: "airTermWhoGuidelines",
    text: "airTermWhoGuidelinesText",
    sources: [SOURCES.whoGuidelines],
  },
];

export function term(id: TermId): Term {
  const found = GLOSSARY.find((entry) => entry.id === id);
  if (!found) throw new Error(`No glossary entry ${id}`);
  return found;
}
