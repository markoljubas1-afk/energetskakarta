import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SAMPLE_LNG } from "../data/lngTerminals.fixture";
import { renderWithI18n } from "../test/render";
import { LngBar } from "./LngBar";

const ready = { status: "ready", value: { kind: "ready", lng: SAMPLE_LNG } } as const;

describe("LngBar", () => {
  it("opens Croatia's terminal with its send-out, its tanks, a year before and its source", () => {
    renderWithI18n(<LngBar data={ready} onClose={() => undefined} />);
    const bar = screen.getByRole("region", { name: "LNG terminali: koliko isporučuju" });
    expect(within(bar).getByText("Krk LNG Terminal (FSRU LNG CROATIA)")).toBeVisible();
    expect(bar).toHaveTextContent("92,3 %");
    expect(bar).toHaveTextContent("92,3 % deklariranog kapaciteta isporuke");
    expect(bar).toHaveTextContent("isporuka u mrežu 94,5 GWh/dan");
    expect(bar).toHaveTextContent("u spremnicima 126,6 od 140 tis. m³ LNG-a");
    // 815.3 GWh at 94.5 GWh a day: a calculation, and it says so
    expect(bar).toHaveTextContent(
      "zaliha dovoljna za 9 dana uz današnju isporuku i bez novog tereta (izračun)",
    );
    expect(bar).toHaveTextContent("isti dan lani: 102,4 GWh/dan (100 %)");
    expect(bar).toHaveTextContent("plutajući terminal (FSRU)");
    // the Italian terminals wait behind one line
    expect(within(bar).getByText("Terminali u drugim zemljama (2)")).toBeVisible();
    expect(within(bar).getByText("Ravenna LNG Terminal (FSRU BW Singapore)")).not.toBeVisible();
    // GIE asks to be named wherever its data is shown
    expect(within(bar).getByRole("link", { name: SAMPLE_LNG.attribution })).toHaveAttribute(
      "href",
      "https://alsi.gie.eu/",
    );
  });

  it("opens a terminal clicked on the map first, and gives no days to empty when nothing is sent out", () => {
    renderWithI18n(<LngBar data={ready} onClose={() => undefined} picked="59WBWSINGAPORERX" />);
    const items = screen.getAllByRole("listitem");
    const first = items[0];
    expect(first).toHaveTextContent("Ravenna LNG Terminal (FSRU BW Singapore)");
    expect(first).toHaveAttribute("data-picked");
    expect(first).toHaveTextContent("isporuka u mrežu 0 GWh/dan");
    expect(first).not.toHaveTextContent("dovoljna za");
  });

  it("closes the gas layer, and shows nothing without a document", () => {
    const onClose = vi.fn();
    renderWithI18n(<LngBar data={ready} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Zatvori sloj plina" }));
    expect(onClose).toHaveBeenCalledOnce();
    const { container } = renderWithI18n(
      <LngBar data={{ status: "ready", value: { kind: "none" } }} onClose={onClose} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe("LngBar inside the gas card", () => {
  it("gives its title as a sub-heading and leaves closing to the card", () => {
    renderWithI18n(<LngBar data={ready} onClose={() => undefined} embedded />);
    expect(screen.getByRole("heading", { level: 3, name: "LNG terminali: koliko isporučuju" })).toBeVisible();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zatvori sloj plina" })).toBeNull();
  });
});
