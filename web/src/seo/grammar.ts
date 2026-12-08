/**
 * Croatian past participles that agree with a country's name. The sentences were written for countries of
 * the feminine gender ("Hrvatska je uvezla"); Kosovo is neuter ("Kosovo je uvezlo"), Faza AX, step AX-3.
 */

/** Country names, as `Intl.DisplayNames` gives them in Croatian, that are of the neuter gender. */
const NEUTER_HR: ReadonlySet<string> = new Set(["Kosovo"]);

/** `feminine` ("uvezla", "imala") in the gender of `country`: "-la" becomes "-lo" for a neuter name. */
export function pastHr(country: string, feminine: string): string {
  return NEUTER_HR.has(country) && feminine.endsWith("la") ? `${feminine.slice(0, -1)}o` : feminine;
}
