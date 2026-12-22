/**
 * What the air pages are made from (seo/airPages.ts), read at build time: the cities the summary `air/now/index.json` lists, and
 * each one's `air/<city>/patterns.json`, with the same checks as the app's own loaders. `get` gives a file's
 * JSON or null when the bucket does not have it.
 *
 * No air data at all means no air pages; a city without patterns is named in `missing` and gets no page. A file
 * that is there but broken stops the build, so the last good pages stay live.
 */
import { AIR_NOW_KEY, AirNowSchema, withWinters } from "../data/air";
import { airPatternsKey, parsePatterns, type AirPatterns } from "../data/airPatterns";
import type { AirSite } from "./airPages";

export async function loadAirSite(
  get: (key: string) => Promise<unknown>,
): Promise<{ air: AirSite | null; missing: string[] }> {
  const now = await get(AIR_NOW_KEY);
  if (now === null) return { air: null, missing: [] };
  // a town with hourly data only has no patterns file and gets no page
  const ids = withWinters(AirNowSchema.parse(now).cities).map((city) => city.id);
  const files = await Promise.all(ids.map((id) => get(airPatternsKey(id))));
  const cities: AirPatterns[] = [];
  const missing: string[] = [];
  ids.forEach((id, index) => {
    const raw = files[index] ?? null;
    if (raw === null) missing.push(id);
    else cities.push(parsePatterns(raw, id));
  });
  return { air: { cities }, missing };
}
