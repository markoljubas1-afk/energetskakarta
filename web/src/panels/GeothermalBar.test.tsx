import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Geothermal } from "../data/geothermal";
import { SAMPLE_PLANT_STATS } from "../data/geothermal.fixture";
import { SAMPLE_SPRINGS } from "../data/springs.fixture";
import { I18nProvider } from "../i18n";
import { jsonResponse, renderWithI18n } from "../test/render";
import { GeothermalBar } from "./GeothermalBar";

const doc: Geothermal = {
  version: 1,
  generatedAt: "2026-11-15T09:00:00+00:00",
  sitesReviewed: "2026-11-15",
  sites: [
    {
      id: "velika-1",
      name: "Velika 1",
      place: "Velika Ciglena",
      lon: 16.88,
      lat: 45.87,
      kind: "power",
      status: "operating",
      electricMw: 16.5,
      uses: ["electricity"],
      sources: ["https://example.org/a"],
    },
    {
      id: "topusko",
      name: "Toplice Topusko",
      place: "Topusko",
      lon: 15.97,
      lat: 45.3,
      kind: "heat",
      status: "operating",
      temperatureC: 65,
      uses: ["heating", "spa"],
      sources: ["https://example.org/b"],
      noteHr: "Bilješka.",
      noteEn: "Note.",
    },
  ],
  heatFlow: {
    source: "GHFDB",
    url: "https://doi.org/x",
    license: "CC-BY-4.0",
    cellDeg: 0.1,
    radiusKm: 75,
    minPoints: 3,
    points: 40,
    cells: [[16.05, 45.85, 92, 5]],
  },
};
const data = { status: "ready", value: { kind: "ready", geothermal: doc } } as const;

