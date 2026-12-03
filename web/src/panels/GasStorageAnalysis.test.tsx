import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { StorageDays } from "../data/storageDays";
import { renderWithI18n } from "../test/render";
import { GasStorageAnalysis } from "./GasStorageAnalysis";

vi.mock("../energy/charts", () => ({
  LinesChart: (props: { lines: { label: string }[]; description: string }) => (
    <div role="img" aria-label={props.description} data-lines={props.lines.map((l) => l.label).join("|")} />
  ),
}));

function span(from: string, to: string): string[] {
  const days: string[] = [];
  for (let date = new Date(`${from}T00:00:00Z`); date.toISOString().slice(0, 10) <= to;) {
    days.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return days;
}

const DAYS = span("2025-10-01", "2026-12-02");
const series = (full: (day: string) => number, draw: number) => ({
  full: DAYS.map(full),
  storedTwh: DAYS.map(() => 3),
  injectionGwh: DAYS.map(() => 0),
  withdrawalGwh: DAYS.map(() => draw),
  estimated: DAYS.map(() => false),
});
const STORAGE: StorageDays = {
  version: 1,
  generatedAt: "2026-12-03T19:30:00+00:00",
  source: "GIE AGSI",
  sourceUrl: "https://agsi.gie.eu/",
  attribution: "GIE (Gas Infrastructure Europe), AGSI platform",
  license: "GIE-AGSI-attribution",
  start: "2025-10-01",
  days: DAYS,
  // Croatia: 73.4 % now, 67.1 % a year ago; Austria flat at 60 %
  countries: {
    AT: series(() => 60, 0),
    HR: series((day) => (day === "2026-12-02" ? 73.4 : day === "2025-12-02" ? 67.1 : 70), 38),
  },
};
const ready = { status: "ready", value: { kind: "ready", storage: STORAGE } } as const;

describe("GasStorageAnalysis", () => {
  it("compares Croatia today with the same day last year and draws both seasons", async () => {
    renderWithI18n(<GasStorageAnalysis data={ready} theme="light" onRetry={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Hrvatska" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("73,4 %")).toBeInTheDocument();
    expect(screen.getByText("67,1 %")).toBeInTheDocument();
    expect(screen.getByText("+6,3 postotnih bodova")).toBeInTheDocument();
    expect(
      screen.getByText("povlači se 38 GWh/dan; lani u isto vrijeme povlači se 38 GWh/dan"),
    ).toBeInTheDocument();
    const chart = await screen.findByRole("img", { name: /Popunjenost skladišta \(Hrvatska\)/ });
    expect(chart).toHaveAttribute("data-lines", "2026./27.|2025./26.");
    expect(screen.getByRole("link", { name: STORAGE.attribution })).toHaveAttribute(
      "href",
      STORAGE.sourceUrl,
    );
  });

  it("switches country, and shows the month-ends of both seasons", () => {
    renderWithI18n(<GasStorageAnalysis data={ready} theme="dark" onRetry={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Austrija" }));
    expect(screen.getAllByText("60 %").length).toBeGreaterThan(0);
    expect(screen.getByText("bez neto promjene; lani u isto vrijeme bez neto promjene")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Kraj mjeseca"));
    const october = screen.getByRole("rowheader", { name: /lis/i });
    expect(october.parentElement).toHaveTextContent(/60 %.*60 %/);
  });

  it("says when the series is not there yet, and offers a retry when it failed", () => {
    const onRetry = vi.fn();
    const view = renderWithI18n(
      <GasStorageAnalysis
        data={{ status: "ready", value: { kind: "none" } }}
        theme="light"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText(/još nije objavljen/)).toBeInTheDocument();
    view.unmount();
    renderWithI18n(
      <GasStorageAnalysis
        data={{ status: "error", error: new Error("x") }}
        theme="light"
        onRetry={onRetry}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovno" }));
    expect(onRetry).toHaveBeenCalled();
  });
});
