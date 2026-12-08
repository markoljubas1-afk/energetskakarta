/**
 * The EU's standard footnote on Kosovo (Faza AX, step AX-4; owner's decision 1 of 2026-12-07), in the wording
 * the EU's own acts use in Croatian and English. Shown on Kosovo's country page and on the about page.
 */
import type { CountryCode } from "../domain";
import type { Lang } from "../state/url";
import { e } from "./markup";

export const KOSOVO_NOTE: Record<Lang, string> = {
  hr: "Ovim se nazivom ne dovode u pitanje stajališta o statusu te je on u skladu s RVSUN-om 1244/1999 i mišljenjem MSP-a o proglašenju neovisnosti Kosova.",
  en: "This designation is without prejudice to positions on status, and is in line with UNSCR 1244/1999 and the ICJ Opinion on the Kosovo declaration of independence.",
};

/** The footnote as a paragraph of its own, for Kosovo's page; empty for any other country. */
export function kosovoNote(lang: Lang, code: CountryCode): string {
  return code === "XK" ? `<p>${e(KOSOVO_NOTE[lang])}</p>` : "";
}