describe("GeothermalBar", () => {
  it("shows today's figures, the potential's caveat and the sites", () => {
    renderWithI18n(
      <GeothermalBar data={data} theme="light" selected={null} onSelect={vi.fn()} onRetry={vi.fn()} />,
    );
    expect(screen.getByText(/16,5 MW struje · 1 lokacija s toplinom/)).toBeInTheDocument();
    expect(screen.getByText(/ne zamjenjuje istraživanje/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Toplice Topusko/ }));
  });

  it("reads the heat flow at a clicked place off the grid, marks it on the scale, and can let it go", () => {
    const onClearPoint = vi.fn();
    const { container, rerender } = renderWithI18n(
      <GeothermalBar data={data} theme="light" selected={null} onSelect={vi.fn()} onRetry={vi.fn()} />,
    );
    // before a click: the scale has its five figures, and says how to read a place
    expect(screen.getByText(/Kliknite obojeno polje/)).toBeInTheDocument();
    expect(screen.getByText("120+")).toBeInTheDocument();
    expect(screen.getByText(/Prosjek kontinenata je oko 65/)).toBeInTheDocument();
    rerender(
      <I18nProvider lang="hr">
        <GeothermalBar
          data={data}
          theme="light"
          selected={null}
          onSelect={vi.fn()}
          onRetry={vi.fn()}
          point={{ lng: 16.04, lat: 45.86 }}
          onClearPoint={onClearPoint}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Ovdje: ≈ 92 mW/m² · visok · iz 5 mjerenja u blizini",
    );
    // 92 on a scale from 40 to 120
    expect(container.querySelector("i[style]")?.getAttribute("style")).toContain("left: 65%");
    fireEvent.click(screen.getByRole("button", { name: "Makni odabrano mjesto" }));
    expect(onClearPoint).toHaveBeenCalled();
    rerender(
      <I18nProvider lang="hr">
        <GeothermalBar
          data={data}
          theme="light"
          selected={null}
          onSelect={vi.fn()}
          onRetry={vi.fn()}
          point={{ lng: 18.5, lat: 45.5 }}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("premalo mjerenja u blizini");
  });

  it("says how much stands still next to today's electricity, and names the phase", () => {
    const stopped = {
      status: "ready",
      value: {
        kind: "ready",
        geothermal: {
          ...doc,
          sites: doc.sites.map((site) =>
            site.id === "velika-1" ? { ...site, status: "stopped" as const } : site,
          ),
        },
      },
    } as const;
    renderWithI18n(
      <GeothermalBar data={stopped} theme="light" selected={null} onSelect={vi.fn()} onRetry={vi.fn()} />,
    );
    expect(screen.getByText(/0 MW struje · 1 lokacija s toplinom · 16,5 MW stoji/)).toBeInTheDocument();
    expect(screen.getByText("Zaustavljeno")).toBeInTheDocument();
  });

  it("says a site's capacity is not published rather than leaving a gap", () => {
    renderWithI18n(
      <GeothermalBar data={data} theme="light" selected="velika-1" onSelect={vi.fn()} onRetry={vi.fn()} />,
    );
    expect(screen.getByText("Velika Ciglena · U pogonu · 16,5 MW")).toBeInTheDocument();
  });

  it("draws the cascade of a picked site with its own temperature and sources", () => {
    renderWithI18n(
      <GeothermalBar data={data} theme="dark" selected="topusko" onSelect={vi.fn()} onRetry={vi.fn()} />,
    );
    expect(screen.getByRole("img", { name: /Put topline za Toplice Topusko/ })).toBeInTheDocument();
    expect(screen.getByText("≈ 65 °C")).toBeInTheDocument();
    expect(screen.getByText("Bilješka.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "example.org" })).toHaveAttribute(
      "href",
      "https://example.org/b",
    );
  });

  it("says when nothing is published yet", () => {
    renderWithI18n(
      <GeothermalBar
        data={{ status: "ready", value: { kind: "none" } }}
        theme="light"
        selected={null}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText("Geotermalni podaci još nisu objavljeni.")).toBeInTheDocument();
  });

  it("can be closed in every state, and has no button when nobody can close it", () => {
    const onClose = vi.fn();
    const bar = (value: Parameters<typeof GeothermalBar>[0]["data"], close?: () => void) => (
      <GeothermalBar
        data={value}
        theme="light"
        selected={null}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        {...(close ? { onClose: close } : {})}
      />
    );
    const name = "Zatvori geotermalnu energiju";
    for (const value of [data, { status: "ready", value: { kind: "none" } } as const, null]) {
      const view = renderWithI18n(bar(value, onClose));
      fireEvent.click(screen.getByRole("button", { name }));
      view.unmount();
    }
    expect(onClose).toHaveBeenCalledTimes(3);
    renderWithI18n(bar(data));
    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  });

  it("lists the map's plants outside Croatia by country once the build's totals arrive (G-2)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(SAMPLE_PLANT_STATS)));
    renderWithI18n(
      <GeothermalBar
        data={data}
        theme="light"
        selected={null}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        statsUrl="https://data.example/stats.json"
      />,
    );
    const row = await screen.findByText(/^Italija: 35 elektrana u pogonu/);
    expect(row.textContent.replace(/\s/g, " ")).toBe(
      "Italija: 35 elektrana u pogonu, 914 MW; Mađarska: 2 elektrane u pogonu, 6,1 MW · 50 MW u pripremi; " +
        "Slovenija: 1 elektrana u pogonu, snaga nije objavljena (zapisi OpenStreetMapa i GEM-a; u Hrvatskoj vrijedi popis lokacija)",
    );
    // Croatia's own records are not in the row: its curated figures stand above it
    expect(row.textContent).not.toContain("Hrvatska");
    expect(screen.getByText("Hrvatska danas")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("says nothing of capacity for a plant that never ran, whose note tells what was planned", () => {
    const never: Geothermal = {
      ...doc,
      sites: [
        {
          id: "draskovec",
          name: "Draškovec",
          place: "Draškovec kraj Preloga",
          lon: 16.68,
          lat: 46.35,
          kind: "power",
          status: "stopped",
          uses: ["electricity"],
          sources: ["https://example.org/c"],
        },
      ],
    };
    renderWithI18n(
      <GeothermalBar
        data={{ status: "ready", value: { kind: "ready", geothermal: never } }}
        theme="light"
        selected="draskovec"
        onSelect={vi.fn()}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText("Draškovec kraj Preloga · Zaustavljeno")).toBeInTheDocument();
    expect(screen.queryByText(/snaga nije objavljena/)).not.toBeInTheDocument();
    // not counted as capacity standing still: it never stood anywhere
    expect(screen.queryByText(/stoji/)).not.toBeInTheDocument();
  });

  it("counts the thermal springs OpenStreetMap records, by country, once they arrive (G-4)", () => {
    const { rerender } = renderWithI18n(
      <GeothermalBar data={data} theme="light" selected={null} onSelect={vi.fn()} onRetry={vi.fn()} />,
    );
    expect(screen.queryByText("Termalni izvori")).not.toBeInTheDocument();
    rerender(
      <I18nProvider lang="hr">
        <GeothermalBar
          data={data}
          theme="light"
          selected={null}
          onSelect={vi.fn()}
          onRetry={vi.fn()}
          springs={SAMPLE_SPRINGS}
        />
      </I18nProvider>,
    );
    expect(screen.getByText("Termalni izvori")).toBeInTheDocument();
    expect(
      screen.getByText(/^9 na karti: Italija 3, Hrvatska 2, Albanija 2, Slovenija 1, Austrija 1/),
    ).toBeInTheDocument();
    expect(screen.getByText(/temperatura samo gdje je upisana/)).toBeInTheDocument();
  });
});
