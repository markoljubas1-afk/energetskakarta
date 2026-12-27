import { Download, X } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { useAsync } from "../app/useAsync";
import { assetUrl, DataError } from "../data/current";
import { PRICE_MONTHS_KEY, PriceMonthsSchema, type PriceMonths } from "../data/priceMonths";
import { airCityName } from "../data/airCityNames";
import { balance, flowCountries, type GasFlows } from "../data/gasFlows";
import type { GeothermalStats } from "../data/geothermalStats";
import type { GasStorage } from "../data/gasStorage";
import { greenCountries } from "../data/greenShare";
import type { Live } from "../data/live";
import { solarCapitaCountries, type SolarCapita } from "../data/solarCapita";
import { SCOPE_COUNTRIES } from "../domain";
import { useI18n, type I18n } from "../i18n";
import {
  CARD_FORMATS,
  CARD_SIZES,
  dayCard,
  drawDayCard,
  type CardFormat,
  type CardText,
  type DayCard,
} from "../share/dayCard";
import { download, fileStem, pictureTheme } from "../share/download";
import { gasCard, gasCardText, gasCountries } from "../share/gasCard";
import { gasFlowCardText, gasUseCardText } from "../share/gasFlowCard";
import {
  drawGeothermalCard,
  geothermalCardSummary,
  geothermalCardText,
  geothermalCountries,
} from "../share/geothermalCard";
import { solarCapitaCard, solarCapitaCardText } from "../share/solarCapitaCard";
import { drawSourcesCard, latestDay, latestMonth, sourcesCountries } from "../share/sourcesCard";
import { loadSources, periodName, sourcesSummary, sourcesText } from "../share/sourcesText";
import { lngCountries, lngTotal, type Lng } from "../data/lngTerminals";
import { lngCardText } from "../share/lngCard";
import styles from "./DayCardDialog.module.css";

/** A city the winter air picture can be drawn for. */
export interface AirWinterPlace {
  id: string;
  name: string;
}

/** A city's winter air picture, ready to word in the reader's language. */
export interface AirWinterPicture {
  text: (i18n: I18n) => CardText;
  slug: string;
}

/**
 * Where the winter air picture's figures come from. Only a build with the air feature hands one over
 * (App.tsx, from a module it loads on demand): without it the dialog offers no such picture, and carries none
 * of its code.
 */
export interface AirWinterSource {
  places: (base: URL, signal: AbortSignal) => Promise<AirWinterPlace[]>;
  picture: (base: URL, city: string, signal: AbortSignal) => Promise<AirWinterPicture | null>;
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** today's live figures; null while they are loading or when the build has none */
  live: Live | null;
  /** gas in storage; null while loading, or when there is none: the card then has two figures */
  storage: GasStorage | null;
  /** the gas in storage is still being read: its picture says "loading" rather than "none" */
  storageWaiting?: boolean;
  /** what entered the gas system and where it went; null while loading or when there is none */
  flows?: GasFlows | null;
  flowsWaiting?: boolean;
  /** solar electricity per inhabitant by country and year; null while loading or when there is none */
  solar?: SolarCapita | null;
  solarWaiting?: boolean;
  /** geothermal electricity and heat by country and year; null while loading or when there is none */
  geothermal?: GeothermalStats | null;
  geothermalWaiting?: boolean;
  /** the LNG terminals per gas day; null while loading or when there is none */
  lng?: Lng | null;
  lngWaiting?: boolean;
  now: Date;
  /** where the daily and monthly totals behind the "sources" pictures are read from */
  dataBaseUrl: URL;
  /** the country the card opens with */
  home?: string;
  /** "2026-10": open on the sources of that month (a monthly report's link); absent: the three figures */
  month?: string | null;
  /** the picture the dialog opens on ("?pic=gas"); a month given takes precedence */
  start?: CardKind;
  /** the winter air picture's figures; absent in a build without the air feature */
  airWinter?: AirWinterSource | null;
  /** the city the winter air picture opens with (the air page's `grad=`); absent: the first one listed */
  airCity?: string | null;
}

