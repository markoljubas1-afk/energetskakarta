/**
 * The handle of the card dock on a phone (S-3): the cards can be made smaller or larger, not only hidden.
 * Three heights (a quarter, half, most of the screen); dragging the handle moves the dock's edge with the
 * finger and lets it settle one size further in the drag's direction, a tap goes to the next one, and the arrow keys step up
 * and down. On a wider screen the dock floats over the map and the handle is not shown (App.module.css).
 */
import { useRef, type PointerEvent as ReactPointerEvent } from "react";

import { useI18n } from "../i18n";
import styles from "./App.module.css";

export const DOCK_SIZES = ["small", "medium", "large"] as const;
export type DockSize = (typeof DOCK_SIZES)[number];

/** Each height as a share of the screen; App.module.css holds the same values as `dvh`. */
export const DOCK_SHARE: Record<DockSize, number> = { small: 0.28, medium: 0.5, large: 0.85 };
/** A move shorter than this (px) is a tap, not a drag. */
const TAP_PX = 6;

/** A drag shorter than this (px) leaves the size as it was; each further this many px is one more step. */
export const SETTLE_PX = 40;
export const STEP_PX = 160;

/**
 * Where a drag of `moved` px (up is positive) lets the cards settle: in the direction of the drag, one size
 * per drag, two for a long one. The nominal heights are not what a phone can give (its header and bars
 * take their share), so the direction decides, not the nearest height.
 */
export function settle(size: DockSize, moved: number): DockSize {
  if (Math.abs(moved) < SETTLE_PX) return size;
  const steps = 1 + Math.floor((Math.abs(moved) - SETTLE_PX) / STEP_PX);
  let settled = size;
  for (let n = 0; n < steps; n += 1) settled = stepSize(settled, moved > 0 ? 1 : -1);
  return settled;
}

/** The next height for a tap: small → medium → large → small. */
export function nextSize(size: DockSize): DockSize {
  return DOCK_SIZES[(DOCK_SIZES.indexOf(size) + 1) % DOCK_SIZES.length] ?? "medium";
}

/** One height up (+1) or down (-1), staying within the three. */
export function stepSize(size: DockSize, step: 1 | -1): DockSize {
  const index = Math.min(DOCK_SIZES.length - 1, Math.max(0, DOCK_SIZES.indexOf(size) + step));
  return DOCK_SIZES[index] ?? size;
}

interface Props {
  size: DockSize;
  onSize: (size: DockSize) => void;
  /** the dock's height now, in px */
  measure: () => number;
  /** shows the dock at a height while it is dragged; null hands the height back to `size` */
  preview: (height: number | null) => void;
}

export function DockHandle({ size, onSize, measure, preview }: Props) {
  const { t } = useI18n();
  // the drag lives in a ref: the dock's edge follows the finger without a render per move
  const drag = useRef<{ startY: number; startHeight: number; moved: number | null } | null>(null);

  const release = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    preview(null);
    onSize(current.moved === null ? nextSize(size) : settle(size, current.moved));
  };

  return (
    <div
      className={styles.dockHandle}
      role="slider"
      tabIndex={0}
      aria-label={t("dockSize")}
      aria-valuemin={0}
      aria-valuemax={DOCK_SIZES.length - 1}
      aria-valuenow={DOCK_SIZES.indexOf(size)}
      aria-valuetext={t(`dockSize_${size}`)}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { startY: event.clientY, startHeight: measure(), moved: null };
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current) return;
        const moved = current.startY - event.clientY;
        if (current.moved === null && Math.abs(moved) < TAP_PX) return;
        drag.current = { ...current, moved };
        const screen = window.innerHeight;
        preview(Math.min(DOCK_SHARE.large * screen, Math.max(0, current.startHeight + moved)));
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={(event) => {
        const step = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
        if (step === 0) return;
        event.preventDefault();
        onSize(stepSize(size, step));
      }}
    >
      <span className={styles.dockGrip} aria-hidden="true" />
    </div>
  );
}
