/**
 * The "Usporedbe" page (Faza 49): the visitor picks a country, a month, two years or a period, and gets
 * the comparison as a chart and a table, each with the share menu every chart of the site has (a link that
 * opens the same comparison, a picture, the numbers as CSV, a citation). The figures are the monthly
 * reports' own (compare.ts); the monthly reports link here, and this page links back to them.
 */
import { Copy } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { loadChunk } from "../app/chunks";
import { useAsync } from "../app/useAsync";
import { assetUrl, DataError } from "../data/current";
import {
  ALL,
  EnergyPointerSchema,
  PeriodsSchema,
  type Area,
  type EnergyPointer,
  type Periods,
} from "../data/energy";
import { PRICE_MONTHS_KEY, PriceMonthsSchema, type PriceMonths } from "../data/priceMonths";
import { KRSKO_HOST, KRSKO_PARTNER, krskoHalfOfPeriod, krskoPictureNote } from "../data/krsko";
import { isOneOf, type Technology } from "../domain";
import { useI18n, type I18n } from "../i18n";
import { PALETTES, type Theme } from "../map/palette";
import { ChartShare } from "../share/ChartShare";
import type { Table } from "../share/csv";
import { PATHS } from "../seo/pages";
import { REPORTS_FROM } from "../seo/report";
import { mapLink } from "../seo/site";
import {
  ENERGY_AREAS,
  ENERGY_UNITS,
  type AppState,
  type CompareState,
  type DuelState,
  type EnergyUnit,
} from "../state/url";
import styles from "../energy/EnergyView.module.css";
import {
  areaRows,
  change,
  countriesSide,
  monthNames,
  monthSpan,
  countryPeriods,
  foldSources,
  krskoOfRows,
  krskoOverMonths,
  monthAcrossYears,
  resolveChoice,
  sourceChange,
  rowIntensity,
  sameChoice,
  yearAgainstYear,
  yearsOf,
  type FoldedSources,
  type PeriodRow,
} from "./compare";
import { countriesFinding, monthFinding, monthPair, yearsFinding, type Tile } from "./compareFindings";
import { periodName as longPeriod } from "../share/sourcesText";
import { pictureTheme } from "../share/download";
import own from "./CompareView.module.css";
import { duelHeadline, duelKrsko, duelSides, duelTable, opponents, resolveDuel } from "./duel";
import { DuelCard } from "./DuelCard";
import { paintDuel } from "./duelPicture";

let chartsModule: Promise<typeof import("../energy/charts")> | null = null;
const loadCharts = (): Promise<typeof import("../energy/charts")> =>
  (chartsModule ??= loadChunk(() => import("../energy/charts")));
const Stacked = lazy(() => loadCharts().then((m) => ({ default: m.StackedChart })));

const SOURCE = "ENTSO-E Transparency Platform";
/** canvas pixels per CSS pixel of the duel's picture */
const PICTURE_SCALE = 2;
/** how long the duel's slider must rest before its month goes into the address */
const ADDRESS_REST_MS = 250;
/** the country the map is about: its column stands out among the countries side by side */
const HOME = "HR";

interface Props {
  dataBaseUrl: URL;
  compare: CompareState;
  setState: (update: (state: AppState) => AppState) => void;
  theme: Theme;
}

type Loaded =
  { kind: "none" } | { kind: "ready"; pointer: EnergyPointer; periods: Periods; prices: PriceMonths | null };

