import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AsyncState } from "../app/useAsync";
import { airWeekKey, parseAirNow, shortPoint } from "../data/air";
import { AIR_NOW_LOADED, AIR_NOW_RAW, AIR_RUN_RAW, airIndexRaw, airWeekRaw } from "../data/air.fixture";
import { airPatternsKey } from "../data/airPatterns";
import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { renderWithI18n, routeFetch } from "../test/render";
import { AirBar, type AirBarLoad } from "./AirBar";

vi.mock("../energy/charts", () => ({
  StackedChart: (props: { description: string }) => <div role="img" aria-label={props.description} />,
  // the first line's values too, a gap as "" (never a zero), so a test can read what a chart draws
  LinesChart: (props: { lines: { label: string; values: (number | null)[] }[]; description: string }) => (
    <div
      role="img"
      aria-label={props.description}
      data-lines={props.lines.map((l) => l.label).join("|")}
      data-values={props.lines[0]?.values.map((value) => value ?? "").join("|")}
    />
  ),
}));

const ready = (loadedAt = AIR_NOW_LOADED): AsyncState<AirBarLoad> => ({
  status: "ready",
  value: { kind: "ready", air: parseAirNow(AIR_NOW_RAW), loadedAt },
});

function bar(data: AsyncState<AirBarLoad> | null, selected: string | null = null) {
  const handlers = { onSelect: vi.fn(), onRetry: vi.fn(), onClose: vi.fn(), onOpenPage: vi.fn() };
  renderWithI18n(
    <AirBar
      data={data}
      theme="light"
      selected={selected}
      dataBaseUrl={new URL("https://data.test/")}
      {...handlers}
    />,
  );
  return handlers;
}

