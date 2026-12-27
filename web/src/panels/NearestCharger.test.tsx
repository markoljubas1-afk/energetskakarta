import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithI18n, routeFetch } from "../test/render";
import { NearestCharger } from "./NearestCharger";

const URL_OF_FILE = "https://data.test/builds/x/fastchargers.json";
const FILE = {
  version: 1,
  fields: ["id", "lon", "lat", "name", "operator", "maxKw", "sockets", "access", "country"],
  stations: [["osm:node/1", 16.0, 45.81, null, "ELEN", null, "ccs:1", "customers", "HR"]],
  unknown: [[16.0, 45.801]],
};
const CENTRE = { lat: 45.8, lng: 16.0 };

function answerWith(answer: (ok: PositionCallback, no: PositionErrorCallback) => void): void {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: answer },
  });
}

describe("NearestCharger", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(routeFetch({ "fastchargers.json": FILE })));
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "geolocation");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("loads nothing until a place is chosen, then lists the stations and opens one", async () => {
    const user = userEvent.setup();
    const onLocate = vi.fn();
    const onShowAll = vi.fn();
    renderWithI18n(
      <NearestCharger url={URL_OF_FILE} mapCenter={CENTRE} onLocate={onLocate} onShowAll={onShowAll} />,
    );
    await user.click(screen.getByRole("button", { name: "Najbliža brza punionica" }));
    expect(fetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Koristi središte karte" }));

    const row = await screen.findByRole("button", { name: /ELEN/ });
    expect(row).toHaveTextContent("1,1 km");
    expect(row).toHaveTextContent("snaga nije upisana; CCS; samo za kupce i goste; Hrvatska");
    expect(screen.getByText(/Bliže je još 1 punionica kojoj brzina nije poznata/)).toBeInTheDocument();
    await user.click(row);
    expect(onLocate).toHaveBeenCalledWith({ id: "osm:node/1", layer: "chargers", lon: 16, lat: 45.81 });
    await user.click(screen.getByRole("button", { name: "Prikaži sve punionice" }));
    expect(onShowAll).toHaveBeenCalledOnce();
  });

  it("uses the device's place on a press", async () => {
    answerWith((ok) => {
      ok({ coords: { latitude: 45.8, longitude: 16 } } as GeolocationPosition);
    });
    const user = userEvent.setup();
    renderWithI18n(<NearestCharger url={URL_OF_FILE} mapCenter={null} onLocate={vi.fn()} />, "en");
    await user.click(screen.getByRole("button", { name: "Nearest fast charging station" }));
    await user.click(screen.getByRole("button", { name: "Use my location" }));
    expect(await screen.findByRole("list", { name: "Nearest fast charging stations" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show all stations" })).not.toBeInTheDocument();
  });

  it("says so when the place is refused, and asks for no file", async () => {
    answerWith((_ok, no) => {
      no({ code: 1 } as GeolocationPositionError);
    });
    const user = userEvent.setup();
    renderWithI18n(<NearestCharger url={URL_OF_FILE} mapCenter={CENTRE} onLocate={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Najbliža brza punionica" }));
    await user.click(screen.getByRole("button", { name: "Koristi moju lokaciju" }));
    expect(screen.getByText(/Lokacija nije dostupna/)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says that none is near, and offers another try when the file fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn(routeFetch({})));
    const user = userEvent.setup();
    renderWithI18n(
      <NearestCharger url={URL_OF_FILE} mapCenter={{ lat: 41.33, lng: 19.82 }} onLocate={vi.fn()} />,
    );
    await user.click(screen.getByRole("button", { name: "Najbliža brza punionica" }));
    await user.click(screen.getByRole("button", { name: "Koristi središte karte" }));
    expect(await screen.findByText(/trenutno se ne može učitati/)).toBeInTheDocument();
    vi.stubGlobal("fetch", vi.fn(routeFetch({ "fastchargers.json": FILE })));
    await user.click(screen.getByRole("button", { name: "Pokušaj ponovno" }));
    expect(await screen.findByText(/U krugu od 100 km nema nijedne/)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