async function fetchParsed<T>(
  url: string,
  parse: (value: unknown) => T,
  signal: AbortSignal,
): Promise<T | null> {
  const response = await fetch(url, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new DataError(`${url} returned HTTP ${String(response.status)}`);
  return parse(await response.json());
}

async function load(base: URL, signal: AbortSignal): Promise<Loaded> {
  const fresh = `?t=${String(Math.floor(Date.now() / 60_000))}`;
  const pointer = await fetchParsed(
    `${assetUrl(base, "energy/current.json")}${fresh}`,
    (value) => EnergyPointerSchema.parse(value),
    signal,
  );
  if (!pointer) return { kind: "none" };
  const [periods, prices] = await Promise.all([
    fetchParsed(assetUrl(base, pointer.periods.key), (value) => PeriodsSchema.parse(value), signal),
    // the prices are a column of the countries card; without them the card simply has no such column
    fetchParsed(
      `${assetUrl(base, PRICE_MONTHS_KEY)}${fresh}`,
      (value) => PriceMonthsSchema.parse(value),
      signal,
    ),
  ]);
  if (!periods) throw new DataError("the energy pointer names a periods file that is not there");
  return { kind: "ready", pointer, periods, prices };
}

export function CompareView({ dataBaseUrl, compare, setState, theme }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const [loaded, retry] = useAsync(`compare:${dataBaseUrl.href}`, (signal) => load(dataBaseUrl, signal));
  const update = (patch: Partial<CompareState>): void => {
    setState((s) => ({ ...s, compare: { ...s.compare, ...patch } }));
  };

  let body: ReactNode;
  if (!loaded || loaded.status === "loading") {
    body = (
      <p className={styles.muted} role="status">
        {t("loadingData")}
      </p>
    );
  } else if (loaded.status === "error") {
    body = (
      <p className={styles.muted} role="alert">
        {t("energyFailed")}{" "}
        <button type="button" className={styles.link} onClick={retry}>
          {t("retry")}
        </button>
      </p>
    );
  } else if (loaded.value.kind === "none") {
    body = <p className={styles.empty}>{t("energyNoData")}</p>;
  } else {
    body = <Content {...loaded.value} compare={compare} update={update} theme={theme} />;
  }

  return (
    <div className={styles.view} data-compare>
      <header className={styles.header}>
        <h2>{t("compareTitle")}</h2>
        <p className={styles.intro}>{t("compareIntro")}</p>
        <p className={own.links}>
          <a href={PATHS[i18n.lang].compare}>{t("comparePageLink")}</a>
          <a href={PATHS[i18n.lang].reports}>{t("compareReportsLink")}</a>
          <a href={mapLink(i18n.lang, { p: "energy" })}>{t("compareEnergyLink")}</a>
        </p>
      </header>
      {body}
    </div>
  );
}

interface Kit {
  dataDate: string;
  sourceLine: string;
  ink: string;
  grid: string;
  colors: Record<Technology, string>;
  names: string[];
}

function Content(props: {
  pointer: EnergyPointer;
  periods: Periods;
  prices: PriceMonths | null;
  compare: CompareState;
  update: (patch: Partial<CompareState>) => void;
  theme: Theme;
}) {
  const { pointer, periods, prices, compare, update, theme } = props;
  const i18n = useI18n();
  const { t } = i18n;
  const kit: Kit = {
    dataDate: pointer.updatedAt,
    sourceLine: t("chartSourceLine", {
      source: SOURCE,
      date: i18n.date(pointer.updatedAt),
      site: window.location.host,
    }),
    ink: theme === "dark" ? "#E4E8EC" : "#1E262E",
    grid: theme === "dark" ? "rgba(163,174,184,0.18)" : "rgba(94,106,117,0.16)",
    colors: PALETTES[theme].technology,
    names: monthNames(i18n),
  };
  const available = ENERGY_AREAS.filter((a) => a === ALL || a in periods.countries);
  const area = available.includes(compare.area) ? compare.area : (available[0] ?? ALL);
  const nameOf = (each: Area): string => (each === ALL ? t("energyRegion") : i18n.country(each));
  const areaName = nameOf(area);
  const monthRows = areaRows(periods, area, "month") ?? [];
  const options = countryPeriods(periods, compare.unit);
  const shown = resolveChoice(compare, monthRows, options);
  // what is shown goes into the address (replaced, not added to the history), so the link a card shares
  // and the citation it gives hold the figures on screen, not "the latest" of whenever they are opened
  // the slider's month while it moves: the address is written once it rests, because browsers refuse an address
  // that changes a hundred times in half a minute (Safari throws)
  const [sliding, setSliding] = useState<string | null>(null);
  const { duel, shown: resolved } = resolveDuel(periods, area, available, compare.duel);
  const duelShown: DuelState = { ...resolved, period: sliding ?? resolved.period };
  useEffect(() => {
    if (sliding === null) return;
    const timer = window.setTimeout(() => {
      update({ duel: { ...duelShown, period: sliding } });
      setSliding(null);
    }, ADDRESS_REST_MS);
    return () => {
      window.clearTimeout(timer);
    };
  });
  const updateDuel = (patch: Partial<DuelState>): void => {
    if (patch.period) {
      setSliding(patch.period);
      return;
    }
    setSliding(null);
    update({ duel: { ...duelShown, ...patch } });
  };
  const duelMonth = duelShown.period;
  const duelNote = duel && duelMonth !== null ? duelKrsko(periods, duel, duelMonth, i18n) : null;
  useEffect(() => {
    const same = resolved.vs === compare.duel.vs && resolved.period === compare.duel.period;
    if (!same || !sameChoice(shown, compare)) update({ ...shown, duel: resolved });
  });

  return (
    <>
      <DuelCard
        duel={duel}
        shown={duelShown}
        others={opponents(periods, area, available)}
        nameOf={nameOf}
        colors={kit.colors}
        onChange={updateDuel}
        note={duelNote}
        areaSelect={
          <label>
            <span>{t("energyArea")}</span>
            <select
              name="compare-area"
              value={area}
              onChange={(event) => {
                const value = event.target.value;
                if (isOneOf(ENERGY_AREAS, value)) update({ area: value });
              }}
            >
              {available.map((code) => (
                <option key={code} value={code}>
                  {nameOf(code)}
                </option>
              ))}
            </select>
          </label>
        }
        actions={
          duel &&
          duelMonth !== null && (
            <ChartShare
              title={t("duelTitle")}
              subtitle={`${duelSides(duel, duelMonth, i18n).join(" · ")} · ${longPeriod({ unit: "month", period: duelMonth }, i18n)}`}
              anchor="duel"
              sources={[SOURCE]}
              dataDate={kit.dataDate}
              sourceLine={kit.sourceLine}
              table={() => duelTable(duel, duelMonth, i18n)}
              note={duelNote}
              finding={duelHeadline(duel, duelMonth, i18n)}
              canvas={() =>
                paintDuel(
                  duel,
                  duelMonth,
                  duelShown.measure,
                  i18n,
                  theme,
                  pictureTheme(document.documentElement),
                  PICTURE_SCALE,
                )
              }
              canvasScale={PICTURE_SCALE}
            />
          )
        }
      />
      <p className={styles.muted}>{t("energySource", { date: i18n.date(pointer.updatedAt) })}</p>
      <MonthCard
        rows={monthRows}
        month={shown.month ?? 1}
        update={update}
        areaName={areaName}
        kit={kit}
        periods={periods}
        area={area}
      />
      <YearsCard
        rows={monthRows}
        chosen={shown.years}
        update={update}
        areaName={areaName}
        kit={kit}
        periods={periods}
        area={area}
      />
      <CountriesCard
        periods={periods}
        prices={prices}
        unit={compare.unit}
        options={options}
        period={shown.period}
        update={update}
        kit={kit}
      />
    </>
  );
}

/** A card with the site's share menu; its link is the page's own address, which holds every choice. */
function Card(props: {
  id: string;
  title: string;
  subtitle: string;
  controls: ReactNode;
  table: () => Table;
  kit: Kit;
  /** Croatia's half of Krško, for Croatia and Slovenia: under the card and on its picture */
  note?: string | null;
  /** what the comparison found (compareFindings.ts): a sentence to copy and, where two periods are compared, tiles */
  finding?: { sentence: string; tiles?: readonly Tile[] } | null;
  children: ReactNode;
}) {
  const { id, title, subtitle, controls, table, kit, note = null, finding = null, children } = props;
  const ref = useRef<HTMLElement>(null);
  return (
    <section id={id} ref={ref} className={styles.card} aria-label={title}>
      <div className={styles.cardHead}>
        <h3>{title}</h3>
      </div>
      <div className={own.controls}>{controls}</div>
      {finding && <Found sentence={finding.sentence} tiles={finding.tiles ?? []} />}
      {/* passing the comparison on is what the card is for: the options stand in the card, not behind a menu,
          and the picture carries the finding and its tiles */}
      <ChartShare
        layout="row"
        title={title}
        subtitle={subtitle}
        anchor={id}
        sources={[SOURCE]}
        dataDate={kit.dataDate}
        sourceLine={kit.sourceLine}
        table={table}
        note={note}
        finding={finding?.sentence ?? null}
        {...(finding?.tiles ? { tiles: finding.tiles } : {})}
        canvas={() => ref.current?.querySelector("canvas") ?? null}
      />
      {children}
      {note !== null && <p className={own.note}>{note}</p>}
      <p className={styles.cardSource}>{kit.sourceLine}</p>
    </section>
  );
}

/**
 * A comparison's finding above its chart: the sentence, a button that copies it, and the tiles. A tile's
 * direction is said by its sign and its words; the colour only repeats it.
 */
function Found({ sentence, tiles }: { sentence: string; tiles: readonly Tile[] }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const copy = (): void => {
    navigator.clipboard.writeText(sentence).then(
      () => {
        setCopied("yes");
      },
      (error: unknown) => {
        console.error("[share] the finding could not be copied", error);
        setCopied("failed");
      },
    );
  };
  return (
    <div className={own.finding}>
      <p className={own.said}>{sentence}</p>
      <button type="button" className={own.copy} onClick={copy}>
        <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
        {t("compareFindingCopy")}
      </button>
      {copied !== "no" && (
        <span className={own.copied} role="status">
          {t(copied === "yes" ? "citeCopied" : "chartCopyFailed")}
        </span>
      )}
      {tiles.length > 0 && (
        <ul className={own.tiles} aria-label={t("compareTiles")}>
          {tiles.map((tile) => (
            <li key={tile.label} data-tone={tile.tone}>
              <span className={own.tileLabel}>{tile.label}</span>
              <strong>{tile.headline}</strong>
              {tile.detail !== "" && <span className={own.tileDetail}>{tile.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const krskoArea = (area: string): boolean => area === KRSKO_PARTNER || area === KRSKO_HOST;

/**
 * Croatia's half of Krško under a comparison of Croatia or Slovenia: the sentence, then the half in each
 * period compared that Slovenia reported in full; null for any other area.
 */
function krskoText(i18n: I18n, area: string, figures: readonly [string, number | null][]): string | null {
  const sentence = krskoPictureNote(i18n, area, null, null);
  if (sentence === null) return null;
  const known = figures.flatMap(([label, mwh]) => (mwh === null ? [] : [`${label}: ${i18n.energy(mwh)}`]));
  return known.length === 0
    ? sentence
    : `${sentence} ${i18n.t("compareKrskoFigures", { list: known.join(" · ") })}`;
}

const techsOf = (rows: readonly PeriodRow[]): Technology[] => {
  const totals = new Map<Technology, number>();
  for (const row of rows) {
    for (const [tech, value] of Object.entries(row.byTech) as [Technology, number][]) {
      totals.set(tech, (totals.get(tech) ?? 0) + value);
    }
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([tech]) => tech);
};

/**
 * What a chart stacks: the largest sources under their names and colours, the small ones as one grey series
 * (compare.ts `foldSources`), and the tooltip lines that say which sources that series is made of in a column.
 */
function stackOf(
  folded: FoldedSources,
  i18n: I18n,
  kit: Kit,
  format: (value: number) => string,
): {
  bars: { label: string; color: string; values: (number | null)[]; hatched?: boolean }[];
  rest: (index: number) => string | null;
} {
  const bars = folded.shown.map((each) => ({
    label: i18n.technology(each.tech),
    color: kit.colors[each.tech],
    values: [...each.values],
  }));
  const group = folded.rest;
  if (!group) return { bars, rest: () => null };
  const label = i18n.t("compareOtherSources");
  return {
    // striped: the group is told from a single grey source (coal) by more than its shade
    bars: [...bars, { label, color: kit.colors.other, values: group.values, hatched: true }],
    // only what this column has, largest first; a trace that would read as nothing ("0 %") is left out
    rest: (index) => {
      const present = group.sources
        .map((each) => ({ tech: each.tech, value: each.values[index] ?? 0 }))
        .filter((each) => each.value > 0 && format(each.value) !== format(0))
        .sort((a, b) => b.value - a.value);
      if (present.length === 0) return null;
      return [
        `${label}:`,
        ...present.map((each) => `${i18n.technology(each.tech)}: ${format(each.value)}`),
      ].join("\n");
    },
  };
}

/** The lines under a tooltip: those that are there, one per line; null when there is none. */
const noteLines = (...lines: (string | null)[]): string | null =>
  lines.filter((line) => line !== null && line !== "").join("\n") || null;

/**
 * One choice out of a few (a month, a year) as a row of buttons: every option is seen and one tap chooses,
 * where a menu hid them behind two. The group is named by its label; the chosen button says so (`aria-pressed`).
 * A button may show a short text and carry the full one as its name (`name`).
 */
function Choices<T extends string | number>(props: {
  label: string;
  options: readonly { value: T; text: string; name?: string }[];
  value: T | null;
  onPick: (value: T) => void;
  /** twelve months: a fixed grid, so they wrap as two rows of six on a phone, not as a ragged line */
  months?: boolean;
}) {
  const { label, options, value, onPick, months = false } = props;
  return (
    <div className={own.choice}>
      <span>{label}</span>
      <div className={months ? `${own.buttons} ${own.months}` : own.buttons} role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            {...(option.name === undefined ? {} : { "aria-label": option.name, title: option.name })}
            onClick={() => {
              onPick(option.value);
            }}
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** `names`: the columns carry names, not years; on a phone they stand on end and need room of their own */
function Chart(props: { children: ReactNode; names?: boolean }) {
  const { t } = useI18n();
  return (
    <div className={props.names ? `${styles.chart} ${own.named}` : styles.chart}>
      <Suspense fallback={<p className={styles.muted}>{t("loadingData")}</p>}>{props.children}</Suspense>
    </div>
  );
}

// ---------------------------------------------------------------- one month across the years

function MonthCard(props: {
  rows: PeriodRow[];
  month: number;
  update: (patch: Partial<CompareState>) => void;
  areaName: string;
  kit: Kit;
  periods: Periods;
  area: string;
}) {
  const { rows, month, update, areaName, kit, periods, area } = props;
  const i18n = useI18n();
  const { t } = i18n;
  const years = monthAcrossYears(rows, month);
  const halves = krskoArea(area) ? krskoOfRows(periods, years, "month") : null;
  const note = krskoText(
    i18n,
    area,
    years.map((row, index) => [row.period.slice(0, 4), halves?.[index] ?? null]),
  );
  const techs = techsOf(years);
  const stack = stackOf(
    foldSources(techs.map((tech) => ({ tech, values: years.map((row) => row.byTech[tech] ?? null) }))),
    i18n,
    kit,
    i18n.energy,
  );
  const scale = i18n.energyScale(Math.max(0, ...years.flatMap((row) => [row.total ?? 0, row.load ?? 0])));
  // the two years the finding compares stand out among the columns
  const compared = monthPair(years);
  const marked = compared
    ? [compared.before, compared.newest].flatMap((row) => (row ? [years.indexOf(row)] : []))
    : [];
  const monthName = kit.names[month - 1] ?? "";
  const table = (): Table => ({
    header: [
      t("energyPeriod"),
      ...techs.map((tech) => i18n.technology(tech)),
      t("energyTotal"),
      t("compareRenewable"),
      t("energyComplete"),
      ...(halves ? [t(area === KRSKO_PARTNER ? "energyKrskoRowHr" : "energyKrskoRowSi")] : []),
    ],
    rows: years.map((row, index) => [
      row.period,
      ...techs.map((tech) => row.byTech[tech] ?? null),
      row.total,
      row.share,
      row.coverage,
      ...(halves ? [halves[index] ?? null] : []),
    ]),
  });
  return (
    <Card
      id="month"
      title={t("compareMonthTitle")}
      subtitle={`${monthName} · ${areaName}`}
      table={table}
      kit={kit}
      note={note}
      finding={monthFinding(years, areaName, i18n)}
      controls={
        <Choices
          label={t("compareMonth")}
          months
          options={kit.names.map((name, index) => ({
            value: index + 1,
            text: i18n.months[index] ?? name,
            name,
          }))}
          value={month}
          onPick={(value) => {
            update({ month: value });
          }}
        />
      }
    >
      {years.length === 0 ? (
        <p className={styles.muted}>{t("compareMonthEmpty")}</p>
      ) : (
        <>
          <Chart>
            <Stacked
              labels={years.map((row) => row.period.slice(0, 4))}
              bars={stack.bars}
              line={{ label: t("energyLoad"), color: kit.ink, values: years.map((row) => row.load) }}
              coverage={years.map((row) => (row.complete ? 1 : row.coverage))}
              note={(index) => {
                const row = years[index];
                if (!row) return null;
                const share =
                  row.share === null ? "" : t("compareRenewableIs", { share: i18n.percent(row.share) });
                return noteLines(
                  share,
                  row.complete ? null : t("energyIncomplete", { share: i18n.number(row.coverage * 100) }),
                  stack.rest(index),
                );
              }}
              description={t("compareMonthDescription", { month: monthName, area: areaName })}
              format={i18n.energy}
              tickFormat={scale.tick}
              axisTitle={scale.unit}
              marked={marked}
              everyLabel
              ink={kit.ink}
              grid={kit.grid}
            />
          </Chart>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t("energyPeriod")}</th>
                  <th scope="col">{t("energyTotal")}</th>
                  <th scope="col">{t("compareRenewable")}</th>
                  <th scope="col">{t("compareCo2")}</th>
                </tr>
              </thead>
              <tbody>
                {[...years].reverse().map((row) => (
                  <tr key={row.period} data-incomplete={!row.complete || undefined}>
                    <th scope="row">
                      {row.period.slice(0, 4)}
                      {!row.complete && <span className={own.flag}> {t("compareIncomplete")}</span>}
                    </th>
                    <td>{row.total === null ? t("energyNoValue") : i18n.energy(row.total)}</td>
                    <td>{row.share === null ? t("energyNoValue") : i18n.percent(row.share)}</td>
                    <td>{co2Text(row, i18n)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}

/** g CO₂/kWh, calculated as the reports calculate it (seo/report.ts `rowIntensity`). */
function co2Text(row: PeriodRow, i18n: I18n): string {
  const value = rowIntensity(row);
  return value === null ? i18n.t("energyNoValue") : i18n.number(Math.round(value));
}

// ---------------------------------------------------------------- one year against another

function YearsCard(props: {
  rows: PeriodRow[];
  chosen: readonly [string, string] | null;
  update: (patch: Partial<CompareState>) => void;
  areaName: string;
  kit: Kit;
  periods: Periods;
  area: string;
}) {
  const { rows, chosen, update, areaName, kit, periods, area } = props;
  const i18n = useI18n();
  const { t } = i18n;
  const years = yearsOf(rows);
  const pair = chosen ? yearAgainstYear(rows, chosen[0], chosen[1]) : null;
  // over the same months as the comparison itself
  const halves =
    pair && krskoArea(area)
      ? { a: krskoOverMonths(periods, pair.a, pair.months), b: krskoOverMonths(periods, pair.b, pair.months) }
      : null;
  const note = pair
    ? krskoText(i18n, area, [
        [pair.a, halves?.a ?? null],
        [pair.b, halves?.b ?? null],
      ])
    : null;
  const span = pair ? monthSpan(pair.months, kit.names, t("compareAnd")) : null;
  const spanText =
    span === null || span.kind === "all"
      ? ""
      : span.kind === "but"
        ? t("compareAllBut", { months: span.text })
        : span.text;
  const signed = (value: number, text: string): string =>
    value > 0 ? `+${text}` : value < 0 ? `−${text}` : text;
  const base = pair?.total.a ?? 0;
  const changeText = (a: number, b: number): string => {
    const { value, unit } = sourceChange(a, b, base);
    const size = Math.abs(value);
    return signed(value, unit === "share" ? i18n.percent(size) : i18n.energy(size));
  };
  const smallBase = pair?.rows.some((row) => sourceChange(row.a, row.b, base).unit === "energy") ?? false;
  const table = (): Table => ({
    header: [
      t("energyCompareSource"),
      chosen?.[0] ?? "",
      chosen?.[1] ?? "",
      t("compareChange"),
      t("compareChangeShare"),
    ],
    rows: pair
      ? [
          ...pair.rows.map((row) => [
            i18n.technology(row.tech),
            row.a,
            row.b,
            row.b - row.a,
            change(row.a, row.b),
          ]),
          [
            t("energyTotal"),
            pair.total.a,
            pair.total.b,
            pair.total.b - pair.total.a,
            change(pair.total.a, pair.total.b),
          ],
          ...(halves?.a != null && halves.b !== null
            ? [
                [
                  t(area === KRSKO_PARTNER ? "energyKrskoRowHr" : "energyKrskoRowSi"),
                  halves.a,
                  halves.b,
                  halves.b - halves.a,
                  change(halves.a, halves.b),
                ],
              ]
            : []),
        ]
      : [],
  });
  const stack = stackOf(
    foldSources((pair?.rows ?? []).map((row) => ({ tech: row.tech, values: [row.a, row.b] }))),
    i18n,
    kit,
    i18n.energy,
  );
  const scale = i18n.energyScale(pair ? Math.max(pair.total.a, pair.total.b) : 0);
  const pick = (index: 0 | 1) => (
    <Choices
      label={t(index === 0 ? "compareYearA" : "compareYearB")}
      options={years.map((year) => ({ value: year, text: year }))}
      value={chosen?.[index] ?? null}
      onPick={(year) => {
        if (!chosen) return;
        const next: [string, string] = [chosen[0], chosen[1]];
        next[index] = year;
        // the same year twice compares nothing: the other one steps aside
        if (next[0] === next[1]) next[1 - index] = chosen[index];
        update({ years: [next[0], next[1]] });
      }}
    />
  );
  return (
    <Card
      id="years"
      title={t("compareYearsTitle")}
      subtitle={
        chosen ? `${chosen[0]} – ${chosen[1]}${spanText ? ` (${spanText})` : ""} · ${areaName}` : areaName
      }
      table={table}
      kit={kit}
      note={note}
      finding={pair ? yearsFinding(pair, areaName, spanText, i18n) : null}
      controls={
        years.length >= 2 ? (
          <>
            {pick(0)}
            {pick(1)}
          </>
        ) : null
      }
    >
      {!pair || !chosen ? (
        <p className={styles.muted}>{t(years.length < 2 ? "compareYearsFew" : "compareYearsEmpty")}</p>
      ) : (
        <>
          <p className={own.note}>
            {spanText ? t("compareYearsMonths", { months: spanText }) : t("compareYearsAll")}
          </p>
          <Chart>
            <Stacked
              labels={[chosen[0], chosen[1]]}
              bars={stack.bars}
              line={{
                label: t("compareRenewableEnergy"),
                color: kit.ink,
                values: [pair.renewable.a, pair.renewable.b],
              }}
              coverage={[1, 1]}
              note={stack.rest}
              description={t("compareYearsDescription", { a: chosen[0], b: chosen[1], area: areaName })}
              format={i18n.energy}
              tickFormat={scale.tick}
              axisTitle={scale.unit}
              ink={kit.ink}
              grid={kit.grid}
            />
          </Chart>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t("energyCompareSource")}</th>
                  <th scope="col">{chosen[0]}</th>
                  <th scope="col">{chosen[1]}</th>
                  <th scope="col">{t("compareChange")}</th>
                </tr>
              </thead>
              <tbody>
                {pair.rows.map((row) => (
                  <tr key={row.tech}>
                    <th scope="row">{i18n.technology(row.tech)}</th>
                    <td>{i18n.energy(row.a)}</td>
                    <td>{i18n.energy(row.b)}</td>
                    <td>{changeText(row.a, row.b)}</td>
                  </tr>
                ))}
                <tr className={own.total}>
                  <th scope="row">{t("energyTotal")}</th>
                  <td>{i18n.energy(pair.total.a)}</td>
                  <td>{i18n.energy(pair.total.b)}</td>
                  <td>{changeText(pair.total.a, pair.total.b)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {smallBase ? <p className={own.note}>{t("compareSmallBase")}</p> : null}
        </>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- the countries side by side

function CountriesCard(props: {
  periods: Periods;
  prices: PriceMonths | null;
  unit: EnergyUnit;
  options: string[];
  period: string | null;
  update: (patch: Partial<CompareState>) => void;
  kit: Kit;
}) {
  const { periods, prices, unit, options, period, update, kit } = props;
  const i18n = useI18n();
  const { t, lang } = i18n;
  const rows = useMemo(
    () => (period ? countriesSide(periods, unit, period, prices) : []),
    [periods, unit, period, prices],
  );
  const techs = techsOf(rows.map((each) => each.row));
  const withPrice = rows.some((each) => each.price !== null);
  const periodName = period ? (unit === "month" ? i18n.period(period) : period) : "";
  const percentOf = (value: number | undefined, total: number | null): number | null =>
    value === undefined || total === null || total <= 0 ? null : (value / total) * 100;
  // shares side by side: a source that leads in one country keeps its name, however small it is elsewhere
  const percent = (value: number): string => `${i18n.number(value)} %`;
  const stack = stackOf(
    foldSources(
      techs.map((tech) => ({
        tech,
        values: rows.map((each) => percentOf(each.row.byTech[tech], each.row.total)),
      })),
      "max",
    ),
    i18n,
    kit,
    percent,
  );
  const home = rows.findIndex((each) => each.code === HOME);
  const marked = home < 0 ? [] : [home];
  const table = (): Table => ({
    header: [
      t("energyArea"),
      t("energyTotal"),
      t("compareRenewable"),
      t("compareCo2"),
      ...(withPrice ? [t("comparePrice")] : []),
      ...techs.map((tech) => i18n.technology(tech)),
    ],
    rows: rows.map((each) => [
      i18n.country(each.code),
      each.row.total,
      each.row.share,
      each.intensity === null ? null : Math.round(each.intensity),
      ...(withPrice ? [each.price] : []),
      ...techs.map((tech) => each.row.byTech[tech] ?? null),
    ]),
  });
  const tableWithKrsko = (): Table => {
    const base = table();
    if (krskoMwh === null || !krskoCountry) return base;
    const label = t(krskoCountry === KRSKO_PARTNER ? "energyKrskoRowHr" : "energyKrskoRowSi");
    return { ...base, rows: [...base.rows, [label, krskoMwh, ...base.header.slice(2).map(() => null)]] };
  };
  const reportable = unit === "month" && period !== null && period >= REPORTS_FROM;
  // the period in full ("studeni 2026."), as a sentence names it; the controls keep the short form
  const said =
    period === null
      ? null
      : countriesFinding(
          rows,
          unit === "month"
            ? longPeriod({ unit: "month", period }, i18n)
            : t("compareSaidYear", { year: period }),
          i18n,
        );
  // Croatia's sentence when Croatia is among the countries, else Slovenia's; with the period's figure
  const krskoCountry = [KRSKO_PARTNER, KRSKO_HOST].find((code) => rows.some((each) => each.code === code));
  const krskoMwh = krskoCountry && period ? krskoHalfOfPeriod(periods, unit, period) : null;
  const note = krskoCountry
    ? krskoPictureNote(
        i18n,
        krskoCountry,
        krskoMwh,
        rows.find((each) => each.code === krskoCountry)?.row.load ?? null,
      )
    : null;
  return (
    <Card
      id="countries"
      title={t("compareCountriesTitle")}
      subtitle={periodName}
      table={tableWithKrsko}
      kit={kit}
      note={note}
      finding={said === null ? null : { sentence: said }}
      controls={
        <>
          <div className={styles.segmented} role="group" aria-label={t("energyUnit")}>
            {ENERGY_UNITS.map((value: EnergyUnit) => (
              <button
                key={value}
                type="button"
                aria-pressed={unit === value}
                onClick={() => {
                  update({ unit: value, period: null });
                }}
              >
                {t(value === "month" ? "compareUnitMonth" : "compareUnitYear")}
              </button>
            ))}
          </div>
          {options.length > 0 && unit === "year" && (
            <Choices
              label={t("compareUnitYear")}
              options={options.map((value) => ({ value, text: value }))}
              value={period}
              onPick={(value) => {
                update({ period: value });
              }}
            />
          )}
          {/* the months are too many for buttons (every month since 2019): they stay a menu */}
          {options.length > 0 && unit === "month" && (
            <label className={styles.select}>
              <span>{t("energyPeriod")}</span>
              <select
                name="compare-period"
                value={period ?? ""}
                onChange={(event) => {
                  update({ period: event.target.value });
                }}
              >
                {options.map((value) => (
                  <option key={value} value={value}>
                    {i18n.period(value)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      }
    >
      {rows.length === 0 || period === null ? (
        <p className={styles.muted}>{t("compareCountriesEmpty")}</p>
      ) : (
        <>
          <Chart names>
            <Stacked
              labels={rows.map((each) => i18n.country(each.code))}
              bars={stack.bars}
              line={{
                label: t("compareRenewable"),
                color: kit.ink,
                values: rows.map((each) => (each.row.share === null ? null : each.row.share * 100)),
              }}
              coverage={rows.map(() => 1)}
              note={(index) => {
                const each = rows[index];
                return noteLines(
                  each?.row.total ? `${t("energyTotal")}: ${i18n.energy(each.row.total)}` : null,
                  stack.rest(index),
                );
              }}
              description={t("compareCountriesDescription", { period: periodName })}
              format={percent}
              max={100}
              marked={marked}
              everyLabel
              ink={kit.ink}
              grid={kit.grid}
            />
          </Chart>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t("energyArea")}</th>
                  <th scope="col">{t("energyTotal")}</th>
                  <th scope="col">{t("compareRenewable")}</th>
                  <th scope="col">{t("compareCo2")}</th>
                  {withPrice && <th scope="col">{t("comparePrice")}</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((each) => (
                  <tr key={each.code}>
                    <th scope="row">{i18n.country(each.code)}</th>
                    <td>{each.row.total === null ? t("energyNoValue") : i18n.energy(each.row.total)}</td>
                    <td>{each.row.share === null ? t("energyNoValue") : i18n.percent(each.row.share)}</td>
                    <td>
                      {each.intensity === null ? t("energyNoValue") : i18n.number(Math.round(each.intensity))}
                    </td>
                    {withPrice && (
                      <td>{each.price === null ? t("energyNoValue") : i18n.number(each.price, 1)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={own.note}>
            {t("compareCo2Note")} {withPrice ? t("comparePriceNote") : ""}
          </p>
          {unit === "month" && (
            <p className={own.links}>
              {reportable && (
                <a href={PATHS[lang].report(period)}>{t("compareReport", { month: periodName })}</a>
              )}
              <a href={mapLink(lang, { pic: period })}>{t("compareMonthPicture")}</a>
            </p>
          )}
        </>
      )}
    </Card>
  );
}
