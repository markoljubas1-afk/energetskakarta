import { Pause, Play, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { AsyncState } from "../app/useAsync";
import {
  balances,
  flowCountries,
  type Balance,
  type FlowRow,
  type GasFlows,
  type GasFlowsLoad,
} from "../data/gasFlows";
import { SCOPE_COUNTRIES } from "../domain";
import { useI18n } from "../i18n";
import { deliveryChange, flowName, gwh } from "../share/gasFlowCard";
import styles from "./GasFlowBar.module.css";
import { drawing, frame, slotId, TRUNK_LEFT, TRUNK_RIGHT, type Frame, type Slot } from "./gasSankey";

/** The country whose system the bar opens on, when the data has it. */
const HOME = "HR";
/** How long a day stays on the screen while the period is played. */
const STEP_MS = 700;

interface Props {
  data: AsyncState<GasFlowsLoad> | null;
  /** switches the gas layer off */
  onClose: () => void;
  /** the gas day and the country the bar shows, whenever either changes: the map's points follow */
  onDay?: (day: string, country: string) => void;
  /** a border crossing's row is pointed at (its id) or left (null): the map lights its arrow */
  onCrossing?: (id: string | null) => void;
  /** a border crossing's row is clicked: its card opens */
  onPickCrossing?: (id: string) => void;
  /**
   * the cards are folded away to see the map: only the day and its controls stay, one row high, so the
   * arrows can be watched while the days are played
   */
  folded?: boolean;
  /** inside the gas card (GasBar): the title is a sub-heading and closing is the card's */
  embedded?: boolean;
}

/**
 * The gas system's day, next to the gas layer (Faza 44-3): what entered the transmission system and where
 * it went, point by point, as the operator reported it to ENTSOG. The two lists are the two sides of one
 * balance, joined by a diagram whose bands are as thick as the flows (Faza 45-1); the line under them says
 * what the figures are not (consumption, or who supplied whom). The reader can go back through the days
 * the data has, or have them played. Nothing is shown while there is nothing to show.
 */
export function GasFlowBar({ data, ...rest }: Props) {
  if (data?.status !== "ready" || data.value.kind !== "ready") return null;
  return <Bar flows={data.value.flows} {...rest} />;
}

function Bar({
  flows,
  onClose,
  onDay,
  onCrossing,
  onPickCrossing,
  folded = false,
  embedded = false,
}: { flows: GasFlows } & Omit<Props, "data">) {
  const i18n = useI18n();
  const { t } = i18n;
  // the countries whose operator reports a whole system; the reader picks among them
  const countries = useMemo(() => flowCountries(flows, SCOPE_COUNTRIES), [flows]);
  const [picked, setPicked] = useState(HOME);
  const country = countries.includes(picked) ? picked : (countries[0] ?? HOME);
  const days = useMemo(() => balances(flows, country), [flows, country]);
  const shape = useMemo(() => frame(days), [days]);
  // the day the reader chose; null: the last one, also when newer data arrives
  const [chosen, setChosen] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const last = days.length - 1;
  const found = chosen === null ? -1 : days.findIndex((each) => each.day === chosen);
  const at = found === -1 ? last : found;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (at >= last) {
        setPlaying(false);
        return;
      }
      setChosen(days[at + 1]?.day ?? null);
    }, STEP_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [playing, at, last, days]);

  const day = days[at];
  const shown = day?.day;
  useEffect(() => {
    if (shown !== undefined) onDay?.(shown, country);
  }, [shown, country, onDay]);
  if (!day || !shape) return null;
  // a row that is one of the borders drawn on the map, as the arrow's id
  const crossingOf = (row: FlowRow): string | undefined =>
    flows.borders.find(
      (border) =>
        border.points.includes(row.key) && (border.country === country || border.neighbour === country),
    )?.id;
  const linked = {
    crossingOf,
    ...(onCrossing ? { onCrossing } : {}),
    ...(onPickCrossing ? { onPickCrossing } : {}),
  };
  const title = t("gasFlowTitle", { country: i18n.country(day.country) });
  // the day's deliveries against the seven days before: said only when both are in the data
  const change = deliveryChange(day);
  const rounded = change === null ? null : Math.round(change);
  const picture = drawing(day, shape);
  const play = (): void => {
    if (playing) {
      setPlaying(false);
      return;
    }
    // played from the first day when the reader is on the last one
    if (at >= last) setChosen(days[0]?.day ?? null);
    setPlaying(true);
  };
  const dayLine = t(day.provisional ? "gasFlowDayProvisional" : "gasFlowDay", {
    date: i18n.date(day.day),
    operator: day.operator,
  });
  const controls =
    days.length > 1 ? (
      <div className={styles.days}>
        <button
          type="button"
          className={styles.play}
          onClick={play}
          aria-label={t(playing ? "gasFlowPause" : "gasFlowPlay", { days: String(days.length) })}
          title={t(playing ? "gasFlowPause" : "gasFlowPlay", { days: String(days.length) })}
        >
          {playing ? (
            <Pause size={16} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Play size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
        <input
          name="gas-flow-day"
          type="range"
          min={0}
          max={last}
          step={1}
          value={at}
          aria-label={t("gasFlowDayPick")}
          aria-valuetext={i18n.date(day.day)}
          onChange={(event) => {
            setPlaying(false);
            const picked = Number(event.target.value);
            setChosen(picked >= last ? null : (days[picked]?.day ?? null));
          }}
        />
      </div>
    ) : null;
  if (folded)
    return (
      <section
        className={`${styles.bar} ${styles.folded} ${embedded ? styles.embedded : ""}`}
        aria-label={title}
      >
        <p className={styles.day}>{dayLine}</p>
        {controls}
      </section>
    );
  return (
    <section className={`${styles.bar} ${embedded ? styles.embedded : ""}`} aria-label={title}>
      <div className={styles.head}>
        {embedded ? <h3>{title}</h3> : <h2>{title}</h2>}
        {!embedded && (
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("storageClose")}>
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
      <p className={styles.day}>{dayLine}</p>
      {countries.length > 1 && (
        <label className={styles.country}>
          {t("dayCardCountry")}
          <select
            name="gas-flow-country"
            value={country}
            onChange={(event) => {
              setPlaying(false);
              setChosen(null);
              setPicked(event.currentTarget.value);
            }}
          >
            {countries.map((code) => (
              <option key={code} value={code}>
                {i18n.country(code)}
              </option>
            ))}
          </select>
        </label>
      )}
      {controls}
      <div className={styles.sides}>
        <h3 className={styles.entered}>{t("gasFlowEntered", { value: gwh(day.enteredKwh, i18n) })}</h3>
        <h3 className={styles.left}>{t("gasFlowLeft", { value: gwh(day.leftKwh, i18n) })}</h3>
        <Side
          className={styles.entered}
          heading={t("gasFlowEntered", { value: gwh(day.enteredKwh, i18n) })}
          rows={day.entries}
          room={shape.entries}
          {...linked}
        />
        <Diagram shape={shape} picture={picture} />
        <Side
          className={styles.left}
          heading={t("gasFlowLeft", { value: gwh(day.leftKwh, i18n) })}
          rows={day.exits}
          room={shape.exits}
          {...linked}
        />
      </div>
      {rounded !== null && day.consumersKwh !== null && day.usualConsumersKwh !== null && (
        <p className={styles.use}>
          {t(rounded > 0 ? "gasUseMore" : rounded < 0 ? "gasUseLess" : "gasUseSame", {
            value: gwh(day.consumersKwh, i18n),
            change: String(Math.abs(rounded)),
            usual: gwh(day.usualConsumersKwh, i18n),
          })}
        </p>
      )}
      <p className={styles.note}>
        {t("gasFlowNote")}{" "}
        <a href={flows.sourceUrl} target="_blank" rel="noopener noreferrer">
          {flows.source}
        </a>
        .
      </p>
    </section>
  );
}

/** The bands between the two lists. The lists say everything the picture shows, so it is not read out. */
function Diagram({ shape, picture }: { shape: Frame; picture: ReturnType<typeof drawing> }) {
  return (
    <svg
      className={styles.diagram}
      viewBox={`0 0 100 ${String(shape.height)}`}
      preserveAspectRatio="none"
      style={{ height: `${String(shape.height)}px` }}
      aria-hidden="true"
    >
      {picture.entries.map((band) => (
        <path key={band.id} className={styles.bandIn} d={band.path} />
      ))}
      {picture.exits.map((band) => (
        <path key={band.id} className={styles.bandOut} d={band.path} />
      ))}
      <rect
        className={styles.trunk}
        x={TRUNK_LEFT}
        width={TRUNK_RIGHT - TRUNK_LEFT}
        y={picture.trunk.top}
        height={picture.trunk.height}
      />
    </svg>
  );
}

/** One side of the balance: the points in the diagram's order, each in the room the diagram gives it. */
function Side({
  className,
  heading,
  rows,
  room,
  crossingOf,
  onCrossing,
  onPickCrossing,
}: {
  className: string | undefined;
  heading: string;
  rows: Balance["entries"];
  room: readonly Slot[];
  crossingOf: (row: FlowRow) => string | undefined;
  onCrossing?: (id: string | null) => void;
  onPickCrossing?: (id: string) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const byId = new Map<string, FlowRow>(rows.map((row) => [slotId(row), row]));
  return (
    <ul className={[styles.list, className].filter(Boolean).join(" ")} aria-label={heading}>
      {room.map((slot) => {
        const row = byId.get(slot.id);
        if (!row) return null;
        const content = (
          <>
            <span className={styles.name}>{flowName(row, i18n)}</span>
            <strong>
              {t("gasFlowRow", { value: gwh(row.kwh, i18n), share: String(Math.round(row.share * 100)) })}
            </strong>
          </>
        );
        const crossing = crossingOf(row);
        // a border crossing: pointing at it lights its arrow on the map, a click opens its card
        const light = (id: string | null) => () => {
          onCrossing?.(id);
        };
        return (
          <li
            key={slot.id}
            className={row.kwh > 0 ? undefined : styles.idle}
            style={{ height: `${String(slot.height)}px` }}
          >
            {crossing === undefined || !onPickCrossing ? (
              content
            ) : (
              <button
                type="button"
                className={styles.crossing}
                title={t("gasCrossingOpen")}
                onMouseEnter={light(crossing)}
                onMouseLeave={light(null)}
                onFocus={light(crossing)}
                onBlur={light(null)}
                onClick={() => {
                  onPickCrossing(crossing);
                }}
              >
                {content}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
