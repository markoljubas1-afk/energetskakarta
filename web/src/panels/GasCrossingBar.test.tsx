import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { GasFlows } from "../data/gasFlows";
import { renderWithI18n } from "../test/render";
import { GasCrossingBar } from "./GasCrossingBar";

const FLOWS: GasFlows = {
  version: 1,
  generatedAt: "2026-11-27T02:00:00+00:00",
  source: "ENTSOG Transparency Platform",
  sourceUrl: "https://transparency.entsog.eu/",
  unit: "kWh/d",
  days: ["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"],
  countries: {},
  missing: [],
  borders: [
    {
      id: "rogatec",
      label: "Rogatec",
      country: "HR",
      neighbour: "SI",
      operator: "Plinacro Ltd",
      points: ["ITP-00042"],
      place: {
        lon: 15.75,
        lat: 46.21,
        source: "openstreetmap",
        sourceId: "way/1",
        license: "ODbL-1.0",
        retrievedAt: "2026-11-27",
        what: "where the pipeline crosses the border",
      },
      inside: [15.75, 46.1],
      netKwhPerDay: [-25e6, 10e6, null, 0],
      status: ["P", "P", null, "C"],
    },
  ],
};

describe("a gas border crossing's card", () => {
  it("names the crossing and the day's flow, and charts the days, the shown one marked", () => {
    const onClose = vi.fn();
    const { container } = renderWithI18n(
      <GasCrossingBar flows={FLOWS} id="rogatec" day="2026-11-24" onClose={onClose} />,
    );
    const card = screen.getByRole("region", { name: "Rogatec" });
    expect(card).toHaveTextContent("Hrvatska – Slovenija · Plinacro Ltd");
    expect(card).toHaveTextContent("Hrvatska → Slovenija: 25 GWh");
    expect(card).toHaveTextContent("zadnjih 4 dana");
    // a bar for each day with a flow: none for the day without a figure, none for the day with nothing
    const bars = container.querySelectorAll("rect");
    expect(bars).toHaveLength(2);
    // out of Croatia: below the axis, which sits where the two ways' largest days (10 up, 25 down) put it
    const axis = Number(container.querySelector("line")?.getAttribute("y1"));
    expect(axis).toBeCloseTo(2 + (80 * 10) / 35, 6);
    expect(Number(bars[0]?.getAttribute("y"))).toBeCloseTo(axis, 6);
    expect(Number(bars[1]?.getAttribute("y")) + Number(bars[1]?.getAttribute("height"))).toBeCloseTo(axis, 6);
    expect(bars[0]?.getAttribute("class")).toMatch(/chosen/);
    expect(bars[1]?.getAttribute("class") ?? "").not.toMatch(/chosen/);
    expect(
      within(card).getByRole("img", {
        name: "Ukupno prema zemlji Hrvatska: 10 GWh; prema zemlji Slovenija: 25 GWh.",
      }),
    ).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Zatvori granični prijelaz" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("says when the shown day has no figure, and shows nothing for a crossing it does not know", () => {
    renderWithI18n(<GasCrossingBar flows={FLOWS} id="rogatec" day="2026-11-26" onClose={vi.fn()} />);
    expect(screen.getByRole("region", { name: "Rogatec" })).toHaveTextContent("za taj dan nema podatka");
    const { container } = renderWithI18n(
      <GasCrossingBar flows={FLOWS} id="nowhere" day="2026-11-26" onClose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
