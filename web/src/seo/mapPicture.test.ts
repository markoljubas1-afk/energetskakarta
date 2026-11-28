/**
 * The small map of the country and topic pages (D4-B): the country, its neighbours and the assets as dots.
 */
import { describe, expect, it } from "vitest";

import { OutlinesSchema, type Outlines } from "../data/outlines";
import { MAX_DOTS, mapPicture, type PictureDot } from "./mapPicture";
import { buildPages } from "./pages";
import { bareSite } from "./site.fixture";

/** Croatia as a box 15–17° E, 45–46° N, with Slovenia west of it and something far away. */
const OUTLINES: Outlines = OutlinesSchema.parse({
  version: 1,
  source: "Natural Earth",
  toleranceDeg: 0.02,
  bbox: [5.5, 35, 24.5, 49.5],
  scope: ["HR", "SI"],
  countries: {
    HR: [
      [
        [15, 45],
        [17, 45],
        [17, 46],
        [15, 46],
        [15, 45],
      ],
    ],
    SI: [
      [
        [13, 45],
        [15, 45],
        [15, 46],
        [13, 46],
        [13, 45],
      ],
    ],
    ES: [
      [
        [-5, 40],
        [-4, 40],
        [-4, 41],
        [-5, 40],
      ],
    ],
  },
});

const radius = (html: string, cls: string): number => {
  const match = new RegExp(`<circle class="${cls}" cx="\\d+" cy="\\d+" r="([\\d.]+)"`).exec(html);
  if (!match?.[1]) throw new Error(`no circle ${cls} in ${html}`);
  return Number(match[1]);
};

describe("mapPicture", () => {
  it("draws the country, the neighbours in view and nothing far away, in a frame of its shape", () => {
    const html = mapPicture(OUTLINES, "HR", [], { label: "Elektrane u Hrvatskoj", lang: "hr" });
    expect(html).toContain('role="img"');
    expect(html).toContain("<title>Elektrane u Hrvatskoj</title>");
    expect(html.match(/<path class="own"/g)).toHaveLength(1);
    expect(html.match(/<path class="nb"/g)).toHaveLength(1); // Slovenia, not Spain
    // 2° of longitude at cos(45.5°) ≈ 1.40° against 1° of latitude, plus the margin on all sides
    const [, width, height] = /viewBox="0 0 (\d+) (\d+)"/.exec(html) ?? [];
    expect(Number(width)).toBe(1000);
    expect(Number(height) / Number(width)).toBeCloseTo(1.2 / 1.6, 1);
    expect(html).toContain(`width="1000" height="${String(height)}"`);
  });

  it("draws a neighbour whose outline only passes around the frame, none of its points inside", () => {
    const around = OutlinesSchema.parse({
      ...OUTLINES,
      countries: {
        ...OUTLINES.countries,
        // a long country east of Croatia whose corners all lie outside the frame
        RO: [
          [
            [17.6, 40],
            [22, 40],
            [22, 50],
            [17.6, 50],
            [17.6, 40],
          ],
        ],
      },
    });
    const html = mapPicture(around, "HR", [], { label: "x", lang: "hr" });
    expect(html.match(/<path class="nb"/g)).toHaveLength(2);
  });

  it("never frames past the outlines' box, where nothing is drawn", () => {
    const edge = OutlinesSchema.parse({ ...OUTLINES, bbox: [15, 35, 24.5, 49.5] });
    const html = mapPicture(edge, "HR", [{ lon: 15, lat: 45.5, tech: "hydro", mw: 10 }], {
      label: "x",
      lang: "hr",
    });
    // Croatia starts at 15° E, the box's edge: the margin goes east, north and south only
    expect(html).toContain('<circle class="t-hydro" cx="0" ');
  });

  it("is empty without the country's outline", () => {
    expect(mapPicture(OUTLINES, "ME", [], { label: "x", lang: "hr" })).toBe("");
  });

  it("sizes the dots by power and colours them by source, the largest drawn first", () => {
    const dots: PictureDot[] = [
      { lon: 16.5, lat: 45.5, tech: "solar", mw: 10 },
      { lon: 15.5, lat: 45.5, tech: "hydro", mw: 1000 },
      { lon: 16, lat: 45.2, tech: null, mw: null },
      { lon: 30, lat: 45.5, tech: "wind", mw: 50 }, // outside the picture
    ];
    const html = mapPicture(OUTLINES, "HR", dots, { label: "x", lang: "hr" });
    expect(radius(html, "t-hydro")).toBeGreaterThan(radius(html, "t-solar") * 5);
    expect(radius(html, "dot")).toBeGreaterThan(0);
    expect(html).not.toContain("t-wind");
    expect(html.indexOf("t-hydro")).toBeLessThan(html.indexOf("t-solar"));
  });

  it("says the largest are shown only when it cut by power, and draws assets without power alike", () => {
    const many: PictureDot[] = Array.from({ length: MAX_DOTS + 5 }, (_, i) => ({
      lon: 15.5 + (i % 20) * 0.05,
      lat: 45.2 + Math.floor(i / 20) * 0.04,
      tech: null,
      mw: null,
    }));
    const points = mapPicture(OUTLINES, "HR", many, { label: "x", lang: "hr" });
    expect(points).toContain("<figcaption>Na slici: 300 od 305.</figcaption>");
    expect(radius(points, "dot")).toBe(5);
    const plants = mapPicture(
      OUTLINES,
      "HR",
      many.map((dot, i) => ({ ...dot, tech: "solar" as const, mw: i + 1 })),
      { label: "x", lang: "hr" },
    );
    expect(plants).toContain("Na slici: 300 od 305. Prikazani su najveći po snazi.");
  });

  it("keeps to its size with a long coast and many assets", () => {
    const coast = Array.from({ length: 3000 }, (_, i) => {
      const angle = (i / 3000) * 2 * Math.PI;
      return [16 + Math.cos(angle) + Math.sin(angle * 40) * 0.05, 45.5 + Math.sin(angle) * 0.5] as [
        number,
        number,
      ];
    });
    const dense = OutlinesSchema.parse({
      ...OUTLINES,
      countries: { ...OUTLINES.countries, HR: [[...coast, coast[0]]] },
    });
    const dots: PictureDot[] = Array.from({ length: 2000 }, (_, i) => ({
      lon: 15.2 + (i % 50) * 0.03,
      lat: 45.1 + Math.floor(i / 50) * 0.02,
      tech: "solar",
      mw: i + 1,
    }));
    const html = mapPicture(dense, "HR", dots, { label: "x", lang: "hr" });
    expect(html.match(/<circle/g)).toHaveLength(MAX_DOTS);
    // Italy's page has about 29 kB of it in the HTML, some 8 kB over the wire
    expect(html.length).toBeLessThan(32_000);
  });
});

