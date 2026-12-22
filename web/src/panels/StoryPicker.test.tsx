import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithI18n } from "../test/render";
import { STORIES, STORY_KEYS } from "../stories/stories";
import { StoryPicker } from "./StoryPicker";

describe("StoryPicker", () => {
  it("shows all seven stories with their titles and summaries", () => {
    renderWithI18n(<StoryPicker onSelect={vi.fn()} onClose={vi.fn()} hasRoutes />);

    // all seven stories are listed
    expect(screen.getAllByRole("listitem")).toHaveLength(7);

    // each story's title is visible (Croatian by default)
    for (const key of STORY_KEYS) {
      const story = STORIES[key];
      expect(screen.getByText(story.title.hr)).toBeVisible();
      expect(screen.getByText(story.summary.hr)).toBeVisible();
    }
  });

  it("calls onSelect with the story key when a story is clicked", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    renderWithI18n(<StoryPicker onSelect={onSelect} onClose={vi.fn()} hasRoutes />);

    // click the second story (kilovatsat)
    await user.click(screen.getByRole("button", { name: /Put jednog kilovatsata/ }));
    expect(onSelect).toHaveBeenCalledWith("kilovatsat");
  });

  it("calls onClose when the close button is clicked", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithI18n(<StoryPicker onSelect={vi.fn()} onClose={onClose} hasRoutes />);

    await user.click(screen.getByRole("button", { name: "Zatvori izbornik priča" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("disables stories that need routes when hasRoutes is false", () => {
    renderWithI18n(<StoryPicker onSelect={vi.fn()} onClose={vi.fn()} hasRoutes={false} />);

    // kilovatsat needs a route
    const kilovatsatButton = screen.getByRole("button", { name: /Put jednog kilovatsata/ });
    expect(kilovatsatButton).toBeDisabled();

    // put-struje does not need a route
    const putStrujeButton = screen.getByRole("button", { name: /Put struje od elektrane do utičnice/ });
    expect(putStrujeButton).not.toBeDisabled();
  });

  it("shows the animated badge only for stories with routes", () => {
    renderWithI18n(<StoryPicker onSelect={vi.fn()} onClose={vi.fn()} hasRoutes />);

    // only kilovatsat has a route
    const badges = screen.getAllByText("animirano");
    expect(badges).toHaveLength(1);
  });
});
