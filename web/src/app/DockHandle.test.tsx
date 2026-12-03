import { fireEvent, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { renderWithI18n } from "../test/render";
import { DockHandle, nextSize, settle, stepSize } from "./DockHandle";

beforeAll(() => {
  // jsdom has no pointer capture; the browser's is not what is tested here
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

describe("dock sizes", () => {
  it("settles one size in the drag's direction, two for a long drag, none for a short one", () => {
    expect(settle("medium", 30)).toBe("medium");
    expect(settle("medium", 60)).toBe("large");
    expect(settle("medium", -60)).toBe("small");
    expect(settle("small", 260)).toBe("large");
    expect(settle("large", 500)).toBe("large");
  });

  it("goes round on a tap and stops at the ends with the arrows", () => {
    expect(["small", "medium", "large"].map((s) => nextSize(s as "small"))).toEqual([
      "medium",
      "large",
      "small",
    ]);
    expect(stepSize("large", 1)).toBe("large");
    expect(stepSize("small", -1)).toBe("small");
    expect(stepSize("medium", 1)).toBe("large");
  });
});

describe("DockHandle", () => {
  function handle(size: "small" | "medium" | "large" = "medium", height = 400) {
    const onSize = vi.fn();
    const preview = vi.fn();
    renderWithI18n(<DockHandle size={size} onSize={onSize} measure={() => height} preview={preview} />);
    return { slider: screen.getByRole("slider", { name: /Veličina kartica/ }), onSize, preview };
  }

  it("says its size, and a tap takes the next one", () => {
    const { slider, onSize, preview } = handle();
    expect(slider).toHaveAttribute("aria-valuetext", "srednje");
    fireEvent.pointerDown(slider, { clientY: 500, pointerId: 1 });
    fireEvent.pointerMove(slider, { clientY: 498, pointerId: 1 });
    fireEvent.pointerUp(slider, { clientY: 498, pointerId: 1 });
    expect(preview).toHaveBeenCalledWith(null);
    expect(onSize).toHaveBeenCalledWith("large");
  });

  it("follows the finger while dragged and settles in the drag's direction", () => {
    const { slider, onSize, preview } = handle("medium", 300);
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    fireEvent.pointerDown(slider, { clientY: 500, pointerId: 1 });
    fireEvent.pointerMove(slider, { clientY: 400, pointerId: 1 });
    expect(preview).toHaveBeenLastCalledWith(400);
    fireEvent.pointerMove(slider, { clientY: 0, pointerId: 1 });
    // 300 px when the drag began, 500 px up: held at 85 % of 800
    expect(preview).toHaveBeenLastCalledWith(680);
    fireEvent.pointerUp(slider, { clientY: 0, pointerId: 1 });
    expect(preview).toHaveBeenLastCalledWith(null);
    expect(onSize).toHaveBeenCalledWith("large");
  });

  it("steps with the arrow keys", () => {
    const { slider, onSize } = handle("medium");
    fireEvent.keyDown(slider, { key: "ArrowDown" });
    expect(onSize).toHaveBeenCalledWith("small");
    fireEvent.keyDown(slider, { key: "Enter" });
    expect(onSize).toHaveBeenCalledTimes(1);
  });
});
