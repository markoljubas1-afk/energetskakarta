import { X } from "lucide-react";

import type { AsyncState } from "../app/useAsync";
import { lngReadings, type LngLoad, type TerminalReading } from "../data/lngTerminals";
import { useI18n } from "../i18n";
import styles from "./GasStorageBar.module.css";

/** The country whose terminals are shown first and open. */
const HOME = "HR";

interface Props {
  data: AsyncState<LngLoad> | null;
  /** switches the gas layer off */
  onClose: () => void;
  /** the terminal clicked on the map: shown open and first, whichever country it is in */
  picked?: string | null;
  /** inside the gas card (GasBar): the title is a sub-heading and closing is the card's */
  embedded?: boolean;
}

/**
 * LNG terminals, next to the gas layer (plan "LNG", step LNG-3): how much each terminal of the region sent
 * into the grid on its last reported gas day, against the send-out it declared, what is in its tanks, and
 * the same day a year earlier. The source is GIE's ALSI platform, which asks to be named wherever its data is
 * shown; the bar never appears without that line. It looks like the storage bar on purpose: the same layer,
 * the same source, the same kind of figure. Nothing is shown while there is nothing to show.
 */
export function LngBar({ data, onClose, picked = null, embedded = false }: Props) {
  const { t } = useI18n();
  if (data?.status !== "ready" || data.value.kind !== "ready") return null;
  const { lng } = data.value;
  const rows = lngReadings(lng, HOME);
  if (rows.length === 0) return null;
  const lead = rows.some((row) => row.terminal.country === HOME) ? HOME : (rows[0]?.terminal.country ?? HOME);
  const open = (row: TerminalReading): boolean => row.terminal.country === lead || row.terminal.id === picked;
  const shown = rows
    .filter(open)
    .sort((a, b) => Number(b.terminal.id === picked) - Number(a.terminal.id === picked));
  const others = rows.filter((row) => !open(row));
  return (
    <section className={`${styles.bar} ${embedded ? styles.embedded : ""}`} aria-label={t("lngTitle")}>
      <div className={styles.head}>
        {embedded ? <h3>{t("lngTitle")}</h3> : <h2>{t("lngTitle")}</h2>}
        {!embedded && (
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("lngClose")}>
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className={styles.list}>
        {shown.map((row) => (
          <Row key={row.terminal.id} row={row} picked={row.terminal.id === picked} />
        ))}
      </ul>
      {others.length > 0 && (
        <details className={styles.others}>
          <summary>{t("lngOthers", { count: others.length })}</summary>
          <ul className={styles.list}>
            {others.map((row) => (
              <Row key={row.terminal.id} row={row} />
            ))}
          </ul>
        </details>
      )}
      <p className={styles.note}>
        {t("lngNote")}{" "}
        <a href={lng.sourceUrl} target="_blank" rel="noopener noreferrer">
          {lng.attribution}
        </a>
        .
      </p>
    </section>
  );
}

function Row({ row, picked = false }: { row: TerminalReading; picked?: boolean }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { terminal } = row;
  const kind = terminal.kind.toUpperCase() === "FSRU" ? t("lngKindFsru") : t("lngKindLand");
  const parts = [t("lngSendOut", { value: i18n.number(row.sendOut, 1) })];
  if (row.inventoryLng !== null && row.dtmiLng !== null)
    parts.push(
      t("lngInventory", { stored: i18n.number(row.inventoryLng, 1), capacity: i18n.number(row.dtmiLng, 0) }),
    );
  parts.push(i18n.date(row.day));
  if (row.estimated) parts.push(t("storageEstimated"));
  const after: string[] = [];
  if (row.daysToEmpty !== null) after.push(t("lngDaysToEmpty", { days: i18n.number(row.daysToEmpty, 0) }));
  if (row.yearAgo)
    after.push(
      row.yearAgo.utilization === null
        ? t("lngYearAgo", { value: i18n.number(row.yearAgo.sendOut, 1) })
        : t("lngYearAgoShare", {
            value: i18n.number(row.yearAgo.sendOut, 1),
            share: i18n.number(row.yearAgo.utilization, 0),
          }),
    );
  return (
    <li {...(picked ? { "data-picked": "" } : {})}>
      <div className={styles.name}>
        <strong>{terminal.name}</strong>
        <span>
          {i18n.country(terminal.country)} · {terminal.operator} · {kind}
        </span>
      </div>
      {row.utilization !== null && (
        <div className={styles.fill}>
          <span className={styles.track} aria-hidden="true">
            <span style={{ width: `${String(Math.min(100, Math.max(0, row.utilization)))}%` }} />
          </span>
          <strong>{i18n.number(row.utilization, 1)} %</strong>
        </div>
      )}
      {row.utilization !== null && (
        <p className={styles.detail}>{t("lngUtilization", { value: i18n.number(row.utilization, 1) })}</p>
      )}
      <p className={styles.detail}>{parts.join(" · ")}</p>
      {after.length > 0 && <p className={styles.detail}>{after.join(" · ")}</p>}
      <Trend row={row} />
    </li>
  );
}

const TREND_WIDTH = 120;
const TREND_HEIGHT = 26;
/** Fewer days than this are not a curve. */
const TREND_MIN_DAYS = 5;

/**
 * The send-out of every day of the last year: a small curve from zero up to its highest day, since an empty
 * day matters here (a terminal waits for its next ship). The highest day is named in words beside it.
 */
function Trend({ row }: { row: TerminalReading }) {
  const i18n = useI18n();
  const { t } = i18n;
  const first = row.history[0];
  if (row.history.length < TREND_MIN_DAYS || !first) return null;
  const values = row.history.map((point) => point.sendOut);
  const top = Math.max(...values) || 1;
  const step = TREND_WIDTH / (values.length - 1);
  const points = values
    .map((value, index) => {
      const y = TREND_HEIGHT - 2 - (value / top) * (TREND_HEIGHT - 4);
      return `${(index * step).toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <p className={styles.trend}>
      <svg
        viewBox={`0 0 ${String(TREND_WIDTH)} ${String(TREND_HEIGHT)}`}
        width={TREND_WIDTH}
        height={TREND_HEIGHT}
        aria-hidden="true"
      >
        <polyline points={points} />
      </svg>
      <span>{t("lngTrend", { from: i18n.date(first.day), max: i18n.number(Math.max(...values), 1) })}</span>
    </p>
  );
}
