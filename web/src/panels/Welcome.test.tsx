import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithI18n } from "../test/render";
import { useWelcome, Welcome } from "./Welcome";

function Harness({ selected, embed = false }: { selected: string | null; embed?: boolean }) {
  const [shown, dismiss] = useWelcome(embed, selected);
  const entries = {
    plants: vi.fn(),
    live: vi.fn(),
    capacity: vi.fn(),
    changes: null,
    cities: vi.fn(),
    openStoryPicker: vi.fn(),
  };
  return shown ? <Welcome entries={entries} onClose={dismiss} /> : <p>gone</p>;
}

afterEach(() => {
  window.localStorage.clear();
});

describe("welcome card", () => {
  it("shows once, is remembered when closed, and lists only the entries the build has", async () => {
    const user = userEvent.setup();
    const { unmount } = renderWithI18n(<Harness selected={null} />);
    expect(screen.getByRole("heading", { name: "Dobro došli na GridAtlas" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Što je novo/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Zatvori dobrodošlicu" }));
    expect(screen.getByText("gone")).toBeVisible();
    unmount();
    renderWithI18n(<Harness selected={null} />);
    expect(screen.getByText("gone")).toBeVisible();
  });

  it("stays away after the map has been used, and never appears in an embed", () => {
    renderWithI18n(<Harness selected="osm:node/1" />);
    expect(screen.getByText("gone")).toBeVisible();
    renderWithI18n(<Harness selected={null} embed />);
    expect(screen.getAllByText("gone")).toHaveLength(2);
  });

  it("takes an entry and closes", async () => {
    const user = userEvent.setup();
    const live = vi.fn();
    const onClose = vi.fn();
    renderWithI18n(
      <Welcome
        entries={{
          plants: vi.fn(),
          live,
          capacity: vi.fn(),
          changes: vi.fn(),
          cities: vi.fn(),
          openStoryPicker: vi.fn(),
        }}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole("button", { name: /Što je novo/ })).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Tokovi i cijene struje uživo/ }));
    expect(live).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("links the support page in one quiet line only when that page is on", () => {
    const entries = {
      plants: vi.fn(),
      live: vi.fn(),
      capacity: vi.fn(),
      changes: null,
      cities: vi.fn(),
      openStoryPicker: vi.fn(),
    };
    const { unmount } = renderWithI18n(<Welcome entries={entries} onClose={vi.fn()} />);
    expect(screen.queryByRole("link", { name: "Podržite ga" })).not.toBeInTheDocument();
    unmount();
    renderWithI18n(<Welcome entries={entries} onClose={vi.fn()} support />);
    expect(screen.getByRole("link", { name: "Podržite ga" })).toHaveAttribute("href", "/podrska/");
  });
  it("shows the plants with one click and puts the card away (Faza V-3)", async () => {
    const user = userEvent.setup();
    const plants = vi.fn();
    const onClose = vi.fn();
    renderWithI18n(
      <Welcome
        entries={{
          plants,
          live: null,
          capacity: vi.fn(),
          changes: null,
          cities: vi.fn(),
          openStoryPicker: vi.fn(),
        }}
        onClose={onClose}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Prikaži elektrane" }));
    expect(plants).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("opens on the grid's free capacity while the live flows are not published", async () => {
    const user = userEvent.setup();
    const capacity = vi.fn();
    renderWithI18n(
      <Welcome
        entries={{
          plants: vi.fn(),
          live: null,
          capacity,
          changes: null,
          cities: vi.fn(),
          openStoryPicker: vi.fn(),
        }}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /Tokovi i cijene struje uživo/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /Gdje u mreži ima mjesta/ }));
    expect(capacity).toHaveBeenCalledOnce();
  });
});

describe("the door to guided stories", () => {
  it("opens the story picker without closing the welcome card", async () => {
    const openStoryPicker = vi.fn();
    const onClose = vi.fn();
    renderWithI18n(
      <Welcome
        entries={{
          plants: vi.fn(),
          live: null,
          capacity: vi.fn(),
          changes: null,
          cities: vi.fn(),
          openStoryPicker,
        }}
        onClose={onClose}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Vođene priče/ }));
    expect(openStoryPicker).toHaveBeenCalledOnce();
    // the picker opens instead of closing the welcome card
    expect(onClose).not.toHaveBeenCalled();
  });

  it("offers the time machine only when the build has a timeline", async () => {
    const timeMachine = vi.fn();
    const onClose = vi.fn();
    const entries = {
      plants: vi.fn(),
      live: null,
      capacity: vi.fn(),
      changes: null,
      cities: vi.fn(),
      openStoryPicker: vi.fn(),
    };
    const { unmount } = renderWithI18n(<Welcome entries={entries} onClose={onClose} />);
    expect(screen.queryByRole("button", { name: /Vremeplov/ })).not.toBeInTheDocument();
    unmount();
    renderWithI18n(<Welcome entries={{ ...entries, timeMachine }} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /Vremeplov.*građene i gašene kroz godine/ }));
    expect(timeMachine).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
