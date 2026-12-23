import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Page } from "../state/url";
import { renderWithI18n } from "../test/render";
import { Header } from "./Header";

function header(page: "map" | "energy", search: React.ReactNode) {
  const { container } = renderWithI18n(
    <Header
      theme="light"
      page={page}
      pages={["map", "energy"]}
      onPage={vi.fn()}
      onToggleTheme={vi.fn()}
      onToggleLang={vi.fn()}
    >
      {search}
    </Header>,
  );
  const row = container.querySelector("header > div:nth-of-type(2)");
  if (!row) throw new Error("the header has a search row");
  return row;
}

describe("Header", () => {
  it("holds the search's row on the map before the search arrives, so the page does not jump when it does", () => {
    // the search comes with the data; measured on a phone on 22 December 2026 the header grew by 44 px
    const waiting = header("map", null);
    expect(waiting).toBeEmptyDOMElement();
    expect(waiting).toHaveAttribute("data-reserve");
  });

  it("holds no row on a page that has no search", () => {
    const energy = header("energy", <input aria-label="search" />);
    expect(energy).toBeEmptyDOMElement();
    expect(energy).not.toHaveAttribute("data-reserve");
  });
});

describe("Header on a phone", () => {
  function phone(page: Page, onPage = vi.fn()) {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query === "(max-width: 480px)",
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    renderWithI18n(
      <Header
        theme="light"
        page={page}
        pages={["map", "energy", "compare", "air"]}
        onPage={onPage}
        onToggleTheme={vi.fn()}
        onToggleLang={vi.fn()}
      >
        {null}
      </Header>,
    );
    return onPage;
  }
  const names = (group: string) =>
    within(screen.getByRole("group", { name: group }))
      .getAllByRole("button")
      .map((button) => button.textContent);

  it("keeps the map's header to two buttons, with no second row", () => {
    phone("map");
    expect(names("Prikaz")).toEqual(["Karta", "Proizvodnja kroz vrijeme"]);
    expect(screen.queryByRole("group", { name: "Grafovi" })).toBeNull();
  });

  it("names every chart page off the map, so the comparisons and the air are one tap away", () => {
    const onPage = phone("compare");
    expect(names("Grafovi")).toEqual(["Proizvodnja kroz vrijeme", "Usporedbe", "Zrak"]);
    expect(screen.getByRole("button", { name: "Usporedbe" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Zrak" }));
    expect(onPage).toHaveBeenCalledWith("air");
  });
});
