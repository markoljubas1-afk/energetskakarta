import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { defaultState, parseState, serializeState, type AppState } from "../state/url";
import { jsonResponse, renderWithI18n } from "../test/render";
import { LAYER_KEYS } from "../domain";
import { I18nProvider } from "../i18n";
import { FiltersPanel, LAYER_GROUPS, resetFilters, toggled } from "./FiltersPanel";

function Harness({ initial, onState }: { initial: AppState; onState: (s: AppState) => void }) {
  const [state, setState] = useState(initial);
  return (
    <FiltersPanel
      state={state}
      theme="light"
      setState={(update) => {
        setState((s) => {
          const next = update(s);
          onState(next);
          return next;
        });
      }}
    />
  );
}

describe("FiltersPanel", () => {
  // the map opens on the lines alone; these tests are about the filters of layers that are switched on
  const WITH_PLANTS = "?l=lines%2Csubstations%2Cplants%2Cpipelines%2Cdatacenters";

  it("toggles layers, statuses, technologies and countries", async () => {
    let latest = parseState(WITH_PLANTS, "hr");
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={latest} onState={(s) => (latest = s)} />);

    await user.click(screen.getByRole("checkbox", { name: /Trafostanice/ }));
    await user.click(screen.getByRole("button", { name: "Planirano" }));
    await user.click(screen.getByRole("button", { name: "Vjetar" }));
    await user.click(screen.getByRole("button", { name: "Slovenija" }));

    expect(serializeState(latest, "hr")).toBe(
      "?l=lines%2Cplants%2Cpipelines%2Cdatacenters&s=operating%2Cconstruction&t=hydro%2Cpumped_storage%2Csolar" +
        "%2Cnuclear%2Cgas%2Ccoal%2Clignite%2Coil%2Cbiomass%2Cgeothermal%2Cbattery%2Cother&c=SI",
    );
    expect(screen.getByRole("button", { name: "Slovenija" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Sve zemlje" })).toHaveAttribute("aria-pressed", "false");
  });

  it("selects none and then all technologies", async () => {
    let latest = parseState(WITH_PLANTS, "hr");
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={latest} onState={(s) => (latest = s)} />);
    await user.click(screen.getByRole("button", { name: "Ništa" }));
    expect(latest.technologies.size).toBe(0);
    await user.click(screen.getByRole("button", { name: "Sve" }));
    expect(serializeState(latest, "hr")).toBe(WITH_PLANTS);
  });

  it("sets a minimum capacity", async () => {
    let latest = parseState(WITH_PLANTS, "hr");
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={latest} onState={(s) => (latest = s)} />);
    await user.selectOptions(screen.getByRole("combobox", { name: "Najmanja snaga elektrane" }), "100");
    expect(latest.minMw).toBe(100);
  });

  it("offers fast stations only under the charger layer, and says what is left out", async () => {
    let latest = defaultState("hr");
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={latest} onState={(s) => (latest = s)} />);
    expect(screen.queryByRole("checkbox", { name: "Samo brze punionice" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Punionice (EV)" }));
    const fast = screen.getByRole("checkbox", { name: "Samo brze punionice" });
    expect(fast).toHaveAccessibleDescription(/Punionice kojima brzina nije poznata tada nisu prikazane/);
    await user.click(fast);
    expect(latest.fastChargers).toBe(true);
  });

  it("disables plant-only filters when plants are hidden", () => {
    renderWithI18n(<Harness initial={parseState("?l=lines", "hr")} onState={() => undefined} />);
    expect(screen.getByRole("button", { name: "Vjetar" })).toBeDisabled();
    expect(screen.getByRole("combobox")).toBeDisabled();
  });

  it("resets only filters and is disabled when there is nothing to reset", async () => {
    const initial = parseState("?v=45,15,6&t=wind&mw=10&sel=osm:node/1&panel=filters", "hr");
    let latest = initial;
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={initial} onState={(s) => (latest = s)} />);
    const reset = screen.getByRole("button", { name: "Poništi filtre" });
    await user.click(reset);
    expect(serializeState(latest, "hr")).toBe("?v=45.0000%2C15.0000%2C6.00&sel=osm%3Anode%2F1");
    expect(reset).toBeDisabled();
  });
});

describe("helpers", () => {
  it("toggled returns a new set", () => {
    const original = new Set(["a"]);
    expect([...toggled(original, "b")]).toEqual(["a", "b"]);
    expect([...toggled(original, "a")]).toEqual([]);
    expect([...original]).toEqual(["a"]);
  });

  it("resetFilters keeps language", () => {
    expect(resetFilters(parseState("?lang=en&t=wind", "hr")).lang).toBe("en");
  });
});

describe("layer groups and notes", () => {
  it("lists every layer exactly once", () => {
    const listed = LAYER_GROUPS.flatMap((group) => group.layers);
    expect([...listed].sort()).toEqual([...LAYER_KEYS].sort());
  });

  it("puts the gas layer with the live flows under fresh data, after them", () => {
    renderWithI18n(<FiltersPanel state={defaultState("hr")} theme="dark" setState={() => undefined} />);
    const fresh = screen.getByRole("group", { name: "Svježi podaci" });
    const boxes = within(fresh).getAllByRole("checkbox");
    expect(boxes).toHaveLength(3);
    expect(boxes[0]).toHaveAccessibleName("Tokovi i cijene struje uživo");
    expect(boxes[1]).toHaveAccessibleName(/^Plin: proizvodnja, skladišta i LNG \(dnevno\)/);
    expect(boxes[2]).toHaveAccessibleName("Kvaliteta zraka");
    const energy = screen.getByRole("group", { name: "Proizvodnja i potrošnja" });
    expect(within(energy).queryByRole("checkbox", { name: /Plin: proizvodnja/ })).toBeNull();
    expect(screen.queryByRole("group", { name: "Uživo" })).toBeNull();
  });

  it("opens a layer's note when it is switched on, and on request", async () => {
    let latest = defaultState("hr");
    const user = userEvent.setup();
    renderWithI18n(<Harness initial={latest} onState={(s) => (latest = s)} />);
    // nothing is explained until something asks
    expect(screen.queryByText(/Naftne i plinske bušotine/)).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: /Crpilišta i rudnici/ }));
    expect(latest.layers.has("extraction")).toBe(true);
    expect(screen.getByText(/Naftne i plinske bušotine/)).toBeVisible();
    // the reader can put it away, and open another one by its button
    await user.click(screen.getByRole("button", { name: "O sloju: Crpilišta i rudnici" }));
    expect(screen.queryByText(/Naftne i plinske bušotine/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "O sloju: Distribucijska mreža" }));
    expect(screen.getByText(/Srednji i niski napon/)).toBeVisible();
    // switching a layer off leaves its note alone; a layer without a note has no button
    expect(screen.queryByRole("button", { name: "O sloju: Elektrane" })).toBeNull();
    expect(screen.getByRole("group", { name: "Svježi podaci" })).toBeVisible();
  });
  it("says so when a layer that is on has nothing in this view, and only then", () => {
    const state = { ...defaultState("hr"), layers: new Set(["lines", "cities"] as const) };
    const hint = "Na ovom dijelu karte nema ničega iz ovog sloja. Približite kartu ili je pomaknite.";
    const { unmount } = renderWithI18n(
      <FiltersPanel
        state={state}
        theme="dark"
        setState={() => undefined}
        emptyLayers={new Set(["cities", "chargers"] as const)}
      />,
    );
    // cities are on and empty; chargers are empty too but switched off, so nothing is said about them
    expect(screen.getAllByText(hint)).toHaveLength(1);
    unmount();
    renderWithI18n(<FiltersPanel state={state} theme="dark" setState={() => undefined} />);
    expect(screen.queryByText(hint)).not.toBeInTheDocument();
  });
  it("says when a layer waits for a closer view, and brings the map there", async () => {
    const state = { ...defaultState("hr"), layers: new Set(["lines", "distribution"] as const) };
    const onZoomTo = vi.fn();
    renderWithI18n(
      <FiltersPanel
        state={state}
        theme="dark"
        setState={() => undefined}
        emptyLayers={new Set(["distribution"] as const)}
        zoomIn={new Map([["distribution", 10]] as const)}
        onZoomTo={onZoomTo}
      />,
    );
    expect(screen.getByText("Sloj se crta tek kad kartu približite.")).toBeVisible();
    expect(screen.queryByText(/nema ničega iz ovog sloja/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Približi kartu" }));
    expect(onZoomTo).toHaveBeenCalledWith(10);
  });
  it("says how much is under construction and planned, so those switches are not a mystery", async () => {
    const stats = {
      version: 1,
      voltageClasses: ["380+"],
      note: "",
      plants: { HR: { solar: { planned: { count: 2, capacityMw: 9, withCapacity: 1 } } } },
      substations: {},
      lineKm: { HR: { "380+": { operating: 1000, construction: 243 } } },
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(stats)));
    renderWithI18n(
      <FiltersPanel
        state={defaultState("hr")}
        theme="dark"
        setState={() => undefined}
        statsUrl="https://d.test/stats.json"
      />,
    );
    expect(
      await screen.findByText(
        /U izgradnji: 0 elektrana i 243 km vodova\. Planirano: 2 elektrane i 0 km vodova\./,
      ),
    ).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe("FiltersPanel without a layer's data", () => {
  it("has no switch for a layer this build does not publish (Faza U)", () => {
    const state = parseState("", "hr");
    const { rerender } = renderWithI18n(
      <FiltersPanel
        state={state}
        theme="light"
        setState={() => undefined}
        unpublished={new Set(["union", "oil"] as const)}
      />,
    );
    expect(screen.queryByRole("checkbox", { name: /Projekti EU/ })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /Naftni terminali/ })).toBeNull();
    rerender(
      <I18nProvider lang="hr">
        <FiltersPanel state={state} theme="light" setState={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole("checkbox", { name: /Projekti EU/ })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Naftni terminali/ })).toBeInTheDocument();
  });
});

describe("the air quality switch (Faza Z, released in Z5)", () => {
  it("switches zrak", async () => {
    const user = userEvent.setup();
    const onState = vi.fn();
    renderWithI18n(<AirHarness onState={onState} />);
    await user.click(screen.getByRole("checkbox", { name: "Kvaliteta zraka" }));
    expect(onState).toHaveBeenLastCalledWith(expect.objectContaining({ air: true }));
  });
});

function AirHarness({ onState }: { onState: (s: AppState) => void }) {
  const [state, setState] = useState(defaultState("hr"));
  return (
    <FiltersPanel
      state={state}
      theme="light"
      setState={(update) => {
        setState((s) => {
          const next = update(s);
          onState(next);
          return next;
        });
      }}
    />
  );
}
