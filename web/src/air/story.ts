/**
 * The air page reads as a story (Z3b, step 4; owner 2026-12-19: "Nalaz na karticama"): each card opens with
 * one or two sentences that say what its figures show. The figures for those sentences are picked here from a
 * city's patterns file, and the sentences are written from them with the language's templates, never by hand.
 *
 * A finding whose figures are missing (too few days in a group, no worst week, fewer than two whole winters)
 * is left out rather than guessed. The sentences compare, they do not explain: the patterns show what the
 * weather was like when the air was bad, not what made it bad.
 */
import { hasStats, type AirPatterns, type GroupStats } from "../data/airPatterns";
import type { I18n } from "../i18n";
import { isPartialWinter, worstDay } from "./facts";

interface Month {
  /** 0 is January */
  index: number;
  median: number;
}

export interface StoryFacts {
  /** the worst and the best month of the year by their median day */
  months: { worst: Month; best: Month } | null;
  /** the coldest days with the lowest boundary layer against the warmest with the highest */
  regimes: {
    coldLow: GroupStats;
    warmHigh: GroupStats;
    /** set when warm days with a low layer were worse than mild ones with a low layer (Slavonski Brod) */
    warmLowOverMild: { warmLow: GroupStats; mildLow: GroupStats } | null;
  } | null;
  /** calm days against windy ones, and how many days of each kind there were */
  wind: { calm: GroupStats; windy: GroupStats; allDays: number } | null;
  /** the worst week, its worst day, and how many of its three weeks' days were not measured */
  episode: { firstDay: string; mean: number; worst: { day: Date; value: number }; missing: number } | null;
  /** the first, the last and the worst of the whole winters (partial ones are not compared) */
  winters: { first: Winter; last: Winter; worst: Winter } | null;
}

export interface Winter {
  season: string;
  /** the days measured in it */
  days: number;
  median: number;
  daysOver: number;
}

/** the winters measured on enough of their days to be compared, oldest first */
export function wholeWinters(patterns: AirPatterns): Winter[] {
  return patterns.winters.flatMap((winter) =>
    hasStats(winter) && !isPartialWinter(winter, patterns.basis)
      ? [{ season: winter.season, days: winter.days, median: winter.median, daysOver: winter.daysOver }]
      : [],
  );
}

export function storyFacts(patterns: AirPatterns): StoryFacts {
  const months = patterns.months.flatMap((group, index) =>
    hasStats(group) ? [{ index, median: group.median }] : [],
  );
  const byMedian = [...months].sort((a, b) => b.median - a.median);
  const worstMonth = byMedian[0];
  const bestMonth = byMedian.at(-1);

  const [cold, mild, warm] = patterns.regimes;
  const coldLow = cold[0];
  const warmHigh = warm[2];
  const mildLow = mild[0];
  const warmLow = warm[0];

  const [calm, , windy] = patterns.wind;

  const episode = patterns.episode;
  const worst = episode ? worstDay(episode) : null;

  const whole = wholeWinters(patterns);
  const firstWinter = whole[0];
  const lastWinter = whole.at(-1);
  const worstWinter = [...whole].sort((a, b) => b.median - a.median)[0];

  return {
    months:
      worstMonth && bestMonth && worstMonth.index !== bestMonth.index
        ? { worst: worstMonth, best: bestMonth }
        : null,
    regimes:
      hasStats(coldLow) && hasStats(warmHigh)
        ? {
            coldLow,
            warmHigh,
            warmLowOverMild:
              hasStats(warmLow) && hasStats(mildLow) && warmLow.median > mildLow.median
                ? { warmLow, mildLow }
                : null,
          }
        : null,
    wind:
      hasStats(calm) && hasStats(windy)
        ? { calm, windy, allDays: patterns.wind.reduce((sum, group) => sum + group.days, 0) }
        : null,
    episode:
      episode && worst
        ? {
            firstDay: episode.peakFirstDay,
            mean: episode.peakMean,
            worst: { day: worst.day, value: worst.value },
            missing: episode.pm25.filter((value) => value === null).length,
          }
        : null,
    winters:
      firstWinter && lastWinter && worstWinter && firstWinter.season !== lastWinter.season
        ? { first: firstWinter, last: lastWinter, worst: worstWinter }
        : null,
  };
}

/** The last winter that is whole in every city shown, with each city's days over the limit then. */
export function sharedLastWinter(
  cities: readonly AirPatterns[],
): { season: string; daysOver: { city: string; days: number }[] } | null {
  const lists = cities.map(wholeWinters);
  const seasons = lists[0]?.map((winter) => winter.season) ?? [];
  const shared = seasons
    .filter((season) => lists.every((list) => list.some((w) => w.season === season)))
    .at(-1);
  if (!shared || cities.length < 2) return null;
  return {
    season: shared,
    daysOver: cities.map((patterns, index) => ({
      city: patterns.city.name,
      days: lists[index]?.find((winter) => winter.season === shared)?.daysOver ?? 0,
    })),
  };
}

/** below this share of the winter days, windy days are called few */
export const FEW_SHARE = 0.1;

/** a ratio that reads well in a sentence: "3,2" times; never below one */
const times = (high: number, low: number, i18n: I18n): string => i18n.number(high / low, 1);

const concentration = (value: number, i18n: I18n): string => i18n.number(value, 1);

/** the findings, one entry per card; a card whose finding has no figures gets none */
export interface Leads {
  months: string | null;
  regimes: string | null;
  wind: string | null;
  episode: string | null;
  winters: string | null;
}

