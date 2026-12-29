import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defaultState, type AppState, type CompareState } from "../state/url";
import { renderWithI18n, routeFetch } from "../test/render";
import { CompareView } from "./CompareView";

// Chart.js needs a real canvas; the chart only receives props here. The tooltip's lines are written out per column.
vi.mock("../energy/charts", () => ({
  StackedChart: (props: {
    labels: string[];
    description: string;
    note: (index: number) => string | null;
    marked?: readonly number[];
    everyLabel?: boolean;
  }) => (
    <div
      role="img"
      aria-label={props.description}
      data-labels={props.labels.join("|")}
      data-marked={(props.marked ?? []).map((index) => props.labels[index]).join("|")}
      data-every={String(props.everyLabel ?? false)}
    >
      {props.labels.map((label, index) => (
        <pre key={label} data-testid={`note-${label}`}>
          {props.note(index)}
        </pre>
      ))}
    </div>
  ),
}));

const blob = (key: string) => ({ key, sha256: "0".repeat(64), bytes: 1 });
const POINTER = {
  version: 1,
  updatedAt: "2026-01-16T05:30:00+00:00",
  unit: "MWh",
  timezone: "Europe/Zagreb",
  countries: ["HR", "XK"],
  years: { "2025": blob("energy/daily/2025-aaaaaaaaaaaa.json") },
  periods: blob("energy/periods-bbbbbbbbbbbb.json"),
};
const YEARS = ["2023", "2024", "2025"];
const MONTHS = YEARS.flatMap((year) =>
  Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`),
);

/** Every period alike, in invented MWh; a source with 0 is reported and empty. */
const country = (mix: Record<string, number>) => {
  const block = (periods: string[]) => ({
    periods,
    generation: Object.fromEntries(
      Object.entries(mix).map(([tech, value]) => [tech, periods.map(() => value)]),
    ),
    consumption: {},
    load: periods.map(() => 1_000),
    coverage: { generation: periods.map(() => 1), load: periods.map(() => 1) },
  });
  return { months: block(MONTHS), years: block(YEARS) };
};
const PERIODS = {
  version: 1,
  unit: "MWh",
  countries: {
    // nine sources, some 1,000 MWh, of oil a trace: coal (7 %) and what is smaller fall into the group
    HR: country({
      hydro: 300,
      wind: 200,
      gas: 150,
      solar: 100,
      nuclear: 90,
      coal: 70,
      biomass: 50,
      geothermal: 40,
      oil: 1,
    }),
    // one source: the group has nothing to say here
    XK: country({ lignite: 500, oil: 0 }),
  },
};

function Harness({ initial }: { initial?: Partial<CompareState> }) {
  const [state, setState] = useState<AppState>(() => {
    const base = defaultState("hr");
    return { ...base, page: "compare", compare: { ...base.compare, area: "HR", ...initial } };
  });
  return (
    <>
      <output data-testid="years">{state.compare.years?.join(",")}</output>
      <output data-testid="period">{state.compare.period}</output>
      <output data-testid="duel">{JSON.stringify(state.compare.duel)}</output>
      <CompareView
        dataBaseUrl={new URL("https://data.test/")}
        compare={state.compare}
        setState={setState}
        theme="light"
      />
    </>
  );
}

const card = async (name: string) => {
  const region = await screen.findByRole("region", { name });
  const chart = await within(region).findByRole("img");
  return { region, chart, note: (label: string) => within(chart).getByTestId(`note-${label}`).textContent };
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(routeFetch({ "energy/current.json": POINTER, "periods-bbbbbbbbbbbb.json": PERIODS })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CompareView", () => {
  it("opens with a duel: both shares, every source, and the month the slider rests on in the address", async () => {
    renderWithI18n(<Harness />);
    const duel = await screen.findByRole("region", { name: "Dvoboj" });
    expect(screen.getAllByRole("region")[0]).toBe(duel);
    expect(
      within(duel)
        .getByRole("heading")
        .textContent.replace(/\p{Zs}/gu, " "),
    ).toBe("Prosinac 2025.: Hrvatska 68,9 % obnovljive struje, Kosovo 0,0 %");
    // Croatia reports no lignite and Kosovo no hydro: a dash, never zero
    const row = (source: string) =>
      within(duel)
        .getByRole("rowheader", { name: source })
        .parentElement?.textContent.replace(/\p{Zs}/gu, " ");
    expect(row("Lignit")).toBe("–Lignit100,0 %");
    expect(row("Hidro")).toBe("30,0 %Hidro–");

    const slider = within(duel).getByRole("slider", { name: "Mjesec" });
    fireEvent.change(slider, { target: { value: "0" } });
    expect(slider).toHaveAttribute("aria-valuetext", "siječanj 2023.");
    await waitFor(() => {
      expect(screen.getByTestId("duel")).toHaveTextContent(
        '{"vs":"XK","period":"2023-01","measure":"share"}',
      );
    });
  });

  it("meets the same area a year earlier, in amounts, and keeps the month it was on", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Harness />);
    const duel = await screen.findByRole("region", { name: "Dvoboj" });
    await user.selectOptions(within(duel).getByRole("combobox", { name: "Usporedi s" }), "prev");
    await user.click(within(duel).getByRole("button", { name: "Količina" }));
    expect(screen.getByTestId("duel")).toHaveTextContent('{"vs":"prev","period":"2025-12","measure":"mwh"}');
    expect(within(duel).getByRole("columnheader", { name: "Prosinac 2024." })).toBeInTheDocument();
  });

  it("names every column of the month and the countries, and marks the ones the sentence is about", async () => {
    renderWithI18n(<Harness initial={{ unit: "year" }} />);
    const month = await card("Jedan mjesec kroz godine");
    expect(month.chart.dataset).toMatchObject({
      labels: "2023|2024|2025",
      marked: "2024|2025",
      every: "true",
    });
    const countries = await card("Zemlje usporedno");
    expect(countries.chart.dataset).toMatchObject({
      labels: "Hrvatska|Kosovo",
      marked: "Hrvatska",
      every: "true",
    });
  });

  it("gives the grouped sources' figures for the column, largest first, and only those it has", async () => {
    renderWithI18n(<Harness initial={{ unit: "year" }} />);
    const countries = await card("Zemlje usporedno");
    expect(countries.note("Hrvatska")).toMatch(
      /Ostali izvori:\nUgljen: 7 %\nBiomasa: 5 %\nGeotermalna: 4 %$/,
    );
    expect(countries.note("Kosovo")).not.toContain("Ostali izvori");
    const month = await card("Jedan mjesec kroz godine");
    expect(month.note("2025")).toMatch(/Ostali izvori:\nBiomasa: 50 MWh\nGeotermalna: 40 MWh\nNafta: 1 MWh$/);
  });

  it("changes the countries' year with its buttons", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={{ unit: "year" }} />);
    const { region } = await card("Zemlje usporedno");
    const years = within(region).getByRole("group", { name: "Godina" });
    expect(within(years).getByRole("button", { pressed: true })).toHaveTextContent("2025");
    await user.click(within(years).getByRole("button", { name: "2023" }));
    expect(within(years).getByRole("button", { pressed: true })).toHaveTextContent("2023");
    expect(screen.getByTestId("period")).toHaveTextContent("2023");
  });

  it("says the difference for a source that gave next to nothing in the first year, and why", async () => {
    const periods = structuredClone(PERIODS);
    // 12 MWh of oil in some 12,000 the year before, 204 now: "+1.600 %" would read as a surge
    periods.countries.HR.months.generation.oil = MONTHS.map((month) => (month < "2025" ? 1 : 17));
    vi.stubGlobal(
      "fetch",
      vi.fn(routeFetch({ "energy/current.json": POINTER, "periods-bbbbbbbbbbbb.json": periods })),
    );
    renderWithI18n(<Harness initial={{ years: ["2024", "2025"] }} />);
    const { region } = await card("Godina prema godini");
    const oil = within(region).getByRole("rowheader", { name: "Nafta" }).closest("tr");
    expect(oil).toHaveTextContent(/\+192\sMWh/);
    expect(oil).not.toHaveTextContent("%");
    expect(within(region).getByRole("rowheader", { name: "Hidro" }).closest("tr")).toHaveTextContent("0 %");
    expect(within(region).getByText(/promjena je razlika u količini, a ne postotak/)).toBeInTheDocument();
  });

  it("swaps the two years when the same one is picked twice", async () => {
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={{ years: ["2024", "2025"] }} />);
    const { region } = await card("Godina prema godini");
    const first = within(region).getByRole("group", { name: "Prva godina" });
    await user.click(within(first).getByRole("button", { name: "2025" }));
    await waitFor(() => {
      expect(screen.getByTestId("years")).toHaveTextContent("2025,2024");
    });
  });
});
