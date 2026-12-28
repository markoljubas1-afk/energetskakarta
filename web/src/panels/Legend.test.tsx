import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TECHNOLOGIES } from "../domain";
import { I18nProvider } from "../i18n";
import { renderWithI18n } from "../test/render";
import { Legend } from "./Legend";

const legend = (): HTMLDetailsElement => {
  const element = screen.getByText("Legenda").closest("details");
  if (!element) throw new Error("legend <details> not found");
  return element;
};

describe("Legend", () => {
  it("explains the Union list projects while their layer is on, with the act they come from (Faza U)", () => {
    renderWithI18n(
      <Legend
        theme="light"
        compact={false}
        distribution={false}
        chargers={false}
        extraction={false}
        gas={false}
        cities={false}
        union={{
          actUrl: "https://example.org/act",
          reviewed: "2026-12-09",
          drawn: 9,
          total: 30,
          pageHref: "/planirani-projekti/",
        }}
      />,
    );
    expect(screen.getByText("vod: ravna crta između krajnjih točaka, ne trasa")).toBeInTheDocument();
    expect(screen.getByText(/Na karti 9 od 30 projekata/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Popis Unije (pregledano 2026-12-09)" })).toHaveAttribute(
      "href",
      "https://example.org/act",
    );
    expect(screen.getByRole("link", { name: "Popis svih projekata" })).toHaveAttribute(
      "href",
      "/planirani-projekti/",
    );
  });

  it("explains the oil marks while their layer is on, and that their size says nothing", () => {
    renderWithI18n(
      <Legend
        theme="light"
        compact={false}
        distribution={false}
        chargers={false}
        extraction={false}
        gas={false}
        cities={false}
        oil={{ pageHref: "/zalihe-nafte/" }}
      />,
    );
    expect(screen.getByText("Naftni terminal")).toBeInTheDocument();
    expect(screen.getByText("Prazan znak: ne radi ili se prenamjenjuje")).toBeInTheDocument();
    expect(screen.getByText(/Veličina znaka ne pokazuje kapacitet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Popis i zalihe nafte" })).toHaveAttribute(
      "href",
      "/zalihe-nafte/",
    );
  });

  it("is open by default and lists every voltage class and technology", () => {
    renderWithI18n(
      <Legend
        theme="light"
        compact={false}
        distribution={false}
        chargers={false}
        extraction={false}
        gas={false}
        cities={false}
      />,
    );
    expect(legend().open).toBe(true);
    expect(screen.getByText("380 kV i više")).toBeInTheDocument();
    expect(screen.getByText("Reverzibilna hidro")).toBeInTheDocument();
  });

  it("collapses while compact and reopens when compact ends", () => {
    const { rerender } = renderWithI18n(
      <Legend
        theme="light"
        compact
        distribution={false}
        chargers={false}
        extraction={false}
        gas={false}
        cities={false}
      />,
    );
    expect(legend().open).toBe(false);
    rerender(
      <I18nProvider lang="hr">
        <Legend
          theme="light"
          compact={false}
          distribution={false}
          chargers={false}
          extraction={false}
          gas={false}
          cities={false}
        />
      </I18nProvider>,
    );
    expect(legend().open).toBe(true);
  });

  it("keeps the user's explicit choice even when compact changes", () => {
    const { rerender } = renderWithI18n(
      <Legend
        theme="dark"
        compact
        distribution={false}
        chargers={false}
        extraction={false}
        gas={false}
        cities={false}
      />,
    );
    legend().open = true;
    fireEvent(legend(), new Event("toggle"));
    rerender(
      <I18nProvider lang="hr">
        <Legend
          theme="dark"
          compact
          distribution={false}
          chargers={false}
          extraction={false}
          gas={false}
          cities={false}
        />
      </I18nProvider>,
    );
    expect(legend().open).toBe(true);
  });

  it("names the sub-60 kV class only while the distribution layer is on", () => {
    const { rerender } = renderWithI18n(
      <Legend
        theme="light"
        compact={false}
        distribution={false}
        chargers={false}
        extraction={false}
        gas={false}
        cities={false}
      />,
    );
    expect(screen.queryByText("Ispod 60 kV")).toBeNull();
    rerender(
      <I18nProvider lang="hr">
        <Legend
          theme="light"
          compact={false}
          distribution
          chargers={false}
          extraction={false}
          gas={false}
          cities={false}
        />
      </I18nProvider>,
    );
    expect(screen.getByText("Ispod 60 kV")).toBeInTheDocument();
  });
  it("lights a technology or a voltage on the map while its row is pointed at", async () => {
    const user = userEvent.setup();
    const onSpotlight = vi.fn();
    renderWithI18n(
      <Legend
        theme="dark"
        compact={false}
        distribution={false}
        chargers={false}
        extraction={false}
        gas={false}
        cities={false}
        onSpotlight={onSpotlight}
      />,
    );
    await user.hover(screen.getByText("Hidro"));
    expect(onSpotlight).toHaveBeenLastCalledWith({ kind: "technology", value: "hydro" });
    await user.hover(screen.getByText("380 kV i više"));
    expect(onSpotlight).toHaveBeenLastCalledWith({ kind: "voltage", value: "380+" });
    await user.unhover(screen.getByText("380 kV i više"));
    expect(onSpotlight).toHaveBeenLastCalledWith(null);
  });

  it("switches plant types with a click, marks the ones not chosen, and offers them all back", async () => {
    const user = userEvent.setup();
    const onTechnologies = vi.fn();
    const props = {
      theme: "dark" as const,
      compact: false,
      distribution: false,
      chargers: false,
      extraction: false,
      gas: false,
      cities: false,
      onTechnologies,
    };
    const { rerender } = renderWithI18n(<Legend {...props} plantsOn={true} />);
    // every type shown: a click shows that one alone
    await user.click(screen.getByRole("button", { name: "Hidro", pressed: true }));
    expect(onTechnologies).toHaveBeenLastCalledWith(new Set(["hydro"]));
    expect(screen.queryByRole("button", { name: "Sve" })).toBeNull();

    rerender(
      <I18nProvider lang="hr">
        <Legend {...props} plantsOn={true} technologies={new Set(["hydro"] as const)} />
      </I18nProvider>,
    );
    const wind = screen.getByRole("button", { name: "Vjetar", pressed: false });
    expect(wind.closest("li")).toHaveAttribute("data-off");
    await user.click(wind);
    expect(onTechnologies).toHaveBeenLastCalledWith(new Set(["hydro", "wind"]));
    await user.click(screen.getByRole("button", { name: "Sve" }));
    expect(onTechnologies).toHaveBeenLastCalledWith(new Set(TECHNOLOGIES));
  });

  it("explains the charging stations' colours while they follow the green share", () => {
    const props = {
      theme: "light" as const,
      compact: false,
      distribution: false,
      chargers: true,
      extraction: false,
      gas: false,
      cities: false,
    };
    const view = renderWithI18n(<Legend {...props} />);
    expect(screen.getByText("Punionica")).toBeInTheDocument();
    expect(screen.queryByText(/bez uvoza/)).not.toBeInTheDocument();
    view.rerender(
      <I18nProvider lang="hr">
        <Legend {...props} chargersBanded />
      </I18nProvider>,
    );
    expect(screen.getByText("65 % ili više obnovljivo")).toBeInTheDocument();
    expect(screen.getByText("Između 35 i 65 % obnovljivo")).toBeInTheDocument();
    expect(screen.getByText("Manje od 35 % obnovljivo")).toBeInTheDocument();
    expect(screen.getByText("Punionica, bez svježih podataka o struji")).toBeInTheDocument();
    expect(screen.getByText(/bez uvoza\. Nije podatak o samoj punionici/)).toBeInTheDocument();
  });

  it("gives the geothermal colours their mW/m² and names the sites' phases while the layer is on", () => {
    const props = {
      theme: "dark" as const,
      compact: false,
      distribution: false,
      chargers: false,
      extraction: false,
      gas: false,
      cities: false,
    };
    const view = renderWithI18n(<Legend {...props} />);
    expect(screen.queryByText("120+")).not.toBeInTheDocument();
    view.rerender(
      <I18nProvider lang="hr">
        <Legend {...props} geothermal />
      </I18nProvider>,
    );
    for (const tick of ["40", "60", "80", "100", "120+"]) expect(screen.getByText(tick)).toBeInTheDocument();
    expect(screen.getByText("U pogonu")).toBeInTheDocument();
    // the blue points of the thermal springs (G-4)
    expect(screen.getByText("Termalni izvori")).toBeInTheDocument();
  });
});