describe("the map picture on the pages", () => {
  const site = bareSite({
    index: {
      version: 1,
      fields: ["id", "name", "layer", "country", "lon", "lat", "detail"],
      rows: [
        ["osm:way/1", "Zakučac", "plants", "HR", 16.6, 45.45, "hydro|538"],
        ["osm:way/2", "Senj", "plants", "HR", 15.1, 45.0, "hydro|216"],
        ["osm:way/3", "Vjetroelektrana Krš", "plants", "HR", 16.0, 45.8, "wind|142"],
      ],
    },
  });

  const page = (pages: ReturnType<typeof buildPages>, path: string) => {
    const found = pages.find((p) => p.path === path);
    if (!found) throw new Error(`no page ${path}`);
    return found.sections.map((section) => section.html).join("");
  };

  it("shows on the country and topic pages when the release has outlines", () => {
    const pages = buildPages({ ...site, outlines: OUTLINES });
    const country = page(pages, "/zemlja/hr/");
    expect(country).toContain('<figure class="mapfig"');
    expect(country.match(/<circle/g)).toHaveLength(3);
    const hydro = page(pages, "/zemlja/hr/hidroelektrane/");
    expect(hydro.match(/<circle class="t-hydro"/g)).toHaveLength(2);
    expect(hydro).not.toContain("t-wind");
    expect(page(pages, "/en/country/hr/")).toContain("<figcaption>");
    expect(country).toContain("Na slici: svih 3. Veličina kruga je snaga, boja izvor.");
  });

  it("leaves the pages as they were without outlines", () => {
    const pages = buildPages(site);
    expect(page(pages, "/zemlja/hr/")).not.toContain("mapfig");
    expect(page(pages, "/zemlja/hr/hidroelektrane/")).not.toContain("mapfig");
  });
});
