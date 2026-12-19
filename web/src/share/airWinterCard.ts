/**
 * The picture "winter air in three figures" (Z3b, step 5): a city's last whole winter, its median PM2.5, its
 * days over the EU daily limit out of the days measured, and the change against the series' first whole winter.
 * The figures are the ones the "Winter by winter" card's finding names (air/story.ts), so the picture and the
 * page never disagree, and a partial winter is never one of them (L-126).
 *
 * Only a build with the air feature has it: App.tsx imports this module dynamically behind `__FEATURE_AIR__`,
 * so its data schemas never reach the public bundle.
 */
import { storyFacts, type Winter } from "../air/story";
import { loadAirNow } from "../data/air";
import { airCityName } from "../data/airCityNames";
import { loadAirPatterns, type AirPatterns } from "../data/airPatterns";
import type { I18n } from "../i18n";
import type { AirWinterPicture, AirWinterPlace } from "../panels/DayCardDialog";
import type { CardText } from "./dayCard";
import { signed } from "./gasCard";

export interface AirWinterCard {
  cityId: string;
  city: string;
  last: Winter;
  first: Winter;
  limit: number;
  /** the last day of validated measurements the figures stand on */
  validatedThrough: string;
  /** the figures are daily means of an hourly monitor, not a daily measurement (Z4a) */
  hourMean: boolean;
}

/** The city's last and first whole winters; null with fewer than two whole winters. */
export function airWinterCard(patterns: AirPatterns): AirWinterCard | null {
  const winters = storyFacts(patterns).winters;
  if (!winters) return null;
  return {
    cityId: patterns.city.id,
    city: patterns.city.name,
    last: winters.last,
    first: winters.first,
    limit: patterns.basis.dailyLimit,
    validatedThrough: patterns.basis.validatedThrough,
    hourMean: patterns.basis.kind === "hourMean",
  };
}

/** What the picture says, in the reader's language. */
export function airWinterCardText(card: AirWinterCard, i18n: I18n): CardText {
  const { t } = i18n;
  const { last, first } = card;
  const limit = i18n.number(card.limit);
  return {
    title: t("airWinterCardTitle"),
    subtitle: t("airWinterCardSubtitle", {
      city: airCityName(i18n.lang, { id: card.cityId, name: card.city }),
      season: last.season,
    }),
    figures: [
      {
        value: i18n.number(last.median, 1),
        unit: "µg/m³",
        label: t("airWinterCardMedian"),
        note: t("airWinterCardMedianNote"),
      },
      {
        value: String(last.daysOver),
        unit: i18n.plural("airWinterCardDays", last.daysOver),
        label: t("airWinterCardOver", { limit }),
        note: t("airWinterCardOverNote", { days: last.days }),
      },
      {
        value: signed(Math.round((last.median / first.median - 1) * 100), i18n),
        unit: "%",
        label: t("airWinterCardChange", { season: first.season }),
        note: t("airWinterCardChangeNote", {
          median: i18n.number(first.median, 1),
          over: i18n.plural("airDays", first.daysOver),
          limit,
        }),
      },
    ],
    footer: t(card.hourMean ? "airWinterCardFooterHourMean" : "airWinterCardFooter", {
      date: i18n.date(card.validatedThrough),
    }),
  };
}

/** "gridatlas-zrak-zima-zagreb-2024-25" */
export const airWinterSlug = (card: AirWinterCard): string =>
  `gridatlas-zrak-zima-${card.cityId}-${card.last.season.replace("/", "-")}`;

/** The cities the air page lists, by name, in its order. */
export async function airWinterPlaces(base: URL, signal: AbortSignal): Promise<AirWinterPlace[]> {
  const loaded = await loadAirNow(base, signal);
  return loaded.kind === "ready" ? loaded.air.cities.map((city) => ({ id: city.id, name: city.name })) : [];
}

/** A city's picture; null when it has no patterns or too few whole winters. */
export async function airWinterPicture(
  base: URL,
  city: string,
  signal: AbortSignal,
): Promise<AirWinterPicture | null> {
  const loaded = await loadAirPatterns(base, city, signal);
  const card = loaded.kind === "ready" ? airWinterCard(loaded.patterns) : null;
  return card ? { text: (i18n) => airWinterCardText(card, i18n), slug: airWinterSlug(card) } : null;
}
