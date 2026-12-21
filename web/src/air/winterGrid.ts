/**
 * Every city against every winter (owner, 2026-12-21: "usporedbe za sve godine"): the median daily PM2.5 of
 * each winter, the cities by country (cityGroups.ts), the winters from the first measured to the last. Used by
 * the air page's grid and by the overview of the pages for search engines, so both show the same cells.
 *
 * Every figure is the pipeline's own (the city's patterns file); this only lays them side by side. A winter
 * measured on too few of its days is marked and not coloured (air/facts.ts); a winter without measurements is
 * an empty cell, never a zero. A country is a heading: nothing is added up or averaged across cities.
 */
import { hasStats, type AirPatterns } from "../data/airPatterns";
import type { I18n } from "../i18n";
import type { Table } from "../share/csv";
import { cityGroups } from "./cityGroups";
import { isPartialWinter } from "./facts";

/** null: the winter was not measured at all */
export type GridCell = {
  /** null when the winter had too few measured days for a median */
  median: number | null;
  days: number;
  partial: boolean;
} | null;

export interface WinterGrid {
  /** "2012/13", one winter after another */
  seasons: string[];
  groups: {
    country: string;
    name: string;
    rows: { id: string; name: string; cells: GridCell[] }[];
  }[];
}

/** "2012/13" → 2012 */
const firstYear = (season: string): number => Number.parseInt(season.slice(0, 4), 10);
const seasonOf = (year: number): string => `${String(year)}/${String((year + 1) % 100).padStart(2, "0")}`;

export function winterGrid(cities: readonly AirPatterns[], i18n: I18n): WinterGrid {
  const years = cities.flatMap((patterns) => patterns.winters.map((winter) => firstYear(winter.season)));
  if (years.length === 0) return { seasons: [], groups: [] };
  const from = Math.min(...years);
  const seasons = Array.from({ length: Math.max(...years) - from + 1 }, (_, index) => seasonOf(from + index));
  const listed = cities.map((patterns) => ({ ...patterns.city, patterns }));
  return {
    seasons,
    groups: cityGroups(listed, i18n).map((group) => ({
      country: group.country,
      name: group.name,
      rows: group.cities.map(({ id, name, patterns }) => ({
        id,
        name,
        cells: seasons.map((season): GridCell => {
          const winter = patterns.winters.find((each) => each.season === season);
          if (!winter) return null;
          return {
            median: hasStats(winter) ? winter.median : null,
            days: winter.days,
            partial: isPartialWinter(winter, patterns.basis),
          };
        }),
      })),
    })),
  };
}

/** The grid's numbers, one row per city and measured winter: plain to read in a spreadsheet or a script. */
export function winterGridTable(grid: WinterGrid, i18n: I18n): Table {
  const { t } = i18n;
  return {
    header: [
      t("airGridCountry"),
      t("airPageCity"),
      t("airWinterSeason"),
      t("airGridMedian"),
      t("airGridDays"),
      t("airGridPartial"),
    ],
    rows: grid.groups.flatMap((group) =>
      group.rows.flatMap((row) =>
        row.cells.flatMap((cell, index) =>
          cell
            ? [
                [
                  group.name,
                  row.name,
                  grid.seasons[index] ?? "",
                  cell.median,
                  cell.days,
                  cell.partial ? t("airGridYes") : t("airGridNo"),
                ],
              ]
            : [],
        ),
      ),
    ),
  };
}
