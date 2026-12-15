import { STORIES, STORY_KEYS } from "../stories/stories";

/** Where the reader's choice to hide the button is kept (in this browser only). */
export const STORIES_CHIP_KEY = "gridatlas-stories-chip";

/** What decides whether the "Guided stories" button is on the map. */
export interface StoryChipContext {
  /** The reader hid the button with its ×. */
  closed: boolean;
  embed: boolean;
  /** The first-visit intro still has the map. */
  intro: boolean;
  /** A story plays, or the story picker is open. */
  storyOpen: boolean;
  /** Something is selected on the map (its details are open). */
  selected: boolean;
  /** The welcome card is on screen: it has its own way into the stories. */
  welcomeOnScreen: boolean;
  /** A phone: the button floats over the map, so any sheet or bar below the map hides it. */
  phone: boolean;
  /** The settings sheet or the legend sheet is open (phones). */
  sheetOpen: boolean;
  /** Bars are open in the dock (live, gas, time machine…), on a phone a strip below the map. */
  barsOpen: boolean;
  /** How many stories this build can play. */
  playable: number;
}

/** Whether the "Guided stories" button is shown: only when nothing else is in its way or already leads there. */
export function storyChipShown(c: StoryChipContext): boolean {
  if (c.closed || c.embed || c.intro || c.storyOpen || c.selected || c.playable === 0) return false;
  if (c.phone) return !c.sheetOpen && !c.barsOpen;
  return !c.welcomeOnScreen;
}

/** The stories this build can play: one that needs a route waits for a build with routes. */
export function playableStories(hasRoutes: boolean): number {
  return STORY_KEYS.filter((key) => STORIES[key].route === undefined || hasRoutes).length;
}

/** Whether the reader hid the button before; without storage it is simply shown again. */
export function chipWasClosed(): boolean {
  try {
    return window.localStorage.getItem(STORIES_CHIP_KEY) === "closed";
  } catch {
    return false;
  }
}

/** Remembers that the reader hid the button; without storage it comes back next time. */
export function rememberChipClosed(): void {
  try {
    window.localStorage.setItem(STORIES_CHIP_KEY, "closed");
  } catch {
    // no storage: the button comes back on the next visit
  }
}
