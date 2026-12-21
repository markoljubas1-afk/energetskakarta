/**
 * Figures the page reads off a city's patterns file (data/airPatterns.ts) to draw and to say: which day of the
 * worst week was the worst, which winters are not whole. Pure, so they are checked against real figures. The
 * pipeline does every count and percentile; these only read its figures together with the calendar.
 */
import { episodeDay, type AirEpisode, type AirPatterns } from "../data/airPatterns";
import type { I18n } from "../i18n";

/** the worst measured day of the worst week and the weeks either side, or null when none was measured */
export function worstDay(episode: AirEpisode): { index: number; value: number; day: Date } | null {
  let index = -1;
  episode.pm25.forEach((value, at) => {
    const best = episode.pm25[index];
    if (value !== null && (best === undefined || best === null || value > best)) index = at;
  });
  const value = episode.pm25[index];
  if (value === undefined || value === null) return null;
  return { index, value, day: episodeDay(episode, index) };
}

/**
 * The share of a winter's days that must be measured for it to be compared with the others. EU Directive
 * 2024/2881, Annex V, Section B asks 85 % data coverage of a calendar year for fixed PM2.5 measurements; the page
 * holds a winter to the same share of its own days (its rule, modelled on the directive's, not the directive's).
 */
export const WHOLE_WINTER_SHARE = 0.85;

/**
 * How many calendar days a winter has: "2015/16" with December, January and February is 31 + 31 + 29. Months
 * from July on belong to the season's first year, the rest to its second.
 */
export function winterLength(season: string, months: readonly number[]): number {
  const first = Number.parseInt(season.slice(0, 4), 10);
  return months.reduce((sum, month) => {
    const year = month >= 7 ? first : first + 1;
    // day 0 of the next month is the month's last day
    return sum + new Date(Date.UTC(year, month, 0)).getUTCDate();
  }, 0);
}

/** a winter measured on too few of its days to be compared with whole ones (the season still under way, gaps) */
export function isPartialWinter(
  winter: { season: string; days: number },
  basis: AirPatterns["basis"],
): boolean {
  return winter.days < WHOLE_WINTER_SHARE * winterLength(winter.season, basis.winterMonths);
}

/** the winters of the cities shown that are partial in any of them, oldest first, with their days */
export function partialWinters(
  cities: readonly AirPatterns[],
): { city: string; season: string; days: number; length: number }[] {
  return cities
    .flatMap((patterns) =>
      patterns.winters
        .filter((winter) => isPartialWinter(winter, patterns.basis))
        .map((winter) => ({
          city: patterns.city.name,
          season: winter.season,
          days: winter.days,
          length: winterLength(winter.season, patterns.basis.winterMonths),
        })),
    )
    .sort((a, b) => a.season.localeCompare(b.season));
}

/** what the "*" means, naming each partial winter and its days; null when every winter shown is whole */
export function incompleteNote(cities: readonly AirPatterns[], i18n: I18n): string | null {
  const list = partialWinters(cities);
  if (list.length === 0) return null;
  return i18n.t("airWinterIncomplete", {
    share: i18n.number(WHOLE_WINTER_SHARE * 100),
    list: list
      .map((entry) => {
        const item = i18n.t("airWinterIncompleteItem", {
          season: entry.season,
          days: i18n.number(entry.days),
          total: i18n.number(entry.length),
        });
        return cities.length > 1 ? `${entry.city} ${item}` : item;
      })
      .join("; "),
  });
}
