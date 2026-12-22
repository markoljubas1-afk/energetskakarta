import { describe, expect, it, vi } from "vitest";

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
