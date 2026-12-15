import { afterEach, describe, expect, it, vi } from "vitest";

import { STORIES, STORY_KEYS } from "../stories/stories";
import {
  chipWasClosed,
  playableStories,
  rememberChipClosed,
  STORIES_CHIP_KEY,
  storyChipShown,
  type StoryChipContext,
} from "./storiesChipRule";

const OPEN: StoryChipContext = {
  closed: false,
  embed: false,
  intro: false,
  storyOpen: false,
  selected: false,
  welcomeOnScreen: false,
  phone: false,
  sheetOpen: false,
  barsOpen: false,
  playable: 6,
};

describe("storyChipShown", () => {
  it("shows the button on a quiet map, on a computer and on a phone", () => {
    expect(storyChipShown(OPEN)).toBe(true);
    expect(storyChipShown({ ...OPEN, phone: true })).toBe(true);
  });

  it.each([
    ["the reader hid it", { closed: true }],
    ["the map is embedded", { embed: true }],
    ["the intro plays", { intro: true }],
    ["a story plays or the picker is open", { storyOpen: true }],
    ["something is selected", { selected: true }],
    ["no story can play", { playable: 0 }],
  ] as const)("hides it when %s, on both screens", (_, change) => {
    expect(storyChipShown({ ...OPEN, ...change })).toBe(false);
    expect(storyChipShown({ ...OPEN, ...change, phone: true })).toBe(false);
  });

  it("gives way to the welcome card on a computer; a phone does not show that card", () => {
    expect(storyChipShown({ ...OPEN, welcomeOnScreen: true })).toBe(false);
    expect(storyChipShown({ ...OPEN, welcomeOnScreen: true, phone: true })).toBe(true);
  });

  it("on a phone gives way to a sheet and to the bars below the map; a computer stacks it with the bars", () => {
    expect(storyChipShown({ ...OPEN, phone: true, sheetOpen: true })).toBe(false);
    expect(storyChipShown({ ...OPEN, phone: true, barsOpen: true })).toBe(false);
    expect(storyChipShown({ ...OPEN, barsOpen: true })).toBe(true);
  });
});

describe("playableStories", () => {
  it("counts every story with routes, and leaves out those that need one without", () => {
    const needRoute = STORY_KEYS.filter((key) => STORIES[key].route !== undefined).length;
    expect(playableStories(true)).toBe(STORY_KEYS.length);
    expect(needRoute).toBeGreaterThan(0);
    expect(playableStories(false)).toBe(STORY_KEYS.length - needRoute);
  });
});

describe("remembering the ×", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("keeps the choice in this browser", () => {
    expect(chipWasClosed()).toBe(false);
    rememberChipClosed();
    expect(window.localStorage.getItem(STORIES_CHIP_KEY)).toBe("closed");
    expect(chipWasClosed()).toBe(true);
  });

  it("without storage shows the button and does not throw", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(chipWasClosed()).toBe(false);
    expect(() => {
      rememberChipClosed();
    }).not.toThrow();
  });
});
