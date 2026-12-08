/**
 * The map's countries at the boundary of every published document (Faza AX, step AX-W).
 *
 * The pipeline publishes to the data bucket on its own schedule, independently of the web's deploy. A country
 * it adds (Albania, Kosovo) can therefore arrive before the web that shows it, and the web can list a country
 * before the first document that has it. Each per-country map or list is read through these helpers:
 *
 * - a country the web does not know yet is left out here, so it is neither summed into "all countries" nor
 *   listed half-way, until it joins `SCOPE_COUNTRIES`;
 * - a country the document lacks is simply absent; every reader already treats a missing key as "no data".
 */
import { z } from "zod";

import { isOneOf, SCOPE_COUNTRIES } from "../domain";

/** A map from country code to `value`, keeping only the map's countries, in their order. */
export function countryRecord<T extends z.ZodType>(value: T) {
  return z.record(z.string(), value).transform((all) => {
    const kept: Record<string, z.output<T>> = {};
    for (const code of SCOPE_COUNTRIES) {
      const entry = all[code];
      if (entry !== undefined) kept[code] = entry;
    }
    return kept;
  });
}

/** A list of country codes, keeping only the map's countries, in the document's order. */
export function countryList() {
  return z.array(z.string()).transform((codes) => codes.filter((code) => isOneOf(SCOPE_COUNTRIES, code)));
}
