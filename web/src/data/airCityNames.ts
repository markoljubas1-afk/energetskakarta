/**
 * A city's name in the reader's language (tasks/todo.md, Faza Z, Z4a). The air files carry the city's own
 * name ("Wien", "Budapest", "Trieste"); a Croatian reader knows Beč, Budimpešta and Trst, an English one
 * Vienna. The names are put in once, where a file is read, so everything drawn from it says the same.
 */
import type { Lang } from "../state/url";
import type { AirNowLoad } from "./air";
import type { AirPatternsLoad } from "./airPatterns";

/** only the names that differ from the city's own; any other city keeps the name its file carries */
const NAMES: Record<Lang, Readonly<Partial<Record<string, string>>>> = {
  hr: { wien: "Beč", budapest: "Budimpešta", trieste: "Trst", pristina: "Priština", korce: "Korča" },
  en: { wien: "Vienna", beograd: "Belgrade" },
};

export function airCityName(lang: Lang, city: { id: string; name: string }): string {
  return NAMES[lang][city.id] ?? city.name;
}

/** Every name a reader may type for a city: its own (the id is made of it) and those of both languages. */
export function airCityAliases(id: string): string[] {
  return [id, NAMES.hr[id], NAMES.en[id]].filter((name): name is string => name !== undefined);
}

export function localAirNow(loaded: AirNowLoad, lang: Lang): AirNowLoad {
  if (loaded.kind !== "ready") return loaded;
  const cities = loaded.air.cities.map((city) => ({ ...city, name: airCityName(lang, city) }));
  return { ...loaded, air: { ...loaded.air, cities } };
}

export function localAirPatterns(loaded: AirPatternsLoad, lang: Lang): AirPatternsLoad {
  if (loaded.kind !== "ready") return loaded;
  const { city } = loaded.patterns;
  return { ...loaded, patterns: { ...loaded.patterns, city: { ...city, name: airCityName(lang, city) } } };
}
