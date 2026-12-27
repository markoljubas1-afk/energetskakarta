import { ArrowLeftRight, Route, Sparkles, Sun, Thermometer, Unplug, Wind, X, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { useI18n } from "../i18n";
import { STORIES, STORY_KEYS, type StoryKey } from "../stories/stories";
import styles from "./StoryPicker.module.css";

const STORY_ICONS: Record<StoryKey, LucideIcon> = {
  "put-struje": Route,
  kilovatsat: Sparkles,
  sunce: Sun,
  "odakle-struja": Zap,
  granice: ArrowLeftRight,
  "kad-ispadne-vod": Unplug,
  zrak: Wind,
  geotermalna: Thermometer,
};

/** Estimate reading time: ~30s per step, +15s for steps with animation. */
function estimateMinutes(steps: readonly { traveller?: string }[]): number {
  const base = steps.length * 0.5;
  const animated = steps.filter((s) => s.traveller).length * 0.25;
  return Math.ceil(base + animated);
}

interface Props {
  onSelect: (key: StoryKey) => void;
  onClose: () => void;
  /** A story that needs a route is offered only when the data has routes. */
  hasRoutes: boolean;
}

/**
 * A picker for all guided stories, shown when the reader clicks "Guided stories" in the welcome card.
 * Each story shows its title, step count, estimated time and a one-line summary.
 */
export function StoryPicker({ onSelect, onClose, hasRoutes }: Props) {
  const { t, lang } = useI18n();
  return (
    <section className={styles.picker} role="dialog" aria-label={t("storyPickerTitle")}>
      <header className={styles.head}>
        <h2>{t("storyPickerTitle")}</h2>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("storyPickerClose")}>
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>
      <ul className={styles.list}>
        {STORY_KEYS.map((key) => {
          const story = STORIES[key];
          const Icon = STORY_ICONS[key];
          const needsRoute = story.route !== undefined;
          const available = !needsRoute || hasRoutes;
          const minutes = estimateMinutes(story.steps);
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => onSelect(key)}
                disabled={!available}
                aria-disabled={!available}
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />
                <span className={styles.content}>
                  <strong>{story.title[lang]}</strong>
                  <small>
                    {story.steps.length} {t("storyPickerSteps")} · {minutes} min
                    {needsRoute && <span className={styles.badge}>{t("storyPickerAnimated")}</span>}
                  </small>
                  <span className={styles.summary}>{story.summary[lang]}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
