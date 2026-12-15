import { Route, X } from "lucide-react";

import { useI18n } from "../i18n";
import styles from "./StoriesChip.module.css";

interface Props {
  /** How many stories this build can play, shown beside the name. */
  count: number;
  /** A phone: a short label, the button floats over the map. */
  compact: boolean;
  onOpen: () => void;
  onClose: () => void;
}

/**
 * A small button on the map that opens the story picker, so the stories are found without the welcome card
 * (owner, 2026-12-15). Its × hides it for good in this browser.
 */
export function StoriesChip({ count, compact, onOpen, onClose }: Props) {
  const { t } = useI18n();
  return (
    <div className={styles.chip} data-compact={compact || undefined} data-stories-chip>
      <button type="button" className={styles.open} onClick={onOpen} aria-haspopup="dialog">
        <Route size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>{compact ? t("storiesChipShort") : t("storiesChip")}</span>
        {!compact && <span className={styles.count}>· {count}</span>}
      </button>
      <button type="button" className={styles.close} onClick={onClose} aria-label={t("storiesChipClose")}>
        <X size={14} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
