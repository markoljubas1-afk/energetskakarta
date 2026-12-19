/**
 * The explanations of the air page in three levels (Z3b, step 4; owner 2026-12-18: "objašnjenja za granični
 * sloj, za čestice"):
 * 1. a term beside a finding opens two sentences in place (`Terms`);
 * 2. the first card, "What is being measured", says what the particles are, why they harm, where they come from
 *    and what the boundary layer is, with a drawing of the lid (`ExplainBody`, `LidDrawing`);
 * 3. the glossary at the foot of the page, every entry with its sources (`Glossary`).
 * Every health claim and limit is from a source read in its own text (air/glossary.ts).
 */
import { useEffect, useId, useRef, useState } from "react";

import { useI18n, type I18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import type { PictureTheme } from "../share/chartImage";
import { pictureTheme } from "../share/download";
import { GLOSSARY, SOURCES, term, type TermId, type TermSource } from "./glossary";
import { useMediaQuery } from "../app/useMediaQuery";
import { lidSize, paintLid, withAlpha, type LidColours, type LidWords } from "./lidPicture";
import styles from "./Explain.module.css";

/**
 * "Terms: median ⓘ  boundary layer ⓘ" under a finding: each button opens its term's two sentences under the
 * row, so an open one never pushes the other buttons away.
 */
export function Terms({ ids }: { ids: readonly TermId[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<readonly TermId[]>([]);
  const base = useId();
  return (
    <div className={styles.terms}>
      <p className={styles.termRow}>
        <span className={styles.termsLabel}>{t("airTermsLabel")}</span>{" "}
        {ids.map((id) => {
          const entry = term(id);
          const shown = open.includes(id);
          return (
            <button
              key={id}
              type="button"
              className={styles.termButton}
              aria-expanded={shown}
              aria-controls={`${base}-${id}`}
              aria-label={t("airTermOpen", { term: t(entry.name) })}
              onClick={() => {
                setOpen((current) => (shown ? current.filter((other) => other !== id) : [...current, id]));
              }}
            >
              {t(entry.name)} <span aria-hidden="true">ⓘ</span>
            </button>
          );
        })}
      </p>
      {ids.map((id) => (
        <p key={id} id={`${base}-${id}`} className={styles.termText} hidden={!open.includes(id)}>
          <strong>{t(term(id).name)}:</strong> {t(term(id).text)}
        </p>
      ))}
    </div>
  );
}

function SourceLinks({ sources }: { sources: readonly TermSource[] }) {
  return (
    <>
      {sources.map((source, index) => (
        <span key={source.url}>
          {index > 0 && " · "}
          <a href={source.url} target="_blank" rel="noreferrer">
            {source.name}
          </a>
        </span>
      ))}
    </>
  );
}

export function lidWords(i18n: I18n): LidWords {
  const { t } = i18n;
  return {
    windy: t("airLidWindy"),
    calm: t("airLidCalm"),
    top: t("airLidTop"),
    lid: t("airLidLid"),
    schematic: t("airLidSchematic"),
    sources: t("airLidSources"),
  };
}

export function lidColours(theme: Theme, picture: PictureTheme): LidColours {
  const air = PALETTES[theme].air;
  return {
    smoke: withAlpha(picture.muted, 0.45),
    layer: air.medianSteps[3],
    // warm air: the warm city colour, faint
    lid: withAlpha(air.cities[1], 0.28),
    house: picture.muted,
  };
}

/** below this width the two panels side by side would shrink their words to unreadable; stacked they keep them */
const NARROW = "(max-width: 600px)";

/**
 * The drawing on the page: the same painter as its picture, redrawn when the theme, the language or the
 * window's width (side by side, or stacked on a phone) changes. The picture is always side by side.
 */
export function LidDrawing({ theme }: { theme: Theme }) {
  const i18n = useI18n();
  const ref = useRef<HTMLCanvasElement>(null);
  const layout = useMediaQuery(NARROW) ? "column" : "row";
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas?.getContext("2d")) return;
    const look = pictureTheme(document.documentElement);
    paintLid(lidWords(i18n), lidColours(theme, look), look, window.devicePixelRatio || 1, canvas, layout);
  }, [i18n, theme, layout]);
  const size = lidSize(layout);
  return (
    <canvas
      ref={ref}
      className={styles.drawing}
      data-layout={layout}
      style={{ aspectRatio: `${String(size.width)} / ${String(size.height)}` }}
      role="img"
      aria-label={i18n.t("airExplainLidAlt")}
    />
  );
}

/** "What is being measured": particles, their harm and sources, the boundary layer, the lid, the limits. */
export function ExplainBody({ theme, dailyLimit }: { theme: Theme; dailyLimit: number }) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <div className={styles.explain}>
      <div className={styles.text}>
        <p>{t("airExplainParticles")}</p>
        <p>{t("airExplainSources")}</p>
        <p>{t("airExplainLayer")}</p>
        <p>{t("airExplainLid")}</p>
        <p>{t("airExplainLimits", { daily: i18n.number(dailyLimit) })}</p>
        <p className={styles.muted}>{t("airExplainModel")}</p>
        <p className={styles.muted}>
          {t("airGlossarySources")}{" "}
          <SourceLinks
            sources={[
              SOURCES.whoGuidelines,
              SOURCES.whoRelease,
              SOURCES.eeaStatus,
              SOURCES.eeaHealth,
              SOURCES.ecmwf,
              SOURCES.noaa,
              SOURCES.directive,
              SOURCES.openMeteo,
            ]}
          />
        </p>
      </div>
      <figure className={styles.figure}>
        <LidDrawing theme={theme} />
        <figcaption className={styles.muted}>{t("airExplainLidAlt")}</figcaption>
      </figure>
    </div>
  );
}

/** Every term of the page with its explanation and sources. */
export function Glossary() {
  const { t } = useI18n();
  return (
    <dl className={styles.glossary}>
      {GLOSSARY.map((entry) => (
        <div key={entry.id} id={`air-term-${entry.id}`}>
          <dt>{t(entry.name)}</dt>
          <dd>
            {t(entry.text)}
            {entry.sources.length > 0 && (
              <span className={styles.muted}>
                {" "}
                {t("airGlossarySources")} <SourceLinks sources={entry.sources} />
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
