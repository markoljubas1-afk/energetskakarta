import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithI18n } from "../test/render";
import { StoriesChip } from "./StoriesChip";

describe("StoriesChip", () => {
  it("names the stories and their number; a click opens the picker", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onClose = vi.fn();
    renderWithI18n(<StoriesChip count={6} compact={false} onOpen={onOpen} onClose={onClose} />);
    const open = screen.getByRole("button", { name: /Vođene priče/ });
    expect(open).toHaveTextContent("Vođene priče· 6");
    await user.click(open);
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("the × hides it, and says so to a screen reader", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onClose = vi.fn();
    renderWithI18n(<StoriesChip count={6} compact={false} onOpen={onOpen} onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Sakrij vođene priče" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("on a phone carries a short name and no number, in English too", () => {
    renderWithI18n(<StoriesChip count={5} compact onOpen={vi.fn()} onClose={vi.fn()} />, "en");
    expect(screen.getByRole("button", { name: "Stories" })).toBeVisible();
    expect(screen.queryByText(/5/)).toBeNull();
    expect(screen.getByRole("button", { name: "Hide guided stories" })).toBeVisible();
  });
});
