/**
 * The pictures a shared link shows: the site's own (scripts/og-image.mjs), one per language, and one per
 * topic page (Faza 47-7, scripts/og-topics.mjs), all in public/. None of them carries a figure, so none goes
 * out of date. Each has a description for those who cannot see it (`og:image:alt`), which says what the
 * picture says: the scripts' texts and these must change together.
 */
import type { Lang } from "../state/url";

/** The size every share picture of the site is drawn at, written next to it in each page's head. */
export const OG_SIZE = { width: 1200, height: 630 } as const;

export type OgTopic = "gas" | "transition" | "report" | "air";

export const OG_TOPIC_IMAGES: Record<OgTopic, Record<Lang, string>> = {
  gas: { hr: "/og-plin.png", en: "/og-gas.png" },
  transition: { hr: "/og-tranzicija.png", en: "/og-transition.png" },
  report: { hr: "/og-izvjestaj.png", en: "/og-report.png" },
  air: { hr: "/og-zrak.png", en: "/og-air.png" },
};

export const ogImage = (topic: OgTopic, lang: Lang): string => OG_TOPIC_IMAGES[topic][lang];

/** The site's own picture: the wordmark and what the site is, in the page's language. */
export const OG_SITE_IMAGES: Record<Lang, string> = { hr: "/og-gridatlas.png", en: "/og-gridatlas-en.png" };

const OG_ALT: Record<string, string> = {
  "/og-gridatlas.png": "GridAtlas: regionalna energetska karta",
  "/og-gridatlas-en.png": "GridAtlas: regional energy map",
  "/og-plin.png": "GridAtlas: Plin u Hrvatskoj, ulaz, isporuka i skladište, dan po dan",
  "/og-gas.png": "GridAtlas: Gas in Croatia, inflow, deliveries and storage, day by day",
  "/og-tranzicija.png": "GridAtlas: Zelena tranzicija, pokazatelji za Hrvatsku, iz otvorenih podataka",
  "/og-transition.png": "GridAtlas: Energy transition, indicators for Croatia, from open data",
  "/og-izvjestaj.png": "GridAtlas: Mjesečni izvještaj, struja u Hrvatskoj, mjesec po mjesec",
  "/og-report.png": "GridAtlas: Monthly report, electricity in Croatia, month by month",
  "/og-zrak.png": "GridAtlas: Zimski zrak, PM2.5 po gradovima, zima po zima",
  "/og-air.png": "GridAtlas: Winter air, PM2.5 by city, winter by winter",
};

/** What a picture of the site says, for its `og:image:alt`; null for a path that is not one of them. */
export const ogImageAlt = (path: string): string | null => OG_ALT[path] ?? null;

/** Every picture of the site, for the check that each file exists and has its description. */
export const OG_ALL_IMAGES: readonly string[] = [
  ...Object.values(OG_SITE_IMAGES),
  ...Object.values(OG_TOPIC_IMAGES).flatMap((byLang) => Object.values(byLang)),
];

/**
 * The `og:image` tags of a page: the picture, its size and its description (also for X/Twitter). A page with a
 * picture of its own (a report's monthly card) gives its description and size; the site's pictures have theirs.
 */
/** X takes a picture's description of at most this many characters. */
export const X_ALT_LIMIT = 420;

/**
 * The description cut for X: whole while it fits, else at the last figure's end ("; ") that leaves room
 * for "…", else at the last space. Other sites get the whole description.
 */
export function shortAlt(alt: string, limit: number = X_ALT_LIMIT): string {
  if (alt.length <= limit) return alt;
  const room = alt.slice(0, limit - 1);
  const figure = room.lastIndexOf("; ");
  const cut = figure > 0 ? figure : room.lastIndexOf(" ");
  return `${room.slice(0, cut > 0 ? cut : room.length)}…`;
}

export function ogImageTags(
  url: string,
  path: string,
  escape: (text: string) => string,
  ownAlt?: string,
  ownSize?: { width: number; height: number },
): string[] {
  const alt = ownAlt ?? ogImageAlt(path);
  // every picture of the site is drawn at OG_SIZE (scripts/og-image.mjs, og-topics.mjs)
  const size = ownSize ?? OG_SIZE;
  return [
    `<meta property="og:image" content="${escape(url)}">`,
    `<meta property="og:image:width" content="${String(size.width)}">`,
    `<meta property="og:image:height" content="${String(size.height)}">`,
    ...(alt
      ? [
          `<meta property="og:image:alt" content="${escape(alt)}">`,
          `<meta name="twitter:image:alt" content="${escape(shortAlt(alt))}">`,
        ]
      : []),
  ];
}
