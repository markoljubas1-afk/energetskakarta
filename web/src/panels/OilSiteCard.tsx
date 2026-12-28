import { Cylinder, ExternalLink, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { oilCapacity, oilGroupOf, oilNote, type OilSites } from "../data/oilSites";
import { osmUrl } from "../domain";
import { useI18n } from "../i18n";
import styles from "./DetailsPanel.module.css";

interface Props {
  doc: OilSites;
  id: string;
  onClose: () => void;
}

function Source({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" />
    </a>
  );
}

/**
 * An oil terminal or a refinery clicked on the map. It says what the list's sources say and nothing about how
 * full the site is, which nobody publishes; a missing capacity is said, not left out.
 */
export function OilSiteCard({ doc, id, onClose }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [id]);
  const site = doc.sites.find((each) => each.id === id);
  if (!site) return null;

  const group = oilGroupOf(doc, site);
  const capacity = oilCapacity(group ?? site, i18n);
  const capacitySource = (group ?? site).capacitySource;
  const note = oilNote(site, i18n);
  const osm = osmUrl(`osm:${site.osm}`);
  const rows: [string, ReactNode][] = [
    [
      t("detailsStatus"),
      <span className={styles.status} data-status={site.status}>
        {t(`oilStatus_${site.status}`)}
      </span>,
    ],
    [t("detailsOperator"), site.operator ?? t("unknown")],
    [t("detailsCountry"), i18n.country(site.country)],
    [
      t(site.kind === "terminal" ? "oilCapacityStored" : "oilCapacityProcessed"),
      <>
        {capacity ?? t("oilUnknown")}
        {group && (
          <span className={styles.aside}>
            {t("oilShared", {
              name: group.name,
              count: i18n.number(doc.sites.filter((each) => each.group === group.id).length),
            })}
          </span>
        )}
      </>,
    ],
  ];

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true">
          <Cylinder size={18} strokeWidth={1.75} />
        </span>
        <div className={styles.titles}>
          <p className={styles.kind}>{t(`oilKind_${site.kind}`)}</p>
          <h2 ref={headingRef} tabIndex={-1} aria-live="polite">
            {site.name}
          </h2>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("detailsClose")}>
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>
      <dl className={styles.rows}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className={styles.muted}>{note}</p>}
      {site.kind === "terminal" && <p className={styles.muted}>{t("oilNoLevels")}</p>}
      <p className={styles.source}>
        <Source href={site.source}>{t("detailsPublishedSource")}</Source>
        {capacitySource && capacitySource !== site.source && (
          <Source href={capacitySource}>{t("oilCapacitySource")}</Source>
        )}
        {osm && <Source href={osm}>{t("oilOsm")}</Source>}
        <span>{t("detailsChecked", { date: i18n.date(site.checked) })}</span>
      </p>
    </div>
  );
}
