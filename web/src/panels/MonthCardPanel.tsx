/**
 * The monthly card "Croatia's energy in figures" inside the pictures dialog (plan „Dijeljenje za novinare”,
 * step 1): a month to pick, the picture the build wrote for that month's report (share/monthCard.ts), its
 * figures as sentences, and the ways to pass it on (save, copy the words, cite, open the report).
 *
 * Loaded only when this kind of picture is asked for: it brings the reports' own functions, which the map does
 * not otherwise need.
 */
import { Copy, Download, FileText, Quote } from "lucide-react";
import { useMemo, useState } from "react";

import type { Periods } from "../data/energy";
import type { PriceMonths } from "../data/priceMonths";
import { useI18n } from "../i18n";
import { periodRows, type PeriodRow } from "../seo/energyPages";
import { citations } from "../share/cite";
import { cardMonths, monthCard } from "../share/monthCard";
import { periodName } from "../share/sourcesText";
import styles from "./DayCardDialog.module.css";

/** where every figure of the card comes from */
const CARD_SOURCES = ["ENTSO-E Transparency Platform"] as const;

interface ViewProps {
  /** Croatia's months, by "2026-11" */
  rows: ReadonlyMap<string, PeriodRow>;
  prices: PriceMonths | null;
  /** when the totals were last updated, for the citation */
  updatedAt: string | null;
  now: Date;
  /** the month to open on; absent or without a card: the newest */
  month?: string | null;
}

export function MonthCardView({ rows, prices, updatedAt, now, month = null }: ViewProps) {
  const i18n = useI18n();
  const { t, lang } = i18n;
  const months = useMemo(() => cardMonths(rows, prices), [rows, prices]);
  const [chosen, setChosen] = useState(month);
  const [citing, setCiting] = useState(false);
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  // the month whose picture did not load: said once, until another month is picked
  const [missing, setMissing] = useState<string | null>(null);
  const current = chosen !== null && months.includes(chosen) ? chosen : (months[0] ?? null);
  const card = current === null ? null : monthCard(rows, prices, current, lang);
  if (!card) {
    return (
      <p className={styles.note} role="status">
        {t("monthCardNone")}
      </p>
    );
  }
  const title = `${card.heading}: ${card.period}`;
  const cite = citations({
    lang,
    site: t("appName"),
    title,
    url: new URL(card.report, window.location.origin).toString(),
    sources: CARD_SOURCES,
    dataDate: updatedAt,
    accessed: now,
  });
  const words = [
    title,
    ...card.lines,
    cite.text,
    new URL(card.report, window.location.origin).toString(),
  ].join("\n");
  const copy = (): void => {
    navigator.clipboard.writeText(words).then(
      () => {
        setCopied("yes");
      },
      (error: unknown) => {
        console.error("[share] the card's words could not be copied", error);
        setCopied("failed");
      },
    );
  };
  const gone = missing === card.month;
  return (
    <>
      <label className={styles.country}>
        {t("monthCardMonth")}
        <select
          name="picture-month"
          value={card.month}
          onChange={(event) => {
            setChosen(event.currentTarget.value);
            setCopied("no");
          }}
        >
          {months.map((each) => (
            <option key={each} value={each}>
              {periodName({ unit: "month", period: each }, i18n)}
            </option>
          ))}
        </select>
      </label>
      {gone ? (
        <p className={styles.note} role="alert">
          {t("monthCardMissing")}
        </p>
      ) : (
        <img
          key={card.image}
          className={styles.cardImage}
          src={card.image}
          width={1200}
          height={630}
          alt={`${title}. ${card.lines.join(" ")}`}
          onError={() => {
            setMissing(card.month);
          }}
        />
      )}
      <ul className={styles.cardLines}>
        {card.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className={styles.cardActions}>
        {!gone && (
          <a className={styles.save} href={card.image} download={card.fileName}>
            <Download size={16} strokeWidth={1.75} aria-hidden="true" />
            {t("dayCardDownload")}
          </a>
        )}
        <button type="button" className={styles.action} onClick={copy}>
          <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("monthCardCopy")}
        </button>
        <button
          type="button"
          className={styles.action}
          aria-expanded={citing}
          onClick={() => {
            setCiting(!citing);
          }}
        >
          <Quote size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("chartCite")}
        </button>
        <a className={styles.action} href={card.report}>
          <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("monthCardReport")}
        </a>
      </div>
      {copied === "yes" && (
        <p className={styles.note} role="status">
          {t("citeCopied")}
        </p>
      )}
      {copied === "failed" && (
        <>
          <p className={styles.note} role="alert">
            {t("chartCopyFailed")}
          </p>
          <pre className={styles.cite}>{words}</pre>
        </>
      )}
      {citing && (
        <dl className={styles.cite}>
          <dt>{t("citeText")}</dt>
          <dd>{cite.text}</dd>
          <dt>{t("citeApa")}</dt>
          <dd>{cite.apa}</dd>
        </dl>
      )}
      <p className={styles.note}>{t("dayCardFree")}</p>
    </>
  );
}

interface Props extends Omit<ViewProps, "rows"> {
  periods: Periods;
}

/** The card from the totals the dialog has read: Croatia's months of them. */
export default function MonthCardPanel({ periods, ...rest }: Props) {
  const rows = useMemo(
    () => new Map((periodRows(periods, "HR", "month") ?? []).map((row) => [row.period, row])),
    [periods],
  );
  return <MonthCardView rows={rows} {...rest} />;
}
