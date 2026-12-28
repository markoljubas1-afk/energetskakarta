import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { BAND_LIMITS } from "../data/greenShare";
import { PHASES } from "../data/geothermal";
import { OIL_KINDS, type OilKind } from "../data/oilSites";
import { SUBSTANCES, TECHNOLOGIES, VOLTAGE_CLASSES, type Technology } from "../domain";
import { useI18n } from "../i18n";
import { NOTHING_IN_VIEW, type InView } from "../map/inView";
import { OIL_OUTLINES, OIL_STROKE } from "../map/oilMarks";
import type { Spotlight } from "../map/spotlight";
import { legendChoice } from "./legendChoice";
import { spotHandlers } from "./spot";
import { PALETTES, type Theme } from "../map/palette";
import styles from "./Legend.module.css";

interface Props {
  theme: Theme;
  /** Start collapsed (e.g. while the details panel occupies the same side of the screen). */
  compact: boolean;
  /** The distribution layer is on, so voltages below 60 kV can actually appear on the map. */
  distribution: boolean;
  /** The charging stations layer is on. */
  chargers: boolean;
  /** the stations are coloured by how green their country's electricity is right now */
  chargersBanded?: boolean;
  /** The extraction sites layer is on. */
  extraction: boolean;
  /** The geothermal layer is on: its heat-flow scale and its sites' phases are explained. */
  geothermal?: boolean;
  /**
   * The Union list layer is on and its list has loaded (Faza U): how its projects are drawn, how many are,
   * and the act they come from. Null while the layer is off or the list is not there.
   */
  union?: {
    actUrl: string;
    reviewed: string;
    drawn: number;
    total: number;
    /** the page that lists every project, when this release has it */
    pageHref: string | null;
  } | null;
  /** The oil sites layer is on and its list has loaded: the marks, and the page with the table, if any. */
  oil?: { pageHref: string | null } | null;
  /** The gas production layer is on. */
  gas: boolean;
  /** The cities layer is on. */
  cities: boolean;
  /** what the map is showing right now; kinds that are not on screen are played down */
  inView?: InView;
  /** a row is pointed at (or left): the map lights that voltage or technology */
  onSpotlight?: (spotlight: Spotlight) => void;
  /** the plant types shown, and whether the plants are on the map at all */
  technologies?: ReadonlySet<Technology>;
  plantsOn?: boolean;
  /** a type is clicked: the types to show next (the plants are switched on with them) */
  onTechnologies?: (next: Set<Technology>) => void;
}

/** The map's own mark (map/oilMarks.ts), so the legend and the map cannot differ. */
function OilMark({ kind, color, empty = false }: { kind: OilKind; color: string; empty?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={OIL_OUTLINES[kind]}
        {...(empty ? { fill: "none", stroke: color, strokeWidth: OIL_STROKE } : { fill: color })}
      />
    </svg>
  );
}

