/**
 * The air cities by country (owner, 2026-12-21: with 22 cities a row of buttons no longer reads): Croatia
 * first, then the countries in the reader's alphabet, each one's cities in the same alphabet. Used by the air
 * bar, the air page and the grid of all winters, so all three list the cities in one order.
 *
 * A country is only a heading: one sampling point is not a city's average, and a few of them are not a
 * country's, so nothing here adds cities up.
 */
import { EAQI_BANDS, type EaqiBand } from "../data/air";
import { isOneOf, SCOPE_COUNTRIES } from "../domain";
import type { I18n } from "../i18n";

/** the country the map is about: its cities come first and are shown open */
export const HOME_COUNTRY = "HR";

export interface CityGroup<City> {
  /** the two-letter code the air files carry */
  country: string;
  /** the country in the reader's language; the code itself for a country outside the map's scope */
  name: string;
  cities: City[];
}

export function cityGroups<City extends { name: string; country: string }>(
  cities: readonly City[],
  i18n: I18n,
): CityGroup<City>[] {
  const collator = new Intl.Collator(i18n.locale);
  const byCountry = new Map<string, City[]>();
  for (const city of cities) byCountry.set(city.country, [...(byCountry.get(city.country) ?? []), city]);
  const groups = [...byCountry].map(([country, list]) => ({
    country,
    known: isOneOf(SCOPE_COUNTRIES, country),
    name: isOneOf(SCOPE_COUNTRIES, country) ? i18n.country(country) : country,
    cities: [...list].sort((a, b) => collator.compare(a.name, b.name)),
  }));
  const rank = (group: { country: string; known: boolean }): number =>
    group.country === HOME_COUNTRY ? 0 : group.known ? 1 : 2;
  return groups
    .sort((a, b) => rank(a) - rank(b) || collator.compare(a.name, b.name))
    .map(({ country, name, cities: list }) => ({ country, name, cities: list }));
}

/** The worst of some cities' bands, for a folded country's summary; null when none has a fresh reading. */
export function worstBand(bands: readonly (EaqiBand | null)[]): EaqiBand | null {
  const worst = Math.max(-1, ...bands.map((band) => (band ? EAQI_BANDS.indexOf(band) : -1)));
  return EAQI_BANDS[worst] ?? null;
}
