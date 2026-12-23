/** What every page's description must be in a search result; each kind of page asks it in its own test. */
import { snippet } from "./markup";
import type { StaticPage } from "./pages";

/** Shorter than this, a description says less than the title above it. */
export const SHORTEST = 70;

const isAsset = (page: StaticPage): boolean => /^\/(objekt|en\/asset)\//.test(page.path);
const isStation = (page: StaticPage): boolean => /^\/(kapaciteti|en\/grid-capacity)\/./.test(page.path);

/**
 * The descriptions a reader would see cut, too short, broken or the same on two pages, each with its page:
 * an empty list is what a test expects. An asset the sources know nothing more about may be short, and two
 * assets or two of HEP's substations may share a name.
 */
export function weakDescriptions(pages: readonly StaticPage[]): string[] {
  const seen = new Map<string, string>();
  return pages.flatMap((page) => {
    const shown = snippet(page.description);
    const twin = isAsset(page) || isStation(page) ? undefined : seen.get(shown);
    seen.set(shown, page.path);
    const faults = [
      shown.endsWith("…") ? "cut" : null,
      shown.length < SHORTEST && !isAsset(page) ? "short" : null,
      /\.\.|\(\)|\s,|undefined|null|NaN/.test(page.description) ? "broken" : null,
      twin === undefined ? null : `same as ${twin}`,
    ].filter((fault) => fault !== null);
    return faults.length > 0 ? [`${page.path} (${faults.join(", ")}): ${shown}`] : [];
  });
}
