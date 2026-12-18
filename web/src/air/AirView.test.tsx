import { screen } from "@testing-library/react";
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

function page(city: string | null, routes: Record<string, unknown>) {
  vi.stubGlobal("fetch", vi.fn(routeFetch(routes)));
  const setState = vi.fn<(update: (state: AppState) => AppState) => void>();
  renderWithI18n(<AirView dataBaseUrl={BASE} city={city} setState={setState} theme="light" />);
  return setState;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the air page (Z3b)", () => {
  it("lists the published cities and shows the first one's winters in cards", async () => {
    const user = userEvent.setup();
    const setState = page(null, {
      [AIR_NOW_KEY]: AIR_NOW_RAW,
      [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW,
    });
    expect(screen.getByRole("heading", { level: 2, name: "Zimski zrak" })).toBeInTheDocument();
    const cities = await screen.findByRole("group", { name: "Grad" });
    expect(screen.getByRole("button", { name: "Zagreb" })).toHaveAttribute("aria-pressed", "true");
    expect(cities).toContainElement(screen.getByRole("button", { name: "Slavonski Brod" }));
    for (const name of [
      "Hladno i bez miješanja: zimski PM2.5 po vremenu",
      "Zima po zima",
      /^Najgori tjedan/,
    ]) {
      expect(await screen.findByRole("region", { name })).toBeInTheDocument();
    }
    // a city is picked through the address, so the choice is in the link
    await user.click(screen.getByRole("button", { name: "Slavonski Brod" }));
    const update = setState.mock.calls[0]?.[0];
    expect(update?.(defaultState("hr")).airCity).toBe("slavonski-brod");
  });

  it("opens the city the link names, and the first one for a city it does not know", async () => {
    page("slavonski-brod", { [AIR_NOW_KEY]: AIR_NOW_RAW });
    expect(await screen.findByRole("button", { name: "Slavonski Brod" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // Slavonski Brod has no file in this test: the page says so instead of showing another city's figures
    expect(await screen.findByText("Za ovaj grad zimski obrasci još nisu objavljeni.")).toBeInTheDocument();
  });

  it("falls back to the first city for an id the data does not have", async () => {
    page("rijeka", { [AIR_NOW_KEY]: AIR_NOW_RAW, [airPatternsKey("zagreb")]: AIR_PATTERNS_RAW });
    expect(await screen.findByRole("button", { name: "Zagreb" })).toHaveAttribute("aria-pressed", "true");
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
      <AirView dataBaseUrl={new URL("https://other.test/")} city={null} setState={vi.fn()} theme="light" />,
    );
    expect(await screen.findByText(/Popis gradova nije se učitao\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pokušaj ponovno" })).toBeInTheDocument();
  });
});
