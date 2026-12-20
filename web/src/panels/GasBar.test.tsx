import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithI18n } from "../test/render";
import { GasBar, type GasTab } from "./GasBar";

const SLOTS = {
  flows: <p>tokovi dana</p>,
  storage: <p>skladišta danas</p>,
  lng: <p>terminali danas</p>,
};

function show(props: Partial<Parameters<typeof GasBar>[0]> = {}) {
  const onTab = vi.fn<(tab: GasTab) => void>();
  const onClose = vi.fn();
  renderWithI18n(<GasBar slots={SLOTS} tab="flows" onTab={onTab} onClose={onClose} {...props} />);
  return { onTab, onClose };
}

describe("GasBar", () => {
  it("is one card named Plin, with a tab for each part and only the chosen one shown", () => {
    show({ tab: "storage" });
    const card = screen.getByRole("region", { name: "Plin" });
    const tabs = within(card).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Tokovi", "Skladišta", "LNG"]);
    expect(within(card).getByRole("tab", { name: "Skladišta" })).toHaveAttribute("aria-selected", "true");
    expect(within(card).getByText("skladišta danas")).toBeVisible();
    // the other parts stay mounted (the flows keep their day and what they play), only hidden
    expect(within(card).getByText("tokovi dana")).not.toBeVisible();
    expect(within(card).getByText("terminali danas")).not.toBeVisible();
  });

  it("asks for a tab when one is clicked, and moves with the arrow keys", () => {
    const { onTab } = show();
    fireEvent.click(screen.getByRole("tab", { name: "LNG" }));
    expect(onTab).toHaveBeenLastCalledWith("lng");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Tokovi" }), { key: "ArrowLeft" });
    expect(onTab).toHaveBeenLastCalledWith("lng");
    fireEvent.keyDown(screen.getByRole("tab", { name: "Tokovi" }), { key: "ArrowRight" });
    expect(onTab).toHaveBeenLastCalledWith("storage");
  });

  it("has no tab for a part without data, and falls back to the first part there is", () => {
    show({ slots: { flows: null, storage: SLOTS.storage, lng: SLOTS.lng }, tab: "flows" });
    expect(screen.queryByRole("tab", { name: "Tokovi" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Skladišta" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("skladišta danas")).toBeVisible();
  });

  it("shows no tabs for a single part, and nothing at all without any", () => {
    show({ slots: { flows: null, storage: null, lng: SLOTS.lng }, tab: "flows" });
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText("terminali danas")).toBeVisible();
  });

  it("renders nothing without any part", () => {
    const { container } = renderWithI18n(
      <GasBar
        slots={{ flows: null, storage: null, lng: null }}
        tab="flows"
        onTab={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("closes the gas layer", () => {
    const { onClose } = show();
    fireEvent.click(screen.getByRole("button", { name: "Zatvori sloj plina" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("folded, keeps only the flows' row, without its head and tabs", () => {
    show({ tab: "lng", folded: true });
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("button", { name: "Zatvori sloj plina" })).toBeNull();
    expect(screen.getByText("tokovi dana")).toBeVisible();
    expect(screen.getByText("terminali danas")).not.toBeVisible();
  });
});