export function storyLeads(cities: readonly AirPatterns[], i18n: I18n): Leads {
  const { t } = i18n;
  const main = cities[0];
  if (!main) return { months: null, regimes: null, wind: null, episode: null, winters: null };
  const facts = storyFacts(main);
  const limit = main.basis.dailyLimit;
  const month = new Intl.DateTimeFormat(i18n.locale, { month: "long", timeZone: "UTC" });
  const monthName = (index: number) => month.format(Date.UTC(2001, index, 1));
  const [, temperatureHigh] = main.basis.thresholds.temperatureMean;
  const [temperatureLow] = main.basis.thresholds.temperatureMean;
  const [layerLow, layerHigh] = main.basis.thresholds.boundaryLayerMax;
  const [windLow, windHigh] = main.basis.thresholds.windMean;
  const join = (...parts: (string | null)[]) => parts.filter((part) => part !== null).join(" ");

  let months: string | null = null;
  if (facts.months) {
    const { worst, best } = facts.months;
    months = join(
      t("airLeadMonths", {
        worst: monthName(worst.index),
        worstValue: concentration(worst.median, i18n),
        best: monthName(best.index),
        bestValue: concentration(best.median, i18n),
        times: times(worst.median, best.median, i18n),
      }),
      worst.median > limit ? t("airLeadMedianOver", { limit: i18n.number(limit) }) : null,
      cities.length > 1
        ? t("airLeadMonthsOther", {
            list: cities
              .slice(1)
              .map((other) => {
                const otherWorst = storyFacts(other).months?.worst;
                return otherWorst
                  ? t("airLeadCityValue", {
                      city: other.city.name,
                      month: monthName(otherWorst.index),
                      value: concentration(otherWorst.median, i18n),
                    })
                  : null;
              })
              .filter((line) => line !== null)
              .join("; "),
          })
        : null,
    );
  }

  let regimes: string | null = null;
  if (facts.regimes) {
    const { coldLow, warmHigh, warmLowOverMild } = facts.regimes;
    regimes = join(
      t("airLeadRegimes", {
        cold: i18n.number(temperatureLow),
        low: i18n.number(layerLow),
        coldLow: concentration(coldLow.median, i18n),
        warm: i18n.number(temperatureHigh),
        high: i18n.number(layerHigh),
        warmHigh: concentration(warmHigh.median, i18n),
        times: times(coldLow.median, warmHigh.median, i18n),
      }),
      warmLowOverMild
        ? t("airLeadRegimesWarmLow", {
            warm: i18n.number(temperatureHigh),
            low: i18n.number(layerLow),
            warmLow: concentration(warmLowOverMild.warmLow.median, i18n),
            from: i18n.number(temperatureLow),
            to: i18n.number(temperatureHigh),
            mildLow: concentration(warmLowOverMild.mildLow.median, i18n),
          })
        : null,
    );
  }

  const wind = facts.wind
    ? join(
        t("airLeadWind", {
          calm: i18n.number(windLow),
          calmValue: concentration(facts.wind.calm.median, i18n),
          windy: i18n.number(windHigh),
          windyValue: concentration(facts.wind.windy.median, i18n),
        }),
        // "few" only when they are: under a tenth of the winter days
        facts.wind.windy.days < FEW_SHARE * facts.wind.allDays
          ? t("airLeadWindFew", {
              windyDays: i18n.plural("airDays", facts.wind.windy.days),
              allDays: i18n.number(facts.wind.allDays),
            })
          : null,
      )
    : null;

  let episode: string | null = null;
  if (facts.episode) {
    const { firstDay, mean, worst, missing } = facts.episode;
    episode = join(
      t(worst.value > limit ? "airLeadEpisode" : "airLeadEpisodeUnder", {
        from: i18n.date(`${firstDay}T12:00:00Z`),
        mean: concentration(mean, i18n),
        day: i18n.date(worst.day.toISOString()),
        value: concentration(worst.value, i18n),
        times: times(worst.value, limit, i18n),
      }),
      missing > 0 ? t("airLeadEpisodeMissing", { days: i18n.plural("airDays", missing) }) : null,
    );
  }

  let winters: string | null = null;
  if (facts.winters) {
    const { first, last, worst } = facts.winters;
    const shared = sharedLastWinter(cities);
    winters = join(
      t("airLeadWinters", {
        first: first.season,
        firstMedian: concentration(first.median, i18n),
        firstOver: i18n.plural("airDays", first.daysOver),
        last: last.season,
        lastMedian: concentration(last.median, i18n),
        lastOver: i18n.plural("airDays", last.daysOver),
        limit: i18n.number(limit),
      }),
      worst.season !== first.season && worst.season !== last.season
        ? t("airLeadWintersWorst", { season: worst.season, median: concentration(worst.median, i18n) })
        : null,
      shared
        ? t("airLeadWintersShared", {
            season: shared.season,
            limit: i18n.number(limit),
            list: shared.daysOver
              .map((entry) => `${entry.city} ${i18n.plural("airDays", entry.days)}`)
              .join(", "),
          })
        : null,
    );
  }

  // beside a second city, a finding names the city it is about
  const named = (lead: string | null): string | null =>
    lead !== null && cities.length > 1 ? t("airLeadCity", { city: main.city.name, lead }) : lead;
  return {
    months: named(months),
    regimes: named(regimes),
    wind: named(wind),
    episode: named(episode),
    winters: named(winters),
  };
}
