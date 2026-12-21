import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { airPatternsKey } from "../data/airPatterns";
import { renderWithI18n, routeFetch } from "../test/render";
import AirWinters, { medianStep } from "./AirWinters";

vi.mock("../energy/charts", () => ({
  LinesChart: (props: { lines: { label: string }[]; description: string; mark?: number }) => (
    <div
      role="img"
      aria-label={props.description}
      data-lines={props.lines.map((l) => l.label).join("|")}
      data-mark={props.mark}
    />
  ),
  StackedChart: (props: { bars: { values: (number | null)[] }[]; description: string }) => (
    <div role="img" aria-label={props.description} data-values={props.bars[0]?.values.join("|")} />
  ),
}));

const BASE = new URL("https://data.test/");
const copy = (): Record<string, unknown> =>
  JSON.parse(JSON.stringify(AIR_PATTERNS_RAW)) as Record<string, unknown>;

function winters(file: unknown, lang: "hr" | "en" = "hr") {
  vi.stubGlobal("fetch", vi.fn(routeFetch({ [airPatternsKey("zagreb")]: file })));
  renderWithI18n(
    <AirWinters city={{ id: "zagreb", name: "Zagreb" }} dataBaseUrl={BASE} theme="light" />,
    lang,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AirWinters", () => {
  it("puts a median in one of six fixed steps; an edge belongs to the step above", () => {
    expect([0, 14.9, 15, 24.9, 25, 34.9, 35, 49.9, 50, 74.9, 75, 200].map(medianStep)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
  });

  it("lays out the weather grid: temperature rows, boundary layer columns, median and days in each cell", async () => {
    winters(AIR_PATTERNS_RAW);
    const grid = await screen.findByRole("table", { name: /prema srednjoj dnevnoj temperaturi/ });
    const rows = within(grid).getAllByRole("row");
    expect(rows[0]?.textContent).toContain("< 400 m");
    expect(rows[0]?.textContent).toContain("400–800 m");
    expect(rows[0]?.textContent).toContain("≥ 800 m");
    expect(rows.slice(1).map((row) => row.querySelector("th")?.textContent)).toEqual([
      "< 0 °C",
      "0–5 °C",
      "≥ 5 °C",
    ]);
    // the real file: Zagreb's cold days with the least mixing, and its warm, well mixed ones
    const coldLow = within(grid).getByRole("cell", { name: /^< 0 °C, < 400 m: medijan 53,9/ });
    expect(coldLow).toHaveTextContent("53,9");
    expect(coldLow).toHaveTextContent("81 dan");
    expect(coldLow).toHaveAccessibleName(/90\. percentil 100,3 µg\/m³/);
    expect(coldLow).toHaveAttribute("data-step", "4");
    const warmHigh = within(grid).getByRole("cell", { name: /^≥ 5 °C, ≥ 800 m/ });
    expect(warmHigh).toHaveTextContent("13");
    expect(warmHigh).toHaveTextContent("181 dan");
    expect(warmHigh).toHaveAttribute("data-step", "0");
    expect(screen.getByText(/dnevni PM2.5 na mjernoj točki SPO 676/i)).toHaveTextContent(
      "31. prosinca 2025.",
    );
  });

  it("shows a group with too few days as a count, never as a number", async () => {
    const file = copy() as { wind: unknown[] };
    file.wind[2] = { days: 12 };
    winters(file);
    const wind = await screen.findByRole("table", { name: /brzini vjetra/ });
    const windy = within(wind).getByRole("cell", { name: /≥ 4 m\/s: premalo dana/ });
    expect(windy).toHaveTextContent("premalo dana");
    expect(windy).toHaveTextContent("12 dana");
    expect(windy).not.toHaveAttribute("data-step");
    expect(within(wind).getByRole("cell", { name: /< 2 m\/s: medijan 32,2/ })).toBeInTheDocument();
  });

  it("says which days the months and the worst week are made of, so neither reads as this year (owner, 2026-12-21)", async () => {
    winters(AIR_PATTERNS_RAW);
    expect(
      await screen.findByText(
        "Svaki mjesec zbraja iste mjesece svih godina: validirani dani 2012.–2025. Ne mijenja se s datumom.",
      ),
    ).toBeVisible();
    expect(
      // a Croatian date ends in its own full stop
      screen.getByText(
        "Najgori zimski tjedan u cijelom nizu mjerenja, ne nedavni. Prikazano: 27. prosinca 2015. – 16. siječnja 2016.",
      ),
    ).toBeVisible();
  });

  it("draws the months, each winter, weekdays against weekends, and the worst week one unit per chart", async () => {
    winters(AIR_PATTERNS_RAW);
    const months = await screen.findByRole("img", { name: /po mjesecu, Zagreb/ });
    expect(months.getAttribute("data-values")?.split("|").slice(0, 3)).toEqual(["26.8", "21.7", "16.8"]);
    const seasons = screen.getByRole("columnheader", { name: "Zima" }).closest("table");
    if (!seasons) throw new Error("the winters table");
    expect(within(seasons).getByRole("columnheader", { name: "Dana > 25" })).toBeInTheDocument();
    expect(within(seasons).getByRole("rowheader", { name: "2015/16" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "PM2.5 SPO 676, zima" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: /NO₂ SPO 402, cijela godina/ })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Najgori tjedan: od 3\. siječnja 2016\./ }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: /^Dnevni PM2.5 u tri tjedna/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^Srednja dnevna temperatura/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /granični sloj u tri tjedna/ })).toHaveAttribute(
      "data-lines",
      "Najviši granični sloj (m)|Najniži granični sloj (m)",
    );
    expect(screen.getByRole("img", { name: /brzina vjetra u tri tjedna/ })).toBeInTheDocument();
    expect(screen.getByText(/Podudaranje nije uzrok/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ERA5 reanalysis/ })).toHaveAttribute(
      "href",
      "https://open-meteo.com/",
    );
  });

  it("marks a partial winter and says why, and marks the worst day of the worst week", async () => {
    winters(AIR_PATTERNS_RAW);
    const seasons = (await screen.findByRole("columnheader", { name: "Zima" })).closest("table");
    if (!seasons) throw new Error("the winters table");
    // Zagreb's first winter was measured from 31 December 2012: 60 of its 90 days
    expect(within(seasons).getByRole("rowheader", { name: "2012/13*" })).toBeInTheDocument();
    expect(within(seasons).getByRole("rowheader", { name: "2013/14" })).toBeInTheDocument();
    expect(
      screen.getByText(/^\* Nepotpuna zima, mjereno manje od 85 % njezinih dana: 2012\/13 \(60 od 90 dana\)/),
    ).toHaveTextContent("direktive 2024/2881 (Prilog V)");
    // 3 January 2016 onwards in Zagreb; its worst day, 8 January, is the 13th of the three weeks
    expect(await screen.findByRole("img", { name: /^Dnevni PM2.5 u tri tjedna/ })).toHaveAttribute(
      "data-mark",
      "12",
    );
  });

  it("speaks English with the English texts", async () => {
    winters(AIR_PATTERNS_RAW, "en");
    expect(await screen.findByRole("cell", { name: /^< 0 °C, < 400 m: median 53.9/ })).toHaveTextContent(
      "81 days",
    );
  });

  it("says when a city has no patterns yet, and offers a retry when loading fails", async () => {
    winters(null);
    expect(await screen.findByRole("alert")).toHaveTextContent("još nisu objavljeni");
    expect(screen.queryByRole("button", { name: "Pokušaj ponovno" })).toBeNull();
  });

  it("offers to try again when the file cannot be read", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValue(new Response(JSON.stringify(AIR_PATTERNS_RAW)));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    renderWithI18n(<AirWinters city={{ id: "zagreb", name: "Zagreb" }} dataBaseUrl={BASE} theme="dark" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Zimski obrasci nisu se učitali.");
    await user.click(screen.getByRole("button", { name: "Pokušaj ponovno" }));
    expect(
      await screen.findByRole("table", { name: /prema srednjoj dnevnoj temperaturi/ }),
    ).toBeInTheDocument();
  });
});
