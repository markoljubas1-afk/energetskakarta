/**
 * The projections card of the energy page (plan P-2): installed capacity or generation of one technology,
 * measured years and then three scenarios to the end of the horizon, with the assumptions one click away.
 * It loads its own document; until the projections job has run (404) the card is not there.
 */
import { lazy, Suspense } from "react";

import { useAsync } from "../app/useAsync";
import {
  hasProduction,
  loadProjections,
  projectionRows,
  SCENARIO_NAMES,
  seriesFor,
  technologiesIn,
  valueIn,
  type ProjectionMeasure,
  type ProjectionRows,
  type Projections,
  type ProjectionTechnology,
} from "../data/projections";
import { useI18n, type I18n } from "../i18n";
import type { Palette } from "../map/palette";
import type { Table } from "../share/csv";
import type { EnergyState } from "../state/url";
import { Card, loadCharts, Segmented, type ShareKit } from "./Card";
import styles from "./EnergyView.module.css";

const ProjectionChart = lazy(() => loadCharts().then((m) => ({ default: m.ProjectionChart })));

interface Props {
  dataBaseUrl: URL;
  /** "ALL" or a country code: the page's area */
  area: string;
  areaName: string;
  energy: EnergyState;
  update: (patch: Partial<EnergyState>) => void;
  kit: ShareKit;
  palette: Palette;
  ink: string;
  grid: string;
}

export function ProjectionsCard(props: Props) {
  const { t } = useI18n();
  const [loaded, retry] = useAsync(`projections:${props.dataBaseUrl.href}`, (signal) =>
    loadProjections(props.dataBaseUrl, signal),
  );
  if (!loaded || loaded.status === "loading") return null;
  if (loaded.status === "error")
    return (
      <section id="projections" className={styles.card} aria-label={t("projAssumptions")}>
        <p className={styles.muted} role="alert">
          {t("projFailed")}{" "}
          <button type="button" className={styles.link} onClick={retry}>
            {t("retry")}
          </button>
        </p>
      </section>
    );
  // nothing published yet: no card
  if (loaded.value === null) return null;
  return <Loaded {...props} doc={loaded.value} />;
}

/** A value in the card's measure: MW as power, GWh as energy. */
const formatter =
  (i18n: I18n, measure: ProjectionMeasure) =>
  (value: number): string =>
    measure === "mw" ? i18n.power(value) : i18n.energy(value * 1000);

function Loaded(props: Props & { doc: Projections }) {
  const { doc, area, areaName, energy, update, kit, palette, ink, grid } = props;
  const i18n = useI18n();
  const { t } = i18n;
  const techs = technologiesIn(doc, area);
  const tech: ProjectionTechnology = techs.includes(energy.projTech)
    ? energy.projTech
    : (techs[0] ?? "solar");
  const measure: ProjectionMeasure =
    energy.projMeasure === "gwh" && hasProduction(doc, area, tech) ? "gwh" : "mw";
  const rows = projectionRows(doc, area, tech, measure);
  if (rows === null) return null;

  const format = formatter(i18n, measure);
  const [from, to] = doc.horizon;
  const techName = t(TECH_LABEL[tech]);
  const measureName = measure === "mw" ? t("projCapacity") : t("projProduction");
  const title = t("projTitle", { year: to });
  const description = t("projDescription", {
    measure: measureName,
    tech: techName,
    area: areaName,
    start: rows.start,
    year: to,
  });
  const startValue = valueIn(rows, rows.measured, rows.start);
  const pick = (column: (number | null)[]): string => {
    const value = valueIn(rows, column, to);
    return value === null ? "—" : format(value);
  };
  const summary =
    startValue === null
      ? null
      : t("projSummary", {
          tech: techName,
          // "Vjetar, sve zemlje s podacima": the region's name is mid-sentence here
          area: area === "ALL" ? areaName.charAt(0).toLocaleLowerCase() + areaName.slice(1) : areaName,
          start: rows.start,
          measured: format(startValue),
          year: to,
          base: pick(rows.base),
          low: pick(rows.conservative),
          high: pick(rows.ambitious),
        });
  // the plants' source is named without the pipeline's English gloss
  const sourceList = doc.sources.map((source) => source.name.replace(/ \(.*\)$/, ""));
  const labels = rows.years.map(String);
  const cardSources = [...new Set(sourceList.filter((name) => !name.startsWith("overrides/")))];
  // the card's own sources and the model's date, not the energy page's ENTSO-E line
  const ownKit: ShareKit = {
    ...kit,
    dataDate: doc.generatedAt,
    sourceLine: t("chartSourceLine", {
      source: cardSources.join(", "),
      date: i18n.date(doc.generatedAt),
      site: window.location.host,
    }),
  };

  return (
    <Card
      id="projections"
      title={title}
      sources={cardSources}
      actions={
        <>
          <Segmented
            label={t("projTech")}
            value={tech}
            options={techs.map((each) => ({ value: each, label: t(TECH_LABEL[each]) }))}
            onChange={(projTech) => {
              update({ projTech });
            }}
          />
          {hasProduction(doc, area, tech) && (
            <Segmented
              label={t("projMeasure")}
              value={measure}
              options={[
                { value: "mw", label: t("projCapacity") },
                { value: "gwh", label: t("projProduction") },
              ]}
              onChange={(projMeasure) => {
                update({ projMeasure });
              }}
            />
          )}
        </>
      }
      share={{ kit: ownKit, subtitle: description, table: () => projectionTable(rows, measure, i18n) }}
    >
      {summary && <p>{summary}</p>}
      {energy.show === "chart" ? (
        <div className={styles.chart}>
          <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>
            <ProjectionChart
              labels={labels}
              color={palette.technology[tech]}
              measured={{ label: t("projMeasured"), color: palette.technology[tech], values: rows.measured }}
              base={{ label: t("projBase"), color: palette.technology[tech], values: rows.base }}
              conservative={{
                label: t("projConservative"),
                color: palette.technology[tech],
                values: rows.conservative,
              }}
              ambitious={{
                label: t("projAmbitious"),
                color: palette.technology[tech],
                values: rows.ambitious,
              }}
              rangeLabel={t("projRange")}
              description={description}
              format={format}
              ink={ink}
              grid={grid}
            />
          </Suspense>
        </div>
      ) : (
        <ProjectionTable rows={rows} measure={measure} />
      )}
      <p className={styles.muted}>
        {t("projProjected", { from: rows.start + 1, start: rows.start })} {t("projNotForecast")}
        {tech !== "battery" && ` ${t("projEurostatNote")}`}
        {tech === "hydro" && ` ${t("projHydroNote")}`}
        {tech === "battery" && ` ${t("projBatteryNote")}`}
      </p>
      <details className={styles.assumptions}>
        <summary>{t("projAssumptions")}</summary>
        <p>
          {t("projAssumptionScenarios", {
            years: doc.assumptions.trendYears,
            planned: i18n.number(doc.assumptions.scenarios.ambitious[2] * 100),
            from,
          })}
        </p>
        <p>{t("projAssumptionFactor", { years: doc.assumptions.factorYears })}</p>
        <p>{t("projAssumptionStart")}</p>
        <AssumptionTable doc={doc} area={area} tech={tech} />
        <p>
          {t("projSources", {
            list: doc.sources
              .map((source) => `${source.name.replace(/ \(.*\)$/, "")} (${source.dataset})`)
              .join("; "),
            date: i18n.date(doc.generatedAt),
          })}
        </p>
      </details>
    </Card>
  );
}