/** every city's week of the fixture's run, as the bucket has them */
const weeks = (run: Parameters<typeof airWeekRaw>[0] = AIR_RUN_RAW): Record<string, unknown> =>
  Object.fromEntries(run.cities.map((city) => [airWeekKey(city.id), airWeekRaw(run, city.id)]));

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(routeFetch(weeks())));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AirBar", () => {
  it("opens a city's winters in a tab of its own, read from the published file", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(routeFetch({ ...weeks(), [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW }));
    vi.stubGlobal("fetch", fetchMock);
    const handlers = bar(ready(), "zagreb");
    const now = screen.getByRole("tab", { name: "Sada" });
    expect(now).toHaveAttribute("aria-selected", "true");
    // the winters are not asked for until their tab is opened
    const asked = () =>
      fetchMock.mock.calls.map(([input]) => new URL(input instanceof Request ? input.url : input).pathname);
    expect(asked()).toEqual([`/${airWeekKey("zagreb")}`]);
    await user.click(screen.getByRole("tab", { name: "Zime" }));
    expect(
      await screen.findByRole("table", { name: /prema srednjoj dnevnoj temperaturi/ }),
    ).toBeInTheDocument();
    // the bar asks for the file by its address, made from the data base
    expect(fetchMock.mock.calls[1]?.[0] as string | undefined).toBe(
      `https://data.test/${airPatternsKey("zagreb")}`,
    );
    expect(screen.queryByText(/Ovdje nema satnih mjerenja PM2.5/)).toBeNull();
    // the hourly data's notes and sources belong to "now"; the winters name their own
    expect(screen.queryByText(/Satni podaci EEA-e još nisu validirani/)).toBeNull();
    expect(screen.queryByRole("link", { name: /NOAA GFS/ })).toBeNull();
    expect(screen.getByRole("link", { name: /ERA5 reanalysis/ })).toBeInTheDocument();
    // the whole analysis is a page of its own, opened at this city
    await user.click(screen.getByRole("button", { name: "Cijela analiza na stranici „Zrak”" }));
    expect(handlers.onOpenPage).toHaveBeenCalledWith("zagreb");
    // the arrow keys move between the tabs
    screen.getByRole("tab", { name: "Zime" }).focus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Sada" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/Ovdje nema satnih mjerenja PM2.5/)).toBeInTheDocument();
  });

  it("says there is no hourly PM2.5 only for a city without it (Z4a: Vienna has some)", () => {
    const air = parseAirNow(AIR_NOW_RAW);
    const cities = air.cities.map((city) =>
      city.id === "zagreb"
        ? { ...city, series: city.series.map((series) => ({ ...series, pollutant: "pm25" as const })) }
        : city,
    );
    bar(
      { status: "ready", value: { kind: "ready", air: { ...air, cities }, loadedAt: AIR_NOW_LOADED } },
      "zagreb",
    );
    expect(screen.queryByText(/Ovdje nema satnih mjerenja PM2.5/)).toBeNull();
  });

  it("names a sampling point by the reporting country's own number", () => {
    expect(shortPoint("HR/HR_DOC_TYPE_D_SPO_402")).toBe("SPO 402");
    expect(shortPoint("AT/odd")).toBe("AT/odd");
  });

  it("lists the cities by country: Croatia open, the others folded behind their name, count and worst band", async () => {
    const user = userEvent.setup();
    const air = parseAirNow(AIR_NOW_RAW);
    const [zagreb] = air.cities;
    if (!zagreb) throw new Error("the fixture has Zagreb");
    const abroad = [
      { ...zagreb, id: "sarajevo", name: "Sarajevo", country: "BA" },
      { ...zagreb, id: "zenica", name: "Zenica", country: "BA" },
    ];
    const { onSelect } = bar({
      status: "ready",
      value: { kind: "ready", air: { ...air, cities: [...air.cities, ...abroad] }, loadedAt: AIR_NOW_LOADED },
    });
    const croatia = screen.getByRole("button", { name: /^Hrvatska/ });
    expect(croatia).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /^Zagreb/ })).toBeVisible();
    const bosnia = screen.getByRole("button", { name: /^Bosna i Hercegovina/ });
    expect(bosnia).toHaveAttribute("aria-expanded", "false");
    // folded, it still says how many cities it holds and how bad the worst of them is, in words
    expect(bosnia).toHaveAccessibleName(/2.*Najlošiji razred: /);
    expect(screen.queryByRole("button", { name: /^Sarajevo/ })).toBeNull();
    await user.click(bosnia);
    expect(bosnia).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: /^Sarajevo/ }));
    expect(onSelect).toHaveBeenLastCalledWith("sarajevo");
  });

  it("says which pollutant coloured a city, and sends a city without hourly measurements to its winters", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => undefined)),
    );
    const air = parseAirNow(AIR_NOW_RAW);
    const [zagreb, ...rest] = air.cities;
    if (!zagreb) throw new Error("the fixture has Zagreb");
    const split = { ...zagreb, id: "split", name: "Split", series: [] };
    const { onSelect } = bar(
      {
        status: "ready",
        value: { kind: "ready", air: { ...air, cities: [zagreb, ...rest, split] }, loadedAt: AIR_NOW_LOADED },
      },
      "split",
    );
    // Zagreb's colour is NO2's: said on its button, since cities measure different things
    expect(screen.getByRole("button", { name: /^Zagreb/ })).toHaveTextContent("Loše (NO₂)");
    // Split has nothing hourly: not "no fresh measurement", which reads as a reading that is late
    const button = screen.getByRole("button", { name: /^Split/ });
    expect(button).toHaveTextContent("Bez satnih mjerenja");
    expect(button).not.toHaveTextContent("Nema svježeg mjerenja");
    // its card opens on the winters, with no empty "now" to click through
    expect(screen.getByRole("tab", { name: "Zime" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Sada" })).toBeDisabled();
    expect(screen.getByText(/EEA za ovaj grad ne objavljuje satna mjerenja/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Zagreb/ }));
    expect(onSelect).toHaveBeenLastCalledWith("zagreb");
    // one sentence for the whole list: the colours are not one measure
    expect(screen.getByText(/Gradovi ne mjere iste tvari/)).toBeVisible();
  });

  it("shows a town with hourly data only with its hours, and its winters cannot be opened", () => {
    const air = parseAirNow(AIR_NOW_RAW);
    const [zagreb, ...rest] = air.cities;
    if (!zagreb) throw new Error("the fixture has Zagreb");
    const zadar = { ...zagreb, id: "zadar", name: "Zadar", winters: false };
    const nothing = { ...zadar, id: "pula", name: "Pula", series: [] };
    const state = (selected: string) =>
      bar(
        {
          status: "ready",
          value: {
            kind: "ready",
            air: { ...air, cities: [zagreb, ...rest, zadar, nothing] },
            loadedAt: AIR_NOW_LOADED,
          },
        },
        selected,
      );
    state("zadar");
    // on the list like any city: a colour and the pollutant behind it
    expect(screen.getByRole("button", { name: /^Zadar/ })).toHaveTextContent("Loše (NO₂)");
    expect(screen.getByRole("tab", { name: "Sada" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Zime" })).toBeDisabled();
    expect(screen.getByText(/Za ovaj grad nema provjerenih mjerenja po zimama/)).toBeVisible();
    expect(screen.getByRole("table")).toBeVisible();
    cleanup();
    // neither hours (the portal did not answer) nor winters: said, with nothing to open
    state("pula");
    expect(screen.getByRole("tab", { name: "Sada" })).toBeDisabled();
    expect(screen.getByRole("tab", { name: "Zime" })).toBeDisabled();
    expect(screen.getByText(/Trenutačno nema podataka za ovaj grad/)).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("starts with every country folded on a phone, where the list would leave the map a strip", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query === "(max-width: 720px)",
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    bar(ready());
    expect(screen.getByRole("button", { name: /^Hrvatska/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: /^Zagreb/ })).not.toBeInTheDocument();
    cleanup();
    // a city picked on the map still opens its country
    bar(ready(), "zagreb");
    expect(screen.getByRole("button", { name: /^Hrvatska/ })).toHaveAttribute("aria-expanded", "true");
  });

  it("opens the country of the city picked on the map", () => {
    const air = parseAirNow(AIR_NOW_RAW);
    const [zagreb] = air.cities;
    if (!zagreb) throw new Error("the fixture has Zagreb");
    const cities = [...air.cities, { ...zagreb, id: "sarajevo", name: "Sarajevo", country: "BA" }];
    bar(
      { status: "ready", value: { kind: "ready", air: { ...air, cities }, loadedAt: AIR_NOW_LOADED } },
      "sarajevo",
    );
    expect(screen.getByRole("button", { name: /^Bosna i Hercegovina/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("button", { name: /^Sarajevo/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the bands and each city in its colour, and opens a city", async () => {
    const user = userEvent.setup();
    const { onSelect } = bar(ready());
    // EEA's index needs ozone too and is given per station (ETC HE 2024/17): ours are its bands on three pollutants
    const legend = screen.getByRole("list", {
      name: "Razredi europskog indeksa kvalitete zraka (EEA) za PM2.5, PM10 i NO2",
    });
    expect(
      screen.getByText(/Ozon nije uključen, a boja grada je njegova najlošija mjerna točka\./),
    ).toBeVisible();
    expect(
      within(legend)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Dobro",
      "Prihvatljivo",
      "Umjereno",
      "Loše",
      "Vrlo loše",
      "Iznimno loše",
      "Nema svježeg mjerenja",
    ]);
    const zagreb = screen.getByRole("button", { name: /Zagreb/ });
    expect(zagreb).toHaveTextContent("Loše");
    expect(screen.getByRole("button", { name: /Slavonski Brod/ })).toHaveTextContent("Umjereno");
    expect(screen.getByText("Odaberite grad na karti ili ovdje.")).toBeInTheDocument();
    await user.click(zagreb);
    expect(onSelect).toHaveBeenCalledWith("zagreb");
  });

  it("lists a city's newest value per sampling point with its band and hour, and draws the week", async () => {
    bar(ready(), "zagreb");
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.querySelector("th")?.textContent)).toEqual([
      "PM10 SPO 1077 · EEA",
      "NO₂ SPO 402 · EEA",
      "NO₂ SPO 412 · EEA",
    ]);
    expect(rows[1]).toHaveTextContent("63,8 µg/m³");
    expect(rows[1]).toHaveTextContent("Loše");
    // the hour without the year, so the table fits a phone; the full date is in the element
    const hour = rows[1]?.querySelector("time");
    expect(hour).toHaveAttribute("datetime", "2026-12-17T20:00:00.000Z");
    expect(hour).toHaveTextContent("17. 12. 21:00");
    expect(screen.queryByText(/starije od 8 h/)).toBeNull();
    expect(await screen.findByRole("img", { name: /onečišćenja u zadnjih 7 dana, Zagreb/ })).toHaveAttribute(
      "data-lines",
      "PM10 SPO 1077|NO₂ SPO 402|NO₂ SPO 412",
    );
    expect(screen.getByRole("img", { name: /graničnog sloja/ })).toBeInTheDocument();
    // the wind of the same hours on a chart of its own (owner, 2026-12-21): a lull and bad air read one under the other
    const wind = screen.getByRole("img", { name: "Brzina vjetra u zadnjih 7 dana, Zagreb" });
    expect(wind).toHaveAttribute("data-lines", "Vjetar (m/s)");
    expect(wind.getAttribute("data-values")).toBe("2.9|2.6|2.5|2.5|2.6|2.7");
    expect(screen.getByText(/granični sloj 320 m/)).toBeInTheDocument();
    expect(screen.getByText(/Ovdje nema satnih mjerenja PM2.5/)).toBeInTheDocument();
  });

  it("shows the newest values at once and fetches the week only for the city that is opened", async () => {
    let answer: (response: Response) => void = () => undefined;
    const fetchMock = vi.fn<(input: string) => Promise<Response>>(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    bar(ready());
    // the list alone asks for nothing: its colours are in the summary
    expect(screen.getByRole("button", { name: /^Zagreb/ })).toHaveTextContent("Loše (NO₂)");
    expect(fetchMock).not.toHaveBeenCalled();
    cleanup();
    bar(ready(), "zagreb");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(new URL(fetchMock.mock.calls[0]?.[0] ?? "").pathname).toBe(`/${airWeekKey("zagreb")}`);
    // while the week is on its way the newest values are already there, and the charts' place is held
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(4);
    expect(screen.getByRole("status")).toHaveTextContent("Učitavanje");
    expect(screen.queryByRole("img", { name: /zadnjih 7 dana/ })).toBeNull();
    answer(new Response(JSON.stringify(airWeekRaw(AIR_RUN_RAW, "zagreb"))));
    expect(await screen.findByRole("img", { name: /Brzina vjetra/ })).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says when a city's week did not load, keeps its newest values, and tries again", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(routeFetch({}));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    bar(ready(), "zagreb");
    expect(await screen.findByRole("alert")).toHaveTextContent("Satni nizovi ovoga grada nisu se učitali.");
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(4);
    fetchMock.mockImplementation(routeFetch(weeks()));
    await user.click(screen.getByRole("button", { name: "Pokušaj ponovno" }));
    expect(await screen.findByRole("img", { name: /Brzina vjetra/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("names the station and the source of each series, and keeps one station's pollutants apart", async () => {
    const run = structuredClone(AIR_RUN_RAW) as typeof AIR_RUN_RAW & {
      cities: { series: { source?: string; station?: string }[] }[];
    };
    const [first] = run.cities[0]?.series ?? [];
    if (!first) throw new Error("the fixture has Zagreb's series");
    // Croatia's own portal fills what EEA's flow lacks: one station there gives several pollutants
    const station = { ...first, samplingPoint: "iszz:ZAGREB-3", source: "iszz", station: "ZAGREB-3" };
    run.cities[0]?.series.push({ ...station, pollutant: "pm25" }, { ...station, pollutant: "no2" });
    vi.stubGlobal("fetch", vi.fn(routeFetch(weeks(run))));
    bar(
      {
        status: "ready",
        value: { kind: "ready", air: parseAirNow(airIndexRaw(run)), loadedAt: AIR_NOW_LOADED },
      },
      "zagreb",
    );
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getByRole("rowheader").textContent)).toEqual([
      "PM10 SPO 1077 · EEA",
      "NO₂ SPO 402 · EEA",
      "NO₂ SPO 412 · EEA",
      "PM2.5 ZAGREB-3 · iszz.azo.hr",
      "NO₂ ZAGREB-3 · iszz.azo.hr",
    ]);
    expect(await screen.findByRole("img", { name: /onečišćenja u zadnjih 7 dana, Zagreb/ })).toHaveAttribute(
      "data-lines",
      "PM10 SPO 1077|NO₂ SPO 402|NO₂ SPO 412|PM2.5 ZAGREB-3|NO₂ ZAGREB-3",
    );
    expect(screen.getByText(/iszz\.azo\.hr: podaci u stvarnom vremenu/)).toBeVisible();
  });

  it("leaves an hour without a wind figure as a gap in the chart, never a zero", async () => {
    const run = structuredClone(AIR_RUN_RAW);
    const wind: (number | null)[] = run.cities[0]?.weather.wind ?? [];
    wind[1] = null;
    vi.stubGlobal("fetch", vi.fn(routeFetch(weeks(run))));
    bar(ready(), "zagreb");
    const chart = await screen.findByRole("img", { name: "Brzina vjetra u zadnjih 7 dana, Zagreb" });
    expect(chart.getAttribute("data-values")).toBe("2.9||2.5|2.5|2.6|2.7");
  });

  it("marks values too old to colour the city, and greys the city", () => {
    bar(ready(new Date("2026-12-18T12:00:00Z")), "slavonski-brod");
    expect(screen.getByRole("button", { name: /Slavonski Brod/ })).toHaveTextContent("Nema svježeg mjerenja");
    expect(screen.getByText(/starije od 8 h, ne boji grad/)).toBeInTheDocument();
  });

  it("says what is wrong, and offers to try again only when it can help", async () => {
    const user = userEvent.setup();
    const { onRetry } = bar({ status: "error", error: new Error("HTTP 503") });
    expect(screen.getByRole("alert")).toHaveTextContent("Podaci o kvaliteti zraka nisu se učitali.");
    await user.click(screen.getByRole("button", { name: "Pokušaj ponovno" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("says when nothing is published yet, and closes the layer", async () => {
    const user = userEvent.setup();
    const { onClose } = bar({ status: "ready", value: { kind: "none" } });
    expect(screen.getByRole("alert")).toHaveTextContent("još nisu objavljeni");
    expect(screen.queryByRole("button", { name: "Pokušaj ponovno" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Zatvori kvalitetu zraka" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("names the sources with their licence", () => {
    bar(ready());
    expect(screen.getByRole("link", { name: "Weather data by Open-Meteo.com (NOAA GFS)" })).toHaveAttribute(
      "href",
      "https://open-meteo.com/",
    );
    expect(screen.getByText(/CC-BY-4.0/)).toBeInTheDocument();
  });
});
