import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useLatched } from "./useLatched";

describe("useLatched", () => {
  it("is false until the value is first true, and true ever after", () => {
    const { result, rerender } = renderHook(({ value }) => useLatched(value), {
      initialProps: { value: false },
    });
    expect(result.current).toBe(false);
    rerender({ value: false });
    expect(result.current).toBe(false);
    rerender({ value: true });
    expect(result.current).toBe(true);
    rerender({ value: false });
    expect(result.current).toBe(true);
  });

  it("is true at once when it starts true", () => {
    const { result, rerender } = renderHook(({ value }) => useLatched(value), {
      initialProps: { value: true },
    });
    expect(result.current).toBe(true);
    rerender({ value: false });
    expect(result.current).toBe(true);
  });
});
