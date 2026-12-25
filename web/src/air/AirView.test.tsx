import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AIR_NOW_RAW } from "../data/air.fixture";
import { AIR_NOW_KEY } from "../data/air";
import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { airPatternsKey } from "../data/airPatterns";
import { defaultState, type AppState } from "../state/url";
import { renderWithI18n, routeFetch } from "../test/render";
import AirView from "./AirView";

const BASE = new URL("https://data.test/");

/** Slavonski Brod's file for the tests: Zagreb's figures under its name */
const BROD_RAW = {
  ...AIR_PATTERNS_RAW,
  city: { ...AIR_PATTERNS_RAW.city, id: "slavonski-brod", name: "Slavonski Brod" },
};

function page(city: string | null, routes: Record<string, unknown>, vs: string | null = null) {
  vi.stubGlobal("fetch", vi.fn(routeFetch(routes)));
  const setState = vi.fn<(update: (state: AppState) => AppState) => void>();
  renderWithI18n(<AirView dataBaseUrl={BASE} city={city} vs={vs} setState={setState} theme="light" />);
  return setState;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

/** two winters for the fixture: 2016/17 with its worst day on 23 January, and 2025/26 measured in December */
const day = (month: number, date: number): number => (month === 12 ? 0 : month === 1 ? 31 : 62) + date - 1;
const row = (season: string, length: number, pm25: Record<number, number>) => ({
  season,
  firstDay: `${season.slice(0, 4)}-12-01`,
  pm25: Array.from({ length }, (_, index) => pm25[index] ?? null),
  temperatureMean: Array.from({ length }, () => -5),
  windMean: Array.from({ length }, () => 0.9),
});
const WITH_DAYS = {
  ...AIR_PATTERNS_RAW,
  winterDays: [
    row("2016/17", 90, { [day(1, 22)]: 25, [day(1, 23)]: 147 }),
    row("2025/26", 90, { [day(12, 1)]: 12 }),
  ],
};

describe("the winter in colour", () => {
  const routes = { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: WITH_DAYS };

  it("opens with the finding, the winters as rows and the worst day read out", async () => {
    page("zagreb", routes);
    const stripes = await screen.findByRole("region", {
      name: /^Zagreb: 66 dana iznad 25\sµg\/m³ u zimi 2016\/17, 35 u zimi 2024\/25$/,
    });
    expect(
      within(stripes).getByRole("img", { name: "Zima 2016/17: 66 od 89 izmjerenih dana iznad 25 µg/m³" }),
    ).toBeInTheDocument();
    // the winter under way is marked, and the mark is explained
    expect(within(stripes).getByText("2025/26*")).toBeInTheDocument();
    expect(stripes).toHaveTextContent(/147 µg\/m³ PM2\.5, [-−]5 °C, vjetar 0,9 m\/s/);
    expect(screen.getAllByRole("region")[0]).toBe(stripes);
  });

  it("moves day by day with the slider, across winters, and back to the worst day", async () => {
    const user = userEvent.setup();
    page("zagreb", routes);
    const slider = await screen.findByRole("slider", { name: "Pomiči se dan po dan" });
    expect(slider).toHaveValue(String(day(1, 23)));
    fireEvent.change(slider, { target: { value: "90" } });
    expect(slider).toHaveAttribute("aria-valuetext", expect.stringMatching(/2025.*: 12 µg\/m³ PM2\.5/));
    fireEvent.change(slider, { target: { value: "91" } });
    expect(slider).toHaveAttribute("aria-valuetext", expect.stringContaining("bez mjerenja PM2.5"));
    await user.click(screen.getByRole("button", { name: "Temperatura" }));
    expect(screen.getByRole("button", { name: "Temperatura" })).toHaveAttribute("aria-pressed", "true");
    // "days > 25" would read as warm days beside °C
    const stripes = screen.getByRole("region", { name: /^Zagreb: 66 dana/ });
    expect(within(stripes).queryByText("Dana > 25")).toBeNull();
    expect(within(stripes).getByRole("img", { name: "Temperatura, 2016/17" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Najgori dan: / }));
    expect(slider).toHaveValue(String(day(1, 23)));
    expect(screen.getByRole("button", { name: "Čestice" })).toHaveAttribute("aria-pressed", "true");
  });

  it("gives each of two cities its own rows", async () => {
    page(
      "zagreb",
      {
        ...routes,
        [airPatternsKey("slavonski-brod")]: { ...WITH_DAYS, city: BROD_RAW.city },
      },
      "slavonski-brod",
    );
    await screen.findByRole("region", { name: /^Zagreb: 66 dana/ });
    const ids = screen.getAllByRole("region").map((region) => region.id);
    expect(ids.slice(0, 2)).toEqual(["air-days", "air-days-2"]);
  });

  it("finds a city without its accents, or by its country, and takes the first with Enter", async () => {
    const abroad = { ...AIR_NOW_RAW.cities[0], id: "wien", name: "Wien", country: "AT" };
    const setState = page("zagreb", {
      ...routes,
      [AIR_NOW_KEY]: { ...AIR_NOW_RAW, cities: [...AIR_NOW_RAW.cities, abroad] },
    });
    const field = await screen.findByLabelText("Pronađi grad ili zemlju");
    const names = (): (string | null)[] =>
      within(screen.getByRole("group", { name: "Grad", hidden: true }))
        .queryAllByRole("button", { hidden: true })
        .map((button) => button.textContent);
    const type = (value: string) => fireEvent.change(field, { target: { value } });
    type("xyz");
    expect(names()).toEqual([]);
    expect(screen.getByText("Nema takvog grada na popisu.")).toBeInTheDocument();
    type("hrvat");
    expect(names()).toEqual(["Slavonski Brod", "Zagreb"]);
    // the city's own name and its English one find it on the Croatian page too
    type("wien");
    expect(names()).toEqual(["Beč"]);
    type("vienna");
    expect(names()).toEqual(["Beč"]);
    type("bec");
    // what Enter does in a field of a form
    const form = field.closest("form");
    if (!form) throw new Error("no form");
    fireEvent.submit(form);
    const update = setState.mock.calls.at(-1)?.[0];
    expect(update?.(defaultState("hr")).airCity).toBe("wien");
  });
});

describe("the air page (Z3b)", () => {
  it("no longer calls itself a preview (released in Z5)", async () => {
    page(null, { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW });
    await screen.findByRole("heading", { name: "Zimski zrak" });
    expect(screen.queryByText(/u izradi|samo u pregledu/)).toBeNull();
  });

  it("links to the city's page of text, where its figures can be read and cited (Z5 step 5)", async () => {
    page("zagreb", { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW });
    const link = await screen.findByRole("link", { name: "Brojke ovog grada kao tekst, s izvorima" });
    expect(link).toHaveAttribute("href", "/zrak/zagreb/");
  });

  it("lists the cities by country, and offers the cities to compare with by country too", async () => {
    const abroad = { ...AIR_NOW_RAW.cities[0], id: "wien", name: "Wien", country: "AT" };
    page("zagreb", {
      [AIR_NOW_KEY]: { ...AIR_NOW_RAW, cities: [...AIR_NOW_RAW.cities, abroad] },
      [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW,
    });
    // the list to compare with has the same country names: look inside the city chooser
    await screen.findByRole("button", { name: "Grad: Zagreb. Odaberi drugi" });
    const chooser = screen.getByRole("group", { name: "Grad", hidden: true });
    const croatia = within(chooser).getByRole("group", { name: "Hrvatska", hidden: true });
    expect(
      within(croatia)
        .getAllByRole("button", { hidden: true })
        .map((button) => button.textContent),
    ).toEqual(["Slavonski Brod", "Zagreb"]);
    expect(
      within(within(chooser).getByRole("group", { name: "Austrija", hidden: true })).getByRole("button", {
        name: "Beč",
        hidden: true,
      }),
    ).toBeInTheDocument();
    const compare = screen.getByRole("combobox", { name: "Usporedi s" });
    expect(within(compare).getByRole("group", { name: "Austrija" })).toBeInTheDocument();
    // the city shown is not among those to compare it with
    expect(within(compare).queryByRole("option", { name: "Zagreb" })).toBeNull();
  });

  it("does not offer a town with hourly data only: the page is about winters", async () => {
    const zadar = { ...AIR_NOW_RAW.cities[0], id: "zadar", name: "Zadar", winters: false };
    page("zadar", {
      [AIR_NOW_KEY]: { ...AIR_NOW_RAW, cities: [...AIR_NOW_RAW.cities, zadar] },
      [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW,
    });
    // the link names it, the page opens its first city instead
    expect(await screen.findByRole("region", { name: "Zima po zima" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zagreb", hidden: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Zadar", hidden: true })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Zadar" })).not.toBeInTheDocument();
  });

  it("shows every city against every winter once asked, and names a city whose file is missing", async () => {
    const user = userEvent.setup();
    const fetched = vi.fn(
      routeFetch({
        [AIR_NOW_KEY]: AIR_NOW_RAW,
        [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW,
      }),
    );
    vi.stubGlobal("fetch", fetched);
    renderWithI18n(<AirView dataBaseUrl={BASE} city="zagreb" vs={null} setState={vi.fn()} theme="light" />);
    const open = await screen.findByRole("button", { name: "Prikaži sve gradove i zime" });
    // nothing of the other cities is fetched before the grid is asked for
    const brod = String(new URL(airPatternsKey("slavonski-brod"), BASE));
    const asked = (): string[] =>
      fetched.mock.calls.map(([input]) => (input instanceof Request ? input.url : input.toString()));
    expect(asked().some((url) => url.startsWith(brod))).toBe(false);
    await user.click(open);
    const grid = await screen.findByRole("table", {
      name: "Medijan dnevnog PM2.5 po zimi (µg/m³), gradovi po zemljama",
    });
    expect(within(grid).getByRole("rowheader", { name: "Zagreb" })).toBeVisible();
    expect(within(grid).getByRole("columnheader", { name: "2013/14" })).toBeVisible();
    // a whole winter is a number; a partial one carries its mark
    expect(within(grid).getByRole("cell", { name: "Zagreb, zima 2013/14: 27,8" })).toHaveTextContent("27,8");
    expect(within(grid).getByRole("cell", { name: /^Zagreb, zima 2012\/13: 36,9\*/ })).toHaveTextContent(
      "36,9*",
    );
    expect(screen.getByText("Bez podataka o zimama: Slavonski Brod.")).toBeVisible();
    expect(screen.getByText(/prosjeka po državi nema, a mreža nije ljestvica/)).toBeVisible();
  });

  it("lists the published cities and shows the first one's winters in cards", async () => {
    const user = userEvent.setup();
    const setState = page(null, {
      [AIR_NOW_KEY]: AIR_NOW_RAW,
      [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW,
    });
    expect(screen.getByRole("heading", { level: 2, name: "Zimski zrak" })).toBeInTheDocument();
    const cities = await screen.findByRole("group", { name: "Grad", hidden: true });
    const zagreb = screen.getByRole("button", { name: "Zagreb", hidden: true });
    expect(zagreb).toHaveAttribute("aria-pressed", "true");
    const brod = screen.getByRole("button", { name: "Slavonski Brod", hidden: true });
    expect(cities).toContainElement(brod);
    for (const name of [
      "Hladno i bez miješanja: zimski PM2.5 po vremenu",
      "Zima po zima",
      /^Najgori tjedan/,
    ]) {
      expect(await screen.findByRole("region", { name })).toBeInTheDocument();
    }
    // a city is picked through the address, so the choice is in the link
    await user.click(brod);
    const update = setState.mock.calls[0]?.[0];
    expect(update?.(defaultState("hr")).airCity).toBe("slavonski-brod");
  });

  it("reads as a story: what is measured first, then each card's finding from its figures, a glossary last", async () => {
    const user = userEvent.setup();
    page(null, { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW });
    const explain = await screen.findByRole("region", { name: "Što zapravo mjerimo" });
    expect(explain).toHaveTextContent("aerodinamičkog promjera do 2,5 mikrometra");
    expect(within(explain).getByRole("img", { name: /^Shema u dvije slike/ })).toBeInTheDocument();
    expect(
      within(explain).getByRole("link", { name: "NOAA National Weather Service, Inversions" }),
    ).toHaveAttribute("href", "https://www.weather.gov/lmk/inversion");
    // the regions in the story's order
    const order = screen.getAllByRole("region").map((region) => region.id);
    expect(order.slice(0, 4)).toEqual(["air-explain", "air-months", "air-regimes", "air-wind"]);
    // Zagreb's findings, with its figures
    const months = screen.getByRole("region", { name: /^Kroz godinu/ });
    expect(months).toHaveTextContent(
      "Najlošiji mjesec je siječanj, s medijanom dnevnog PM2.5 od 26,8 µg/m³.",
    );
    expect(screen.getByRole("region", { name: "Zima po zima" })).toHaveTextContent(
      "Prva cijela zima u nizu, 2013/14",
    );
    // a term opens its two sentences in place
    const median = within(months).getByRole("button", { name: "Što je medijan?" });
    const explained = within(months).getByText(/pola dana bilo je iznad nje, pola ispod/);
    expect(median).toHaveAttribute("aria-expanded", "false");
    expect(explained).not.toBeVisible();
    await user.click(median);
    expect(median).toHaveAttribute("aria-expanded", "true");
    expect(explained).toBeVisible();
    expect(median).toHaveAttribute("aria-controls", explained.id);
    // the glossary: every term, each with its sources where it makes a claim
    const glossary = screen.getByRole("region", { name: "Pojmovnik" });
    expect(within(glossary).getByText("granični sloj")).toBeInTheDocument();
    expect(
      within(glossary).getByRole("link", { name: "Directive (EU) 2024/2881, Annex I and Annex V" }),
    ).toBeInTheDocument();
  });

  it("says when a city's PM2.5 is the daily mean of an hourly monitor (Z4a)", async () => {
    page("slavonski-brod", {
      [AIR_NOW_KEY]: AIR_NOW_RAW,
      [airPatternsKey("slavonski-brod")]: { ...BROD_RAW, basis: { ...BROD_RAW.basis, kind: "hourMean" } },
    });
    expect(await screen.findByText(/Dnevni prosjek satnih mjerenja PM2\.5/)).toBeInTheDocument();
  });

  it("carries the EU's footnote on Kosovo when a city in Kosovo is shown, and only then (Z4b)", async () => {
    page("slavonski-brod", {
      [AIR_NOW_KEY]: AIR_NOW_RAW,
      [airPatternsKey("slavonski-brod")]: { ...BROD_RAW, city: { ...BROD_RAW.city, country: "XK" } },
    });
    expect(await screen.findByText(/u skladu s RVSUN-om 1244\/1999/)).toBeInTheDocument();
  });

  it("has no footnote on Kosovo for a city elsewhere", async () => {
    page(null, { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW });
    expect(await screen.findByRole("region", { name: "Zima po zima" })).toBeInTheDocument();
    expect(screen.queryByText(/RVSUN-om 1244\/1999/)).not.toBeInTheDocument();
  });

  it("opens the city the link names, and the first one for a city it does not know", async () => {
    page("slavonski-brod", { [AIR_NOW_KEY]: AIR_NOW_RAW });
    expect(
      await screen.findByRole("button", { name: "Grad: Slavonski Brod. Odaberi drugi" }),
    ).toBeInTheDocument();
    // Slavonski Brod has no file in this test: the page says so instead of showing another city's figures
    expect(await screen.findByText("Za ovaj grad zimski obrasci još nisu objavljeni.")).toBeInTheDocument();
  });

  it("falls back to the first city for an id the data does not have", async () => {
    page("rijeka", { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW });
    expect(await screen.findByRole("button", { name: "Grad: Zagreb. Odaberi drugi" })).toBeInTheDocument();
  });

  it("says plainly when nothing is published, and offers a retry when the list fails", async () => {
    page(null, {});
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Podaci o kvaliteti zraka trenutno nisu objavljeni.",
    );
    vi.unstubAllGlobals();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("down", { status: 500 }))),
    );
    renderWithI18n(
      <AirView
        dataBaseUrl={new URL("https://other.test/")}
        city={null}
        vs={null}
        setState={vi.fn()}
        theme="light"
      />,
    );
    expect(await screen.findByText(/Popis gradova nije se učitao\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pokušaj ponovno" })).toBeInTheDocument();
  });

  it("passes every card on: a share menu each, the grids' picture drawn from their figures", async () => {
    page(null, { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW });
    const regimes = await screen.findByRole("region", {
      name: "Hladno i bez miješanja: zimski PM2.5 po vremenu",
    });
    expect(
      within(regimes).getByRole("button", {
        name: "Podijeli: Hladno i bez miješanja: zimski PM2.5 po vremenu",
      }),
    ).toBeInTheDocument();
    for (const name of [/^Najgori tjedan/, "Zima po zima", "Kroz godinu: medijan dnevnog PM2.5 po mjesecu"]) {
      const card = await screen.findByRole("region", { name });
      expect(within(card).getByRole("button", { name: /^Podijeli: / })).toBeInTheDocument();
    }
    // a card with only a table shares its link, data and citation, but offers no picture it cannot make
    const week = await screen.findByRole("region", { name: "Radni dan i vikend" });
    expect(
      within(week).getByRole("button", { name: "Preuzmi podatke (CSV)", hidden: true }),
    ).toBeInTheDocument();
    expect(within(week).queryByRole("button", { name: "Spremi sliku (PNG)", hidden: true })).toBeNull();
    expect(
      within(regimes).getByRole("button", { name: "Spremi sliku (PNG)", hidden: true }),
    ).toBeInTheDocument();
  });

  it("compares two cities from the link: a grid each, both in the charts, the choice written back", async () => {
    const user = userEvent.setup();
    const setState = page(
      "zagreb",
      {
        [AIR_NOW_KEY]: AIR_NOW_RAW,
        [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW,
        [airPatternsKey("slavonski-brod")]: BROD_RAW,
      },
      "slavonski-brod",
    );
    const regimes = await screen.findByRole("region", {
      name: "Hladno i bez miješanja: zimski PM2.5 po vremenu",
    });
    expect(
      within(regimes)
        .getAllByRole("heading", { level: 4 })
        .map((h) => h.textContent),
    ).toEqual(["Zagreb", "Slavonski Brod"]);
    expect(within(regimes).getAllByRole("table")).toHaveLength(2);
    expect(screen.getByRole("combobox", { name: "Usporedi s" })).toHaveValue("slavonski-brod");
    const winters = screen.getByRole("region", { name: "Zima po zima" });
    expect(
      await within(winters).findByRole("img", { name: /^Zagreb i Slavonski Brod: medijan/ }),
    ).toBeInTheDocument();
    // the measure switches to the days over the limit
    await user.click(within(winters).getByRole("button", { name: "Dana iznad 25" }));
    expect(
      await within(winters).findByRole("img", { name: /broj zimskih dana iznad 25/ }),
    ).toBeInTheDocument();
    // the comparison is taken away through the address
    await user.selectOptions(screen.getByRole("combobox", { name: "Usporedi s" }), "");
    const update = setState.mock.calls.at(-1)?.[0];
    expect(update?.({ ...defaultState("hr"), airVs: "slavonski-brod" }).airVs).toBeNull();
  });

  it("keeps the first city when the one to compare with fails, and says so", async () => {
    page(
      "zagreb",
      { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW },
      "slavonski-brod",
    );
    expect(
      await screen.findByText("Podaci za usporedbu nisu se učitali, pa je prikazan samo jedan grad."),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Zima po zima" })).toBeInTheDocument();
  });

  it("never compares a city with itself", async () => {
    page("zagreb", { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW }, "zagreb");
    expect(await screen.findByRole("combobox", { name: "Usporedi s" })).toHaveValue("");
  });
});
