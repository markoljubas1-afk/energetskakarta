import { X } from "lucide-react";

import { crossingHistory, type GasFlows } from "../data/gasFlows";
import { useI18n } from "../i18n";
import { gwh } from "../share/gasFlowCard";
import styles from "./GasCrossingBar.module.css";

interface Props {
  flows: GasFlows;
  /** the crossing clicked on the map or in the gas bar */
  id: string;
  /** the gas day the map shows: marked in the chart, its figure first */
  day: string | null;
  onClose: () => void;
}

/** The chart's frame, in its own units, and the room kept clear at its top and bottom edge. */
const WIDTH = 300;
const HEIGHT = 84;
const EDGE = 2;

/**
 * A gas border crossing, opened from its arrow on the map (2026-12-03): which two systems it joins, what
 * went across on the day the map shows, and the net flow day by day over the days the data has (about 30;
 * the source keeps no year-earlier figures here). Above the axis the gas went into the border's own
 * country, below it into the neighbour's. Nothing is shown for a crossing the data does not have.
 */
export function GasCrossingBar({ flows, id, day, onClose }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const history = crossingHistory(flows, id);
  if (!history) return null;
  const { border, days } = history;
  const shown = days.find((each) => each.day === day) ?? null;
  // the axis sits where the two directions' largest days put it: a crossing used one way only has its
  // whole height for that way, not half of it
  const up = Math.max(0, ...days.map((each) => each.kwh ?? 0));
  const down = Math.max(0, ...days.map((each) => -(each.kwh ?? 0)));
  const room = HEIGHT - 2 * EDGE;
  const perKwh = room / Math.max(1, up + down);
  const axis = EDGE + up * perKwh;
  const step = WIDTH / Math.max(1, days.length);
  const country = i18n.country(border.country);
  const neighbour = i18n.country(border.neighbour);
  const kwh = shown?.kwh ?? null;
  const today =
    kwh === null
      ? t("gasCrossingNoFigure")
      : kwh === 0
        ? t("gasFlowPointIdle")
        : t("gasBorderFlow", {
            from: kwh > 0 ? neighbour : country,
            to: kwh > 0 ? country : neighbour,
            value: gwh(Math.abs(kwh), i18n),
          });
  return (
    <section className={styles.bar} aria-label={border.label}>
      <div className={styles.head}>
        <h2>{border.label}</h2>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("gasCrossingClose")}>
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <p className={styles.detail}>
        {country} – {neighbour} · {border.operator}
      </p>
      <p className={styles.today}>
        {shown !== null && <span>{i18n.date(shown.day)}: </span>}
        <strong>{today}</strong>
      </p>
      <figure className={styles.chart}>
        <figcaption>{t("gasCrossingDays", { count: days.length })}</figcaption>
        <div className={styles.frame}>
          <span className={styles.side}>{t("gasCrossingIntoUp", { country })}</span>
          <svg
            viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={t("gasCrossingTotals", {
              country,
              neighbour,
              intoCountry: gwh(history.intoCountry, i18n),
              intoNeighbour: gwh(history.intoNeighbour, i18n),
            })}
          >
            {days.map((each, index) => {
              if (each.kwh === null || each.kwh === 0) return null;
              const height = Math.abs(each.kwh) * perKwh;
              return (
                <rect
                  key={each.day}
                  className={each.day === shown?.day ? styles.chosen : undefined}
                  x={index * step + step * 0.15}
                  width={step * 0.7}
                  y={each.kwh > 0 ? axis - height : axis}
                  height={height}
                />
              );
            })}
            <line className={styles.axis} x1={0} x2={WIDTH} y1={axis} y2={axis} />
          </svg>
          <span className={styles.side}>{t("gasCrossingIntoDown", { country: neighbour })}</span>
        </div>
        <p className={styles.totals}>
          {t("gasCrossingTotals", {
            country,
            neighbour,
            intoCountry: gwh(history.intoCountry, i18n),
            intoNeighbour: gwh(history.intoNeighbour, i18n),
          })}
        </p>
      </figure>
      <p className={styles.note}>
        {t("gasCrossingNote")}{" "}
        <a href={flows.sourceUrl} target="_blank" rel="noopener noreferrer">
          {flows.source}
        </a>
        .
      </p>
    </section>
  );
}
