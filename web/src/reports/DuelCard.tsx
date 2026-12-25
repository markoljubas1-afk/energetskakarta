/**
 * The duel, the opening of the "Usporedbe" page (tasks/todo.md, „Novi izgled u osam cjelina”, 3): two areas, or one
 * area and its last year, back to back. The rows are a table to a screen reader: every figure is text.
 */
import { useId, type ReactNode } from "react";

import { useI18n } from "../i18n";
import type { PeriodRow } from "../seo/energyPages";
import { periodName } from "../share/sourcesText";
import { DUEL_MEASURES, PREVIOUS_YEAR, type DuelState, type EnergyArea } from "../state/url";
import styles from "./DuelCard.module.css";
import {
  duelFigure,
  duelHeadline,
  duelLength,
  duelSides,
  duelSourceName,
  type Duel,
  type DuelValue,
} from "./duel";

interface Props {
  duel: Duel | null;
  shown: DuelState;
  others: readonly EnergyArea[];
  nameOf: (area: EnergyArea) => string;
  colors: Record<string, string>;
  onChange: (patch: Partial<DuelState>) => void;
  /** the page's own choice of area: the duel's left side */
  areaSelect: ReactNode;
  /** the share menu */
  actions: ReactNode;
  note: string | null;
}

export function DuelCard(props: Props) {
  const { duel, shown, others, nameOf, colors, onChange, areaSelect, actions, note } = props;
  const i18n = useI18n();
  const { t } = i18n;
  const id = useId();
  const period = shown.period;
  const pair = duel && period !== null ? duel.at(period) : null;
  const sides = duel && period !== null ? duelSides(duel, period, i18n) : null;
  const month = period === null ? "" : periodName({ unit: "month", period }, i18n);

  const side = (name: string, row: PeriodRow, className: string | undefined): ReactNode => (
    <div className={className}>
      {/* two areas are named by the choices right above; two months of one area are not */}
      {shown.vs === PREVIOUS_YEAR && <span className={styles.who}>{name}</span>}
      <strong>{i18n.percent(row.share ?? 0, true)}</strong>
      <span>{t("duelOfTotal", { total: i18n.energy(row.total ?? 0) })}</span>
    </div>
  );
  const bar = (value: DuelValue | null, color: string | undefined, mirrored: boolean): ReactNode => {
    const length = duel ? duelLength(duel, value, shown.measure) : 0;
    return (
      <svg viewBox="0 0 1000 10" preserveAspectRatio="none" aria-hidden="true">
        <rect x={mirrored ? 1000 - length : 0} width={length} height={10} fill={color} />
      </svg>
    );
  };

  return (
    <section id="duel" className={styles.duel} aria-label={t("duelTitle")}>
      <div className={styles.head}>
        <h3>{(duel && period !== null && duelHeadline(duel, period, i18n)) ?? t("duelTitle")}</h3>
        {pair && actions}
      </div>
      <div className={styles.picks}>
        {areaSelect}
        <label>
          <span>{t("duelVs")}</span>
          <select
            name="compare-vs"
            value={shown.vs ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              const vs = value === PREVIOUS_YEAR ? value : others.find((each) => each === value);
              if (vs !== undefined) onChange({ vs });
            }}
          >
            <option value={PREVIOUS_YEAR}>{t("duelPreviousYear")}</option>
            {others.map((area) => (
              <option key={area} value={area}>
                {nameOf(area)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!duel || !pair || !sides || period === null ? (
        <p className={styles.note}>{t("duelEmpty")}</p>
      ) : (
        <>
          <div className={styles.sides}>
            {side(sides[0], pair.a, styles.left)}
            {side(sides[1], pair.b, styles.right)}
          </div>
          <div role="table" aria-label={t("duelTable", { a: sides[0], b: sides[1], period: month })}>
            <div role="row" className={styles.hidden}>
              <span role="columnheader">{sides[0]}</span>
              <span role="columnheader">{t("duelSource")}</span>
              <span role="columnheader">{sides[1]}</span>
            </div>
            {pair.rows.map((row) => {
              const color = colors[row.tech ?? "other"];
              return (
                <div key={row.tech ?? "rest"} role="row" className={styles.row}>
                  <span role="cell" className={styles.a}>
                    {bar(row.a, color, true)}
                    {duelFigure(row.a, shown.measure, i18n)}
                  </span>
                  <span role="rowheader" className={styles.name}>
                    {duelSourceName(row, i18n)}
                  </span>
                  <span role="cell" className={styles.b}>
                    {duelFigure(row.b, shown.measure, i18n)}
                    {bar(row.b, color, false)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className={styles.tools}>
            <div className={styles.month}>
              <label htmlFor={id}>{t("duelMonth")}</label>
              <strong>{month}</strong>
              <input
                id={id}
                type="range"
                min={0}
                max={duel.periods.length - 1}
                value={duel.periods.indexOf(period)}
                disabled={duel.periods.length < 2}
                aria-valuetext={month}
                onChange={(event) => {
                  const next = duel.periods[Number(event.target.value)];
                  if (next !== undefined) onChange({ period: next });
                }}
              />
            </div>
            <div className={styles.measures} role="group" aria-label={t("duelMeasure")}>
              {DUEL_MEASURES.map((measure) => (
                <button
                  key={measure}
                  type="button"
                  aria-pressed={measure === shown.measure}
                  onClick={() => {
                    onChange({ measure });
                  }}
                >
                  {t(measure === "share" ? "energyShareOfGeneration" : "duelEnergy")}
                </button>
              ))}
            </div>
          </div>
          <p className={styles.note}>
            {t("duelNote")}
            {note !== null && ` ${note}`}
          </p>
        </>
      )}
    </section>
  );
}