/** The chart's rows as a table: the year, the measured figure and the three scenarios. */
export function projectionTable(rows: ProjectionRows, measure: ProjectionMeasure, i18n: I18n): Table {
  const unit = measure === "mw" ? "MW" : "GWh";
  const { t } = i18n;
  return {
    header: [
      t("csvYear"),
      `${t("projMeasured")} (${unit})`,
      ...SCENARIO_NAMES.map((name) => `${t(SCENARIO_LABEL[name])} (${unit})`),
    ],
    rows: rows.years.map((year, i) => [
      year,
      rows.measured[i] ?? null,
      ...SCENARIO_NAMES.map((name) => (year > rows.start ? (rows[name][i] ?? null) : null)),
    ]),
  };
}

/** The card's own short names: "Sunce, Hrvatska" reads where "Sunčana, Hrvatska" would not. */
const TECH_LABEL = {
  solar: "projTechSolar",
  wind: "projTechWind",
  hydro: "projTechHydro",
  battery: "projTechBattery",
} as const;

const SCENARIO_LABEL = {
  conservative: "projConservative",
  base: "projBase",
  ambitious: "projAmbitious",
} as const;

function ProjectionTable({ rows, measure }: { rows: ProjectionRows; measure: ProjectionMeasure }) {
  const i18n = useI18n();
  const table = projectionTable(rows, measure, i18n);
  const format = formatter(i18n, measure);
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            {table.header.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map(([year, ...cells]) => (
            <tr key={String(year)}>
              <th scope="row">{year}</th>
              {cells.map((cell, i) => (
                <td key={i}>{typeof cell === "number" ? format(cell) : "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Per country: where the series starts, its pace, its factor and its dated projects. */
function AssumptionTable({
  doc,
  area,
  tech,
}: {
  doc: Projections;
  area: string;
  tech: ProjectionTechnology;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{t("projCountry")}</th>
            <th scope="col">{t("projStart")}</th>
            <th scope="col">{t("projTrend")}</th>
            <th scope="col">{t("projFactor")}</th>
            <th scope="col">{t("projProjects")}</th>
          </tr>
        </thead>
        <tbody>
          {seriesFor(doc, area, tech).map(({ country, series }) => (
            <tr key={country}>
              <th scope="row">{i18n.country(country)}</th>
              <td>
                {i18n.power(series.measured.at(-1)?.mw ?? 0)} ({series.startYear})
              </td>
              <td>{i18n.power(series.trendMw)}</td>
              <td>{series.factor === null ? "—" : i18n.percent(series.factor)}</td>
              <td>
                {i18n.power(series.projects.constructionMw)} / {i18n.power(series.projects.plannedMw)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
