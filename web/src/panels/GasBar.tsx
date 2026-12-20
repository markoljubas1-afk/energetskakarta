import { X } from "lucide-react";
import { useId, type KeyboardEvent, type ReactNode } from "react";

import { useI18n } from "../i18n";
import styles from "./GasBar.module.css";

export type GasTab = "flows" | "storage" | "lng";

/** The parts in the order of their tabs: the day's balance first, then what is stored and what arrives by sea. */
export const GAS_TABS: readonly GasTab[] = ["flows", "storage", "lng"];

interface Props {
  /** each part's content; null: the part has nothing to show and gets no tab */
  slots: Readonly<Record<GasTab, ReactNode>>;
  /** the part the reader chose (or the map picked); one without content falls back to the first there is */
  tab: GasTab;
  onTab: (tab: GasTab) => void;
  /** switches the gas layer off */
  onClose: () => void;
  /** the cards are folded away to see the map: only the flows' own row stays */
  folded?: boolean;
}

/**
 * The gas layer's one card (plan "Plin: jedna kartica", 2026-12-20): the day's flows, the storage and the LNG
 * terminals used to be three cards that shared the dock's height, so each was cut off mid-content and together
 * they covered the country the map was showing. Here they are tabs of one card. Every part stays mounted and
 * only the chosen one is shown: the flows keep the day the reader picked and keep playing, and the map's
 * points follow that day whichever tab is open.
 */
export function GasBar({ slots, tab, onTab, onClose, folded = false }: Props) {
  const { t } = useI18n();
  const id = useId();
  const present = GAS_TABS.filter((candidate) => slots[candidate] !== null);
  if (present.length === 0) return null;
  const shown: GasTab = present.includes(tab) ? tab : (present[0] ?? "flows");
  const names = {
    flows: t("gasTabFlows"),
    storage: t("gasTabStorage"),
    lng: t("gasTabLng"),
  } as const satisfies Record<GasTab, string>;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = present[(present.indexOf(shown) + step + present.length) % present.length] ?? shown;
    onTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };
  const tabbed = present.length > 1 && !folded;
  return (
    <section
      className={`${styles.bar} ${folded ? styles.folded : ""}`}
      aria-label={t("gasTitle")}
      data-folded={folded ? "" : undefined}
    >
      {!folded && (
        <div className={styles.head}>
          <h2>{t("gasTitle")}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("storageClose")}>
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}
      {tabbed && (
        <div role="tablist" aria-label={t("gasTabs")} className={styles.tabs}>
          {present.map((candidate) => (
            <button
              key={candidate}
              id={`${id}-tab-${candidate}`}
              type="button"
              role="tab"
              aria-selected={candidate === shown}
              aria-controls={`${id}-panel-${candidate}`}
              tabIndex={candidate === shown ? 0 : -1}
              className={styles.tab}
              onClick={() => {
                onTab(candidate);
              }}
              onKeyDown={onKeyDown}
            >
              {names[candidate]}
            </button>
          ))}
        </div>
      )}
      {present.map((candidate) => (
        <div
          key={candidate}
          id={`${id}-panel-${candidate}`}
          className={styles.panel}
          {...(tabbed ? { role: "tabpanel", "aria-labelledby": `${id}-tab-${candidate}` } : {})}
          // folded, only the flows' row stays: it drives the arrows on the map while the days are played
          hidden={folded ? candidate !== "flows" : candidate !== shown}
        >
          {slots[candidate]}
        </div>
      ))}
    </section>
  );
}
