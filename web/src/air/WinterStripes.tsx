/**
 * The winter in colour, the air page's opening (tasks/todo.md, „Novi izgled u osam cjelina”, 1): a finding, then
 * every winter as a row of days. A day is read with the mouse, a finger or the slider under the rows (the keyboard's
 * way in, and the way to a single day on a phone); nothing moves unless the reader moves it.
 */
import { useId, useMemo, useState, type PointerEvent, type ReactNode } from "react";

import type { AirPatterns, WinterDays } from "../data/airPatterns";
import { useI18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import { incompleteNote, isPartialWinter } from "./facts";
import {
  bandLabels,
  DAY_MEASURE_NAMES,
  DAY_MEASURES,
  DAY_UNITS,
  dateOf,
  dayReading,
  stripePaths,
  WINTER_MONTH_STARTS,
  WINTER_WIDTH,
  winterHeadline,
  worstWinterDay,
  type DayMeasure,
  type DayPlace,
} from "./winterDays";
import styles from "./WinterStripes.module.css";

interface Props {
  /** the section's id: where its share link opens */
  id: string;
  patterns: AirPatterns;
  winters: readonly WinterDays[];
  measure: DayMeasure;
  onMeasure: (measure: DayMeasure) => void;
  theme: Theme;
  /** the share menu */
  actions: ReactNode;
}

export function WinterStripes({ id, patterns, winters, measure, onMeasure, theme, actions }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const slider = useId();
  const worst = useMemo(() => worstWinterDay(winters), [winters]);
  const [place, setPlace] = useState<DayPlace>(worst ?? { winter: 0, day: 0 });
  const colours: readonly string[] = PALETTES[theme].air.days[measure];
  const paths = useMemo(
    () => winters.map((winter) => stripePaths(winter[measure], measure)),
    [winters, measure],
  );
  // the slider runs through all winters, day after day: where each one starts, and where they end
  const starts = winters.map((_, index) =>
    winters.slice(0, index).reduce((sum, winter) => sum + winter.pm25.length, 0),
  );
  const total = winters.reduce((sum, winter) => sum + winter.pm25.length, 0);
  const shown = winters[place.winter];
  if (!shown) return null;

  const limit = i18n.number(patterns.basis.dailyLimit);
  const month = (length: "long" | "short", number: number): string =>
    new Intl.DateTimeFormat(i18n.locale, { month: length, timeZone: "UTC" }).format(
      Date.UTC(2001, number - 1, 1),
    );
  const headline = winterHeadline(patterns, i18n) ?? `${patterns.city.name}: ${t("airDaysTitle")}`;
  const read = dayReading(shown, place.day, i18n);
  const date = dateOf(shown, place.day, i18n);
  const incomplete = incompleteNote([patterns], i18n);
  const point = (event: PointerEvent<SVGSVGElement>, winter: number, days: number): void => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    const day = Math.floor(((event.clientX - box.left) / box.width) * WINTER_WIDTH);
    // past the last day of a winter that is not in a leap year there is no day to show
    if (day >= 0 && day < days) setPlace({ winter, day });
  };

  return (
    <section id={id} className={styles.stripes} aria-labelledby={`${id}-title`}>
      <div className={styles.head}>
        <h3 id={`${id}-title`}>
          {/* in large type a figure must not be parted from its unit */}
          {headline.replace(" µg", "\u00a0µg")}
        </h3>
        {actions}
      </div>
      <div className={styles.tools}>
        <div className={styles.measures} role="group" aria-label={t("airDaysMeasure")}>
          {DAY_MEASURES.map((each) => (
            <button
              key={each}
              type="button"
              aria-pressed={each === measure}
              onClick={() => {
                onMeasure(each);
              }}
            >
              {t(DAY_MEASURE_NAMES[each])}
            </button>
          ))}
        </div>
        <ul className={styles.legend}>
          {bandLabels(measure, i18n).map((label, index) => (
            <li key={label}>
              <i style={{ background: colours[index] }} />
              {label}
            </li>
          ))}
          <li>{DAY_UNITS[measure]}</li>
        </ul>
      </div>
      <div className={`${styles.row} ${styles.columns}`}>
        <span>{t("airWinterSeason")}</span>
        <div className={styles.months}>
          {WINTER_MONTH_STARTS.map(({ month: number }) => (
            <span key={number}>
              <span className={styles.long}>{month("long", number)}</span>
              <span className={styles.short}>{month("short", number)}</span>
            </span>
          ))}
        </div>
        {/* the counts are of particles: beside °C "days > 25" would read as warm days */}
        {measure === "pm25" && <span className={styles.count}>{t("airWinterOver", { limit })}</span>}
      </div>
      <div className={styles.rows} data-many={winters.length > 9 ? "" : undefined}>
        {winters.map((winter, index) => {
          const counted = patterns.winters.find((each) => each.season === winter.season);
          const partial = counted !== undefined && isPartialWinter(counted, patterns.basis);
          return (
            <div
              key={winter.season}
              className={styles.row}
              data-shown={index === place.winter ? "" : undefined}
            >
              <span className={styles.season}>
                {winter.season}
                {partial && "*"}
              </span>
              <svg
                viewBox={`0 0 ${String(WINTER_WIDTH)} 10`}
                preserveAspectRatio="none"
                role="img"
                aria-label={
                  measure === "pm25"
                    ? t("airDaysRow", {
                        season: winter.season,
                        over: i18n.number(counted?.daysOver ?? 0),
                        days: i18n.number(counted?.days ?? 0),
                        limit,
                      })
                    : `${t(DAY_MEASURE_NAMES[measure])}, ${winter.season}`
                }
                onPointerMove={(event) => {
                  point(event, index, winter.pm25.length);
                }}
                onPointerDown={(event) => {
                  point(event, index, winter.pm25.length);
                }}
              >
                {paths[index]?.map((d, band) =>
                  d === "" ? null : (
                    <path key={band} d={d} fill={colours[band]} shapeRendering="crispEdges" />
                  ),
                )}
                {index === place.winter && (
                  <>
                    <rect className={styles.halo} x={place.day} y={0} width={1} height={10} />
                    <rect className={styles.mark} x={place.day} y={0} width={1} height={10} />
                  </>
                )}
              </svg>
              {measure === "pm25" && (
                <span className={styles.count}>
                  <b>{i18n.number(counted?.daysOver ?? 0)}</b>{" "}
                  <small>{t("airDaysOf", { days: i18n.number(counted?.days ?? 0) })}</small>
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className={styles.day}>
        <p>
          <strong>{date}</strong>
          {read}
        </p>
        <div>
          <label htmlFor={slider}>{t("airDaysSlider")}</label>
          <input
            id={slider}
            type="range"
            min={0}
            max={total - 1}
            value={(starts[place.winter] ?? 0) + place.day}
            aria-valuetext={`${date}: ${read}`}
            onChange={(event) => {
              const at = Number(event.target.value);
              const winter = starts.findLastIndex((start) => start <= at);
              setPlace({ winter, day: at - (starts[winter] ?? 0) });
            }}
          />
        </div>
        {worst && winters[worst.winter] && (
          <button
            type="button"
            className={styles.worst}
            onClick={() => {
              setPlace(worst);
              onMeasure("pm25");
            }}
          >
            {t("airDaysWorst", { date: dateOf(winters[worst.winter] ?? shown, worst.day, i18n) })}
          </button>
        )}
      </div>
      <p className={styles.note}>
        {t("airDaysNote", {
          through: i18n.date(`${patterns.basis.validatedThrough}T12:00:00Z`),
        })}
        {incomplete && ` ${incomplete}`}
      </p>
    </section>
  );
}