/**
 * What the picture shows: the three figures of this moment, what the electricity of the latest complete
 * day or month was made of (Faza 41), the gas in storage on the last gas day, where the gas that
 * entered the system that day came in, how much of it was delivered to consumers (Faza 44), or a
 * year's solar electricity per inhabitant against the region (Faza 46), or what a country's LNG terminals sent
 * into the grid on their last gas day (plan "LNG", step LNG-4), or a city's last whole winter of air (Z3b,
 * step 5; only in a build with the air feature). "card" is the monthly card "Croatia's energy in figures": not
 * drawn here but shown as the picture its report carries (MonthCardPanel.tsx).
 */
export const CARD_KINDS = [
  "figures",
  "day",
  "month",
  "card",
  "gas",
  "gasflow",
  "gasuse",
  "lng",
  "solarhead",
  "geothermal",
  "airwinter",
] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** the monthly card's panel, fetched when that card is first asked for: it brings the reports' own functions */
const MonthCardPanel = lazy(() => import("./MonthCardPanel"));

/**
 * The monthly totals of the day-ahead price, for the card's price tile; null when the bucket has none. A file
 * that is there but broken is an error, as everywhere.
 */
async function loadPriceMonths(base: URL, signal: AbortSignal): Promise<PriceMonths | null> {
  const response = await fetch(assetUrl(base, PRICE_MONTHS_KEY), { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new DataError(`Price months returned HTTP ${String(response.status)}`);
  return PriceMonthsSchema.parse(await response.json());
}

/**
 * Whether every figure in a picture's words is a real one. The data is checked where it is read (a missing
 * value leaves its figure out), but the source does send gaps and oddities, and a picture is passed on and
 * cannot be taken back: anything that still reads "NaN", "undefined", "null" or "Infinity" (as "∞" too)
 * holds the whole picture back.
 */
export function presentable(summary: string): boolean {
  return !/\b(NaN|undefined|null|Infinity)\b|∞/.test(summary);
}

/** A picture ready to draw: its words for a screen reader, how it is drawn, and its file's name. */
interface Picture {
  summary: string;
  /** a sentence the picture has no room for, written under it (Croatia's half of Krško) */
  note?: string;
  draw: (ctx: CanvasRenderingContext2D, font: string, format: CardFormat) => void;
  slug: string;
}

/** What the picture says, in the reader's language. Every figure carries the time it is for. */
export function cardText(card: DayCard, i18n: I18n): CardText {
  const { t } = i18n;
  const hour = i18n.time(card.hour);
  const figures = [
    {
      value: String(Math.round(card.share * 100)),
      unit: "%",
      label: t("dayCardShare"),
      note: t("dayCardShareNote", { hour }),
    },
  ];
  if (card.price) {
    figures.push({
      value: i18n.number(card.price.average, 0),
      unit: t("unitEurMwh"),
      label: t("dayCardPrice"),
      note: t("dayCardPriceNote", { hours: card.price.hours }),
    });
  }
  if (card.storage) {
    figures.push({
      value: String(Math.round(card.storage.full)),
      unit: "%",
      label: t("dayCardStorage"),
      note:
        card.storage.facilities === 1
          ? t("dayCardStorageOne", { name: card.storage.name, date: i18n.date(card.storage.day) })
          : t("dayCardStorageMany", { count: card.storage.facilities, date: i18n.date(card.storage.day) }),
    });
  }
  return {
    title: t("dayCardTitle"),
    subtitle: `${i18n.country(card.country)} · ${i18n.date(card.hour.slice(0, 10))}`,
    figures,
    footer: t(card.storage ? "dayCardFooterGas" : "dayCardFooter"),
  };
}

/** The picture in words, for a screen reader and for the test. */
export function cardSummary(text: CardText): string {
  const figures = text.figures.map((f) => `${f.value} ${f.unit} ${f.label} (${f.note})`).join("; ");
  return `${text.title}. ${text.subtitle}: ${figures}. ${text.footer}`;
}

/** The day in three figures as a picture to save and share, in a native modal dialog. */
export function DayCardDialog(props: Props) {
  const { open, onClose, live, storage, now, dataBaseUrl, home = "HR", month = null } = props;
  const {
    storageWaiting = false,
    start = "figures",
    flows = null,
    flowsWaiting = false,
    lng = null,
    lngWaiting = false,
  } = props;
  const { geothermal = null, geothermalWaiting = false } = props;
  const { solar = null, solarWaiting = false, airWinter = null, airCity = null } = props;
  // the winter air picture is offered only where its figures can be read
  const kinds = CARD_KINDS.filter((each) => each !== "airwinter" || airWinter !== null);
  const usesSources = (each: CardKind): boolean => each === "day" || each === "month" || each === "card";
  const i18n = useI18n();
  const { t } = i18n;
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [chosen, setChosen] = useState(home);
  const [failed, setFailed] = useState(false);
  const [format, setFormat] = useState<CardFormat>("wide");
  const [kind, setKind] = useState<CardKind>(
    month !== null ? "month" : kinds.includes(start) ? start : "figures",
  );
  // the totals are read when a "sources" picture is first asked for, and kept after that
  const [wantSources, setWantSources] = useState(month !== null);
  const [sources] = useAsync(wantSources ? `sources:${dataBaseUrl.href}` : null, (signal) =>
    loadSources(dataBaseUrl, signal),
  );
  const totals = sources?.status === "ready" && sources.value.kind === "ready" ? sources.value : null;
  // the air cities, and the chosen one's winter, are read only once that picture is asked for
  const airOn = kind === "airwinter" && airWinter !== null;
  const [places] = useAsync(airOn ? `air-places:${dataBaseUrl.href}` : null, (signal) =>
    airWinter ? airWinter.places(dataBaseUrl, signal) : Promise.resolve([]),
  );
  const placeList = places?.status === "ready" ? places.value : [];
  const [chosenCity, setChosenCity] = useState(airCity);
  const city = placeList.find((each) => each.id === chosenCity)?.id ?? placeList[0]?.id ?? null;
  const [winter] = useAsync(
    airOn && city !== null ? `air-winter:${dataBaseUrl.href}:${city}` : null,
    (signal) =>
      airWinter && city !== null ? airWinter.picture(dataBaseUrl, city, signal) : Promise.resolve(null),
  );

  // the monthly card's prices, read once that card is asked for; without them it has no price tile
  const [prices] = useAsync(kind === "card" ? `card-prices:${dataBaseUrl.href}` : null, (signal) =>
    loadPriceMonths(dataBaseUrl, signal),
  );
  const countries =
    kind === "card"
      ? // the card is Croatia's alone
        []
      : kind === "figures"
        ? live
          ? greenCountries(live)
          : []
        : kind === "gas"
          ? storage
            ? gasCountries(storage, SCOPE_COUNTRIES)
            : []
          : kind === "gasflow" || kind === "gasuse"
            ? flows
              ? flowCountries(flows, SCOPE_COUNTRIES)
              : []
            : kind === "lng"
              ? lng
                ? lngCountries(lng, SCOPE_COUNTRIES)
                : []
              : kind === "solarhead"
                ? solar
                  ? solarCapitaCountries(solar, SCOPE_COUNTRIES)
                  : []
                : kind === "geothermal"
                  ? geothermal
                    ? geothermalCountries(geothermal, SCOPE_COUNTRIES)
                    : []
                  : totals
                    ? sourcesCountries(totals.periods, SCOPE_COUNTRIES)
                    : [];
  const country = countries.includes(chosen) ? chosen : (countries[0] ?? chosen);
  let picture: Picture | null = null;
  if (kind === "figures") {
    const card = live ? dayCard(live, storage, country, now) : null;
    if (card) {
      const text = cardText(card, i18n);
      picture = {
        summary: cardSummary(text),
        draw: (ctx, font, shape) => {
          drawDayCard(ctx, text, font, shape);
        },
        slug: `gridatlas-dan-${country}`,
      };
    }
  } else if (kind === "gas") {
    const card = storage ? gasCard(storage, country) : null;
    if (card) {
      const text = gasCardText(card, i18n);
      picture = {
        summary: cardSummary(text),
        draw: (ctx, font, shape) => {
          drawDayCard(ctx, text, font, shape);
        },
        slug: `gridatlas-plin-${country}-${card.day}`,
      };
    }
  } else if (kind === "gasflow") {
    const day = flows ? balance(flows, country) : null;
    if (day) {
      const text = gasFlowCardText(day, i18n);
      picture = {
        summary: cardSummary(text),
        draw: (ctx, font, shape) => {
          drawDayCard(ctx, text, font, shape);
        },
        slug: `gridatlas-plin-ulaz-${country}-${day.day}`,
      };
    }
  } else if (kind === "gasuse") {
    const day = flows ? balance(flows, country) : null;
    const text = day ? gasUseCardText(day, i18n) : null;
    if (day && text) {
      picture = {
        summary: cardSummary(text),
        draw: (ctx, font, shape) => {
          drawDayCard(ctx, text, font, shape);
        },
        slug: `gridatlas-plin-kupci-${country}-${day.day}`,
      };
    }
  } else if (kind === "lng") {
    const total = lng ? lngTotal(lng, country) : null;
    if (total) {
      const text = lngCardText(total, i18n);
      picture = {
        summary: cardSummary(text),
        draw: (ctx, font, shape) => {
          drawDayCard(ctx, text, font, shape);
        },
        slug: `gridatlas-lng-${country}-${total.day}`,
      };
    }
  } else if (kind === "solarhead") {
    const card = solar ? solarCapitaCard(solar, country) : null;
    if (card) {
      const text = solarCapitaCardText(card, i18n);
      picture = {
        summary: cardSummary(text),
        draw: (ctx, font, shape) => {
          drawDayCard(ctx, text, font, shape);
        },
        slug: `gridatlas-sunce-po-stanovniku-${country}-${String(card.row.year)}`,
      };
    }
  } else if (kind === "geothermal") {
    const text = geothermal ? geothermalCardText(geothermal, country, i18n) : null;
    if (text) {
      picture = {
        summary: geothermalCardSummary(text, i18n),
        draw: (ctx, font, shape) => {
          drawGeothermalCard(ctx, text, font, shape);
        },
        slug: `gridatlas-geotermalna-${country}-${String(text.years.at(-1))}`,
      };
    }
  } else if (kind === "airwinter") {
    const ready = winter?.status === "ready" ? winter.value : null;
    if (ready) {
      const text = ready.text(i18n);
      picture = {
        summary: cardSummary(text),
        draw: (ctx, font, shape) => {
          drawDayCard(ctx, text, font, shape);
        },
        slug: ready.slug,
      };
    }
  } else if (totals && kind !== "card") {
    const card =
      kind === "day" ? latestDay(totals.days, country) : latestMonth(totals.periods, country, month);
    if (card) {
      const text = sourcesText(card, i18n);
      picture = {
        summary: sourcesSummary(text),
        ...(text.note === null ? {} : { note: text.note }),
        draw: (ctx, font, shape) => {
          drawSourcesCard(ctx, text, font, shape);
        },
        slug: `gridatlas-izvori-${country}-${card.period}`,
      };
    }
  }
  // the last line of defence: a figure the data did not really have never goes onto a picture
  if (picture && !presentable(picture.summary)) {
    console.error("[share] a picture with a broken figure was held back", picture.summary);
    picture = null;
  }
  const summary = picture?.summary ?? "";
  const waiting =
    kind === "figures"
      ? live === null
      : kind === "gas"
        ? storage === null && storageWaiting
        : kind === "gasflow" || kind === "gasuse"
          ? flows === null && flowsWaiting
          : kind === "lng"
            ? lng === null && lngWaiting
            : kind === "solarhead"
              ? solar === null && solarWaiting
              : kind === "geothermal"
                ? geothermal === null && geothermalWaiting
                : kind === "airwinter"
                  ? places === null ||
                    places.status === "loading" ||
                    (city !== null && (winter === null || winter.status === "loading"))
                  : sources === null || sources.status === "loading";
  const airFailed = kind === "airwinter" && (places?.status === "error" || winter?.status === "error");
  const failedToLoad = usesSources(kind) && sources?.status === "error";

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  // the picture is what `summary` says: redraw when the words change
  const drawn = useRef(picture);
  useEffect(() => {
    drawn.current = picture;
  });
  useEffect(() => {
    const element = canvas.current;
    const current = drawn.current;
    if (!open || !element || !current) return;
    const ctx = element.getContext("2d");
    if (!ctx) return;
    current.draw(ctx, pictureTheme(element).font, format);
  }, [open, summary, format]);

  const save = (): void => {
    const element = canvas.current;
    if (!element) return;
    element.toBlob((blob) => {
      if (!blob) {
        console.error("[share] the day card could not be turned into a picture");
        setFailed(true);
        return;
      }
      setFailed(false);
      const shape = format === "story" ? "-story" : "";
      download(blob, `${fileStem(`${picture?.slug ?? "gridatlas"}${shape}`, now)}.png`);
    }, "image/png");
  };

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="day-card-title" onClose={onClose}>
      <div className={styles.head}>
        <h2 id="day-card-title">{t("dayCardHeading")}</h2>
        <button type="button" className={styles.close} aria-label={t("closeDialog")} onClick={onClose}>
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <label className={styles.country}>
        {t("dayCardKind")}
        <select
          name="picture-kind"
          value={kind}
          onChange={(event) => {
            const next = kinds.find((each) => each === event.currentTarget.value) ?? "figures";
            setKind(next);
            if (usesSources(next)) setWantSources(true);
          }}
        >
          {kinds.map((each) => (
            <option key={each} value={each}>
              {each === "month" && month !== null
                ? t("dayCardKind_monthOf", { month: periodName({ unit: "month", period: month }, i18n) })
                : t(`dayCardKind_${each}`)}
            </option>
          ))}
        </select>
      </label>
      {kind === "airwinter" && placeList.length > 0 && city !== null && (
        <label className={styles.country}>
          {t("dayCardCity")}
          <select
            name="picture-city"
            value={city}
            onChange={(event) => {
              setChosenCity(event.currentTarget.value);
            }}
          >
            {placeList.map((each) => (
              <option key={each.id} value={each.id}>
                {airCityName(i18n.lang, each)}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind !== "airwinter" && countries.length > 0 && (
        <label className={styles.country}>
          {t("dayCardCountry")}
          <select
            name="picture-country"
            value={country}
            onChange={(event) => {
              setChosen(event.currentTarget.value);
            }}
          >
            {countries.map((code) => (
              <option key={code} value={code}>
                {i18n.country(code)}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === "card" ? (
        totals && prices?.status === "ready" ? (
          <Suspense
            fallback={
              <p className={styles.note} role="status">
                {t("dayCardLoading")}
              </p>
            }
          >
            <MonthCardPanel
              periods={totals.periods}
              prices={prices.value}
              updatedAt={totals.updatedAt}
              now={now}
              month={month}
            />
          </Suspense>
        ) : (
          <p className={styles.note} role="status">
            {/* a price file that is there but broken holds the card back, rather than a card without its price */}
            {t(
              failedToLoad || prices?.status === "error"
                ? "sourcesFailed"
                : waiting || prices === null || prices.status === "loading"
                  ? "dayCardLoading"
                  : "sourcesNone",
            )}
          </p>
        )
      ) : picture ? (
        <>
          <fieldset className={styles.formats}>
            <legend>{t("dayCardFormat")}</legend>
            {CARD_FORMATS.map((each) => (
              <label key={each}>
                <input
                  type="radio"
                  name="day-card-format"
                  checked={format === each}
                  onChange={() => {
                    setFormat(each);
                  }}
                />
                {t(`dayCardFormat_${each}`)}
              </label>
            ))}
          </fieldset>
          <canvas
            ref={canvas}
            className={styles.picture}
            data-format={format}
            width={CARD_SIZES[format].width}
            height={CARD_SIZES[format].height}
            role="img"
            aria-label={summary}
          />
          <button type="button" className={styles.save} onClick={save}>
            <Download size={16} strokeWidth={1.75} aria-hidden="true" />
            {t("dayCardDownload")}
          </button>
          {failed && (
            <p className={styles.note} role="alert">
              {t("dayCardFailed")}
            </p>
          )}
          {picture.note !== undefined && <p className={styles.note}>{picture.note}</p>}
          <p className={styles.note}>{t("dayCardFree")}</p>
        </>
      ) : (
        <p className={styles.note} role="status">
          {t(
            failedToLoad
              ? "sourcesFailed"
              : airFailed
                ? "airWinterCardFailed"
                : waiting
                  ? "dayCardLoading"
                  : kind === "figures"
                    ? "dayCardNone"
                    : kind === "gas"
                      ? "gasCardNone"
                      : kind === "gasflow"
                        ? "gasFlowCardNone"
                        : kind === "gasuse"
                          ? "gasUseCardNone"
                          : kind === "lng"
                            ? "lngCardNone"
                            : kind === "solarhead"
                              ? "solarHeadCardNone"
                              : kind === "geothermal"
                                ? "geoCardNone"
                                : kind === "airwinter"
                                  ? "airWinterCardNone"
                                  : "sourcesNone",
          )}
        </p>
      )}
    </dialog>
  );
}
