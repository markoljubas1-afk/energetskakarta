import {
  ChartColumnStacked,
  FileText,
  GitCompareArrows,
  GraduationCap,
  UserRound,
  Info,
  Globe,
  Map as MapIcon,
  Moon,
  Sun,
  Wind,
} from "lucide-react";

import { useMediaQuery } from "../app/useMediaQuery";
import { useI18n } from "../i18n";
import { PATHS } from "../seo/pages";
import type { Theme } from "../map/palette";
import type { Page } from "../state/url";
import styles from "./Header.module.css";

interface Props {
  theme: Theme;
  page: Page;
  /** the pages this build has, in order: the air page only with the air feature (App.tsx asks) */
  pages: readonly Page[];
  onPage: (page: Page) => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  children: React.ReactNode;
}

const PAGE_ICONS = {
  map: MapIcon,
  energy: ChartColumnStacked,
  compare: GitCompareArrows,
  air: Wind,
} as const;
const PAGE_LABELS = { map: "pageMap", energy: "pageEnergy", compare: "pageCompare", air: "pageAir" } as const;
/**
 * On a phone the row has room for two buttons, the map and the charts. Off the map there is no search, and its
 * row holds the chart pages by name instead, so each is one tap from the others.
 */
const PHONE = "(max-width: 480px)";
const PHONE_ROW: ReadonlySet<Page> = new Set(["map", "energy"]);

export function Header({ theme, page, pages, onPage, onToggleTheme, onToggleLang, children }: Props) {
  const { t, lang } = useI18n();
  const phone = useMediaQuery(PHONE);
  const inRow = phone ? pages.filter((option) => PHONE_ROW.has(option)) : pages;
  const charts = phone && page !== "map" ? pages.filter((option) => option !== "map") : [];
  return (
    <header className={styles.header}>
      <a className={styles.skip} href="#map">
        {t("skipToMap")}
      </a>
      {/* The name as the intro writes it, and what it is in small letters (decision 2026-11-16). */}
      <div className={styles.brand}>
        {/* the page's one h1 (Faza 57): every panel heading below it is an h2 or h3 */}
        <h1 aria-label={t("appName")}>
          Grid<span>Atlas</span>
        </h1>
        <span className={styles.tagline}>{t("appTagline")}</span>
      </div>
      {/* on the map the search arrives with the data: its row is held from the start, so the page below does
          not jump down when it does (measured on a phone, 22 December 2026: 44 px, a shift of 0.05) */}
      <div className={styles.search} {...(page === "map" ? { "data-reserve": "" } : {})}>
        {page === "map" ? children : null}
      </div>
      <div className={styles.pages} role="group" aria-label={t("pageLabel")}>
        {inRow.map((option) => {
          const Icon = PAGE_ICONS[option];
          return (
            <button
              key={option}
              type="button"
              aria-pressed={page === option}
              // the words are hidden on narrow windows: a mouse still gets them (Faza 57)
              title={t(PAGE_LABELS[option])}
              onClick={() => {
                onPage(option);
              }}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className={styles.pageLabel}>{t(PAGE_LABELS[option])}</span>
            </button>
          );
        })}
      </div>
      {charts.length > 1 && (
        <div className={styles.charts} role="group" aria-label={t("pageCharts")}>
          {charts.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={page === option}
              onClick={() => {
                onPage(option);
              }}
            >
              {t(PAGE_LABELS[option])}
            </button>
          ))}
        </div>
      )}
      <div className={styles.actions}>
        <a className={styles.textButton} href={PATHS[lang].learn} title={t("learnLink")}>
          <GraduationCap size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.buttonLabel}>{t("learnLink")}</span>
        </a>
        {/* who is behind the site comes before the reports (owner, 2026-11-25) */}
        <a
          className={`${styles.textButton} ${styles.optional}`}
          href={PATHS[lang].author}
          aria-label={t("authorTitle")}
          title={t("authorTitle")}
        >
          <UserRound size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.buttonLabel}>{t("authorLink")}</span>
        </a>
        {/* the monthly reports exist wherever generation data is published, as on the live site */}
        <a
          className={`${styles.textButton} ${styles.optional}`}
          href={PATHS[lang].reports}
          title={t("reportsLink")}
        >
          <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.buttonLabel}>{t("reportsLink")}</span>
        </a>
        <a className={styles.textButton} href={PATHS[lang].about} title={t("aboutLink")}>
          <Info size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.buttonLabel}>{t("aboutLink")}</span>
        </a>
        <button
          type="button"
          className={styles.textButton}
          onClick={onToggleLang}
          aria-label={t("languageToggleLabel")}
          title={t("languageToggleLabel")}
        >
          <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.buttonLabel}>{t("languageToggle")}</span>
        </button>
        <button
          type="button"
          className={styles.iconButton}
          onClick={onToggleTheme}
          aria-label={t("themeToggle")}
          title={t("themeToggle")}
        >
          {theme === "dark" ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}
        </button>
      </div>
    </header>
  );
}
