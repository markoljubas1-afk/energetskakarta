import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { PeriodRow } from "../seo/energyPages";
import { renderWithI18n } from "../test/render";
import { MonthCardView } from "./MonthCardPanel";

function row(period: string, scale = 1): PeriodRow {
  const byTech = { hydro: 500 * scale, pumped_storage: 40 * scale, solar: 60 * scale, gas: 300 * scale };
  return {
    period,
    total: 900 * scale,
    renewable: 560 * scale,
    share: 560 / 900,
    load: 1500 * scale,
    coverage: 1,
    loadCoverage: 1,
    complete: true,
    byTech,
  };
}
const months = (year: number, last: number, scale = 1): [string, PeriodRow][] =>
  Array.from({ length: last }, (_, i) => {
    const period = `${String(year)}-${String(i + 1).padStart(2, "0")}`;
    return [period, row(period, scale)];
  });
const ROWS = new Map([...months(2025, 12), ...months(2026, 11, 2)]);
const NOW = new Date("2026-12-21T10:00:00Z");

const view = (rows = ROWS, month: string | null = null) =>
  renderWithI18n(
    <MonthCardView rows={rows} prices={null} updatedAt="2026-12-21T06:00:00Z" now={NOW} month={month} />,
  );

describe("MonthCardView", () => {
  it("shows the newest month's card: the report's own picture, its words, and the ways to pass it on", () => {
    view();
    const picture = screen.getByRole("img", {
      name: /^Hrvatska energetika u brojkama: siječanj–studeni 2026\./,
    });
    expect(picture).toHaveAttribute("src", "/izvjestaji/2026-11/kartica.png");
    expect(screen.getByRole("combobox", { name: "Mjesec" })).toHaveValue("2026-11");
    const save = screen.getByRole("link", { name: "Preuzmi sliku (PNG)" });
    expect(save).toHaveAttribute("href", "/izvjestaji/2026-11/kartica.png");
    expect(save).toHaveAttribute("download", "gridatlas-kartica-2026-11.png");
    expect(screen.getByRole("link", { name: "Otvori izvještaj" })).toHaveAttribute(
      "href",
      "/izvjestaji/2026-11/",
    );
    // the figures as sentences, for those who cannot see the picture and for copying
    expect(screen.getAllByRole("listitem").length).toBeGreaterThan(2);
  });

  it("changes month, and opens on the month it is asked for", async () => {
    const user = userEvent.setup();
    view(ROWS, "2026-03");
    expect(screen.getByRole("combobox", { name: "Mjesec" })).toHaveValue("2026-03");
    await user.selectOptions(screen.getByRole("combobox", { name: "Mjesec" }), "2025-12");
    expect(screen.getByRole("img", { name: /^Hrvatska energetika u 2025\./ })).toHaveAttribute(
      "src",
      "/izvjestaji/2025-12/kartica.png",
    );
  });

  it("copies the card's words with the source and the report's address", async () => {
    const user = userEvent.setup();
    // user-event puts a clipboard of its own on `navigator`: watch what is written to it
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    view();
    await user.click(screen.getByRole("button", { name: "Kopiraj tekst" }));
    const copied = String(writeText.mock.calls[0]?.[0]);
    expect(copied).toContain(
      "Hrvatska energetika u brojkama: siječanj–studeni 2026. prema istom razdoblju 2025.",
    );
    expect(copied).toMatch(
      /Izvor: GridAtlas \([^)]+\), prema podacima ENTSO-E Transparency Platform; stanje /,
    );
    expect(copied).toContain("/izvjestaji/2026-11/");
    expect(await screen.findByText("Kopirano.")).toBeVisible();
    writeText.mockRestore();
  });

  it("gives a ready citation", async () => {
    const user = userEvent.setup();
    view();
    await user.click(screen.getByRole("button", { name: "Citiraj" }));
    expect(screen.getByText(/^Izvor: GridAtlas/)).toBeVisible();
  });

  it("says so when a month's picture is not there, and when no month has a card", () => {
    view();
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("alert")).toHaveTextContent("Slika za ovaj mjesec nije objavljena.");
    expect(screen.queryByRole("link", { name: "Preuzmi sliku (PNG)" })).toBeNull();
  });

  it("has nothing to show without a month that has a card", () => {
    view(new Map());
    expect(screen.getByRole("status")).toHaveTextContent("Još nema mjeseca s karticom.");
  });
});