export function Legend({
  theme,
  compact,
  distribution,
  chargers,
  chargersBanded = false,
  extraction,
  geothermal = false,
  union = null,
  oil = null,
  gas,
  cities,
  inView = NOTHING_IN_VIEW,
  onSpotlight,
  technologies = new Set(TECHNOLOGIES),
  plantsOn = false,
  onTechnologies,
}: Props) {
  // absent only when the map has said what it shows and this is not among it
  const absent = (set: ReadonlySet<string> | null, value: string): boolean => set !== null && !set.has(value);
  const i18n = useI18n();
  const { t } = i18n;
  const palette = PALETTES[theme];
  // An explicit choice by the user wins; until then the legend follows `compact`.
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? !compact;
  // some types are chosen (not all): the others are marked as off, and "All" brings them back
  const narrowed = plantsOn && technologies.size < TECHNOLOGIES.length;
  return (
    <details
      className={styles.legend}
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        if (next !== open) setChoice(next);
      }}
    >
      <summary>
        {t("legend")}
        <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" className={styles.chevron} />
      </summary>
      <h3>{t("legendVoltage")}</h3>
      <ul className={styles.voltages}>
        {VOLTAGE_CLASSES.filter((klass) => distribution || klass !== "<60").map((klass) => (
          <li key={klass} {...spotHandlers(onSpotlight, { kind: "voltage", value: klass })}>
            <span className={styles.line} style={{ background: palette.voltage[klass] }} aria-hidden="true" />
            {i18n.voltage(klass)}
          </li>
        ))}
      </ul>
      <div className={styles.heading}>
        <h3>{t("legendTechnology")}</h3>
        {onTechnologies && narrowed && (
          <button
            type="button"
            className={styles.all}
            onClick={() => {
              onTechnologies(new Set(TECHNOLOGIES));
            }}
          >
            {t("selectAll")}
          </button>
        )}
      </div>
      <ul className={styles.technologies}>
        {TECHNOLOGIES.map((tech) => {
          const off = narrowed && !technologies.has(tech);
          const colour = palette.technology[tech];
          // a type that is not chosen keeps its colour as an empty ring
          const swatch = (
            <span
              className={styles.dot}
              style={off ? { boxShadow: `inset 0 0 0 1.5px ${colour}` } : { background: colour }}
              aria-hidden="true"
            />
          );
          return (
            <li
              key={tech}
              data-absent={absent(inView.technologies, tech) || undefined}
              data-off={off || undefined}
              {...spotHandlers(onSpotlight, { kind: "technology", value: tech })}
            >
              {onTechnologies ? (
                <button
                  type="button"
                  className={styles.toggle}
                  aria-pressed={plantsOn && technologies.has(tech)}
                  onClick={() => {
                    onTechnologies(legendChoice(technologies, TECHNOLOGIES, tech, plantsOn));
                  }}
                >
                  {swatch}
                  {i18n.technology(tech)}
                </button>
              ) : (
                <>
                  {swatch}
                  {i18n.technology(tech)}
                </>
              )}
            </li>
          );
        })}
      </ul>
      {onTechnologies && <p className={styles.note}>{t("legendTechnologyHint")}</p>}
      <h3>{t("layer_datacenters")}</h3>
      <ul className={styles.technologies}>
        <li>
          <span className={styles.dot} style={{ background: palette.datacenter }} aria-hidden="true" />
          {t("legendDatacenter")}
        </li>
      </ul>
      {cities && (
        <>
          <h3>{t("layer_cities")}</h3>
          <ul className={styles.technologies}>
            <li>
              <span
                className={styles.dot}
                style={{ background: palette.city, boxShadow: `inset 0 0 0 1.5px ${palette.cityRing}` }}
                aria-hidden="true"
              />
              {t("legendCity")}
            </li>
          </ul>
        </>
      )}
      {chargers && (
        <>
          <h3>{t("layer_chargers")}</h3>
          {/* the bands' texts are sentences: one column, or the second one is cut off by the legend's edge */}
          <ul className={chargersBanded ? styles.voltages : styles.technologies}>
            <li>
              <span className={styles.dot} style={{ background: palette.charger }} aria-hidden="true" />
              {t(chargersBanded ? "legendChargerNoData" : "legendCharger")}
            </li>
            {chargersBanded &&
              (["high", "mid", "low"] as const).map((band) => (
                <li key={band}>
                  <span
                    className={styles.dot}
                    style={{ background: palette.green[band] }}
                    aria-hidden="true"
                  />
                  {t(`legendCharger_${band}`, {
                    mid: Math.round(BAND_LIMITS.mid * 100),
                    high: Math.round(BAND_LIMITS.high * 100),
                  })}
                </li>
              ))}
          </ul>
          {chargersBanded && <p className={styles.note}>{t("legendChargerNote")}</p>}
        </>
      )}
      {extraction && (
        <>
          <h3>{t("layer_extraction")}</h3>
          <ul className={styles.technologies}>
            {SUBSTANCES.map((substance) => (
              <li key={substance} data-absent={absent(inView.substances, substance) || undefined}>
                <span
                  className={styles.dot}
                  style={{ background: palette.substance[substance] }}
                  aria-hidden="true"
                />
                {t(`substance_${substance}`)}
              </li>
            ))}
          </ul>
          <p className={styles.note}>{t("legendExtractionNote")}</p>
        </>
      )}
      {geothermal && (
        <>
          <h3>{t("geoPotential")}</h3>
          <span
            className={styles.heatScale}
            style={{
              background: `linear-gradient(90deg, ${palette.heatFlow.stops.map(([, color]) => color).join(", ")})`,
            }}
            aria-hidden="true"
          />
          <span className={styles.heatTicks}>
            {palette.heatFlow.stops.map(([q], index) => (
              <span key={q}>
                {q}
                {index === palette.heatFlow.stops.length - 1 ? "+" : ""}
              </span>
            ))}
          </span>
          <ul className={styles.technologies}>
            {PHASES.map((phase) => (
              <li key={phase}>
                <span
                  className={styles.dot}
                  style={{ background: palette.geoPhase[phase] }}
                  aria-hidden="true"
                />
                {t(`geoPhase_${phase}`)}
              </li>
            ))}
            <li>
              <span className={styles.dot} style={{ background: palette.geoSpring }} aria-hidden="true" />
              {t("geoSprings")}
            </li>
          </ul>
        </>
      )}
      {union && (
        <>
          <h3>{t("layer_union")}</h3>
          <ul className={styles.voltages}>
            <li>
              <span
                className={styles.line}
                style={{
                  background: `repeating-linear-gradient(90deg, ${palette.union} 0 4px, transparent 4px 9px)`,
                }}
                aria-hidden="true"
              />
              {t("unionLegendLine")}
            </li>
            <li>
              <span
                className={styles.dot}
                style={{ boxShadow: `inset 0 0 0 2.5px ${palette.union}` }}
                aria-hidden="true"
              />
              {t("unionLegendSite")}
            </li>
          </ul>
          <p className={styles.note}>
            {t("unionLegendCount", { drawn: i18n.number(union.drawn), total: i18n.number(union.total) })}{" "}
            <a href={union.actUrl} target="_blank" rel="noopener noreferrer">
              {t("unionLegendAct", { date: union.reviewed })}
            </a>
            {union.pageHref !== null && (
              <>
                {" "}
                <a href={union.pageHref}>{t("unionLegendPage")}</a>
              </>
            )}
          </p>
        </>
      )}
      {oil && (
        <>
          <h3>{t("layer_oil")}</h3>
          <ul className={styles.voltages}>
            {OIL_KINDS.map((kind) => (
              <li key={kind}>
                <OilMark kind={kind} color={palette.pipeline.oil} />
                {t(`oilKind_${kind}`)}
              </li>
            ))}
            <li>
              <OilMark kind="refinery" color={palette.pipeline.oil} empty />
              {t("oilLegendEmpty")}
            </li>
          </ul>
          <p className={styles.note}>
            {t("oilLegendNote")}
            {oil.pageHref !== null && (
              <>
                {" "}
                <a href={oil.pageHref}>{t("oilLegendPage")}</a>
              </>
            )}
          </p>
        </>
      )}
      {gas && (
        <>
          <h3>{t("layer_gas")}</h3>
          {/* sentences, not names: one column (two cut the second off at the legend's edge) */}
          <ul className={styles.voltages}>
            <li>
              <span
                className={styles.dot}
                style={{ background: palette.gas, opacity: 0.7 }}
                aria-hidden="true"
              />
              {t("legendGas")}
            </li>
            <li>
              <span
                className={styles.dot}
                style={{ background: palette.casing, boxShadow: `inset 0 0 0 3px ${palette.gas}` }}
                aria-hidden="true"
              />
              {t("legendGasStorage")}
            </li>
            <li>
              <span
                className={styles.dot}
                style={{ background: palette.gas, boxShadow: `0 0 0 2px ${palette.casing}` }}
                aria-hidden="true"
              />
              {t("legendLng")}
            </li>
          </ul>
        </>
      )}
      <h3>{t("legendPipelines")}</h3>
      <ul className={styles.voltages}>
        {(["gas", "oil"] as const).map((medium) => (
          <li key={medium}>
            <span
              className={styles.line}
              style={{ background: palette.pipeline[medium] }}
              aria-hidden="true"
            />
            {t(`medium_${medium}`)}
          </li>
        ))}
      </ul>
      {distribution && <p className={styles.note}>{t("legendDistribution")}</p>}
      <p className={styles.note}>{t("legendStatus")}</p>
    </details>
  );
}
