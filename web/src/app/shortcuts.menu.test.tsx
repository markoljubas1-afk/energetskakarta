import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PopoverMenu } from "../share/PopoverMenu";
import { useShortcuts } from "./shortcuts";

function Page({ onEscape }: { onEscape: () => void }) {
  useShortcuts({ escape: onEscape });
  return (
    <PopoverMenu label="Podijeli" trigger="Podijeli" triggerClassName={undefined} menuClassName={undefined}>
      <button type="button">Spremi sliku</button>
    </PopoverMenu>
  );
}

const menuShown = (): boolean => document.querySelector("[popover]")?.matches(":popover-open") ?? false;

describe("Escape with a share menu open", () => {
  it("closes the menu alone, and the panel behind it with the next press", () => {
    const onEscape = vi.fn();
    render(<Page onEscape={onEscape} />);
    fireEvent.click(screen.getByRole("button", { name: "Podijeli" }));
    expect(menuShown()).toBe(true);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(menuShown()).toBe(false);
    expect(onEscape).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });
});
