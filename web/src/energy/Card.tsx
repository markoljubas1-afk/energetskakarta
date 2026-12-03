/** The pieces every card of the energy page is made of (Faza 23), shared by the cards in other modules. */
import { useRef, type ReactNode } from "react";

import { loadChunk } from "../app/chunks";
import { ChartShare } from "../share/ChartShare";
import type { Table } from "../share/csv";
import type { EnergyChart } from "../state/url";
import type { CsvLabels } from "./csv";
import styles from "./EnergyView.module.css";

export const SOURCE = "ENTSO-E Transparency Platform";

// One shared import for every chart of the page: a single request, and a single module instance.
let chartsModule: Promise<typeof import("./charts")> | null = null;
export const loadCharts = (): Promise<typeof import("./charts")> =>
  (chartsModule ??= loadChunk(() => import("./charts")));

/** What every card needs to be passed on (Faza 23): the data's date, the source line, the CSV labels. */
export interface ShareKit {
  embedded: boolean;
  dataDate: string;
  sourceLine: string;
  labels: CsvLabels;
}

export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.segmented} role="group" aria-label={props.label}>
      {props.options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={props.value === option.value}
          onClick={() => {
            props.onChange(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export interface CardShare {
  kit: ShareKit;
  subtitle: string;
  table: () => Table;
  /** the sentence the card's picture carries under the chart: Croatia's half of Krško, for HR and SI */
  note?: string | null;
}

/**
 * A card of the page: its id is where its link opens; its own source line travels with a screenshot of the
 * card alone; its share menu knows its title, what it shows, its rows and its chart (Faza 23).
 */
export function Card(props: {
  id: EnergyChart;
  title: string;
  /** the sources the card's picture and citation name; ENTSO-E unless said */
  sources?: readonly string[];
  actions?: ReactNode;
  share: CardShare;
  children: ReactNode;
}) {
  const { id, title, actions, share, children, sources = [SOURCE] } = props;
  const ref = useRef<HTMLElement>(null);
  const canvas = (): HTMLCanvasElement | null => ref.current?.querySelector("canvas") ?? null;
  return (
    <section id={id} ref={ref} className={styles.card} aria-label={title}>
      <div className={styles.cardHead}>
        <h3>{title}</h3>
        <div className={styles.cardActions}>
          {actions}
          {!share.kit.embedded && (
            <ChartShare
              title={title}
              subtitle={share.subtitle}
              anchor={id}
              sources={[...sources]}
              dataDate={share.kit.dataDate}
              sourceLine={share.kit.sourceLine}
              table={share.table}
              note={share.note ?? null}
              canvas={canvas}
              embed={id}
            />
          )}
        </div>
      </div>
      {children}
      <p className={styles.cardSource}>{share.kit.sourceLine}</p>
    </section>
  );
}
