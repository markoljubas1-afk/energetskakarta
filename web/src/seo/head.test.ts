import { describe, expect, it } from "vitest";

import { completeDataset, renderPage } from "./html";
import { staticFiles } from "./prerender";
import type { StaticPage } from "./site";
import { bareSite } from "./site.fixture";

/** Faza 51: what every page's head says about itself. */

const site = bareSite();
const page: StaticPage = {
  path: "/izvjestaji/2026-10/",
  lang: "hr",
  alternatePath: "/en/reports/2026-10/",
  title: "Naslov",
  description: "Opis.",
  heading: "Naslov",
  lead: "<p>Uvod.</p>",
  sections: [],
  jsonLd: [{ "@context": "https://schema.org", "@type": "Dataset", name: "Izvještaj" }],
  lastModified: "2026-11-20T06:14:26+00:00",
  breadcrumbs: [],
  apiPath: "/api/izvjestaj.json",
};

describe("a data set on a page", () => {
  it("says when its data is from, who put it together and where it can be taken as data", () => {
    expect(completeDataset({ "@type": "Dataset" }, page, site)).toEqual({
      "@type": "Dataset",
      dateModified: "2026-11-20T06:14:26+00:00",
      creator: {
        "@type": "Organization",
        name: "GridAtlas",
        alternateName: "GridAtlas – Regionalna energetska karta",
        sameAs: ["https://github.com/markoljubas1-afk/energetskakarta"],
        url: "https://karta.example/",
        logo: "https://karta.example/icon-512.png",
      },
      distribution: [
        {
          "@type": "DataDownload",
          encodingFormat: "text/markdown",
          contentUrl: "https://karta.example/izvjestaji/2026-10/index.md",
        },
        {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: "https://karta.example/api/izvjestaj.json",
        },
      ],
    });
  });

  it("keeps what the page said more exactly, and claims no licence of its own", () => {
    const own = { "@type": "Dataset", creator: "ENTSO-E", distribution: [], dateModified: "2026-01-01" };
    const done = completeDataset(own, page, site);
    expect(done).toEqual(own);
    expect(completeDataset({ "@type": "Dataset" }, page, site)).not.toHaveProperty("license");
  });
});

describe("the head of every page", () => {
  it("names the icons, the manifest and the size of the share picture", () => {
    const html = renderPage(page, site);
    expect(html).toContain('<link rel="icon" href="/favicon.ico" sizes="32x32">');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
    expect(html).toContain('<link rel="manifest" href="/site.webmanifest">');
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:image:height" content="630">');
  });

  it("gives a page's own picture its own description and size (the monthly card)", () => {
    const card = {
      ...page,
      image: "/izvjestaji/2026-11/kartica.png",
      imageAlt: "Hrvatska energetika u brojkama & više",
      imageSize: { width: 2400, height: 1260 },
    };
    const html = renderPage(card, site);
    expect(html).toContain(
      `<meta property="og:image" content="${String(site.siteUrl)}/izvjestaji/2026-11/kartica.png">`,
    );
    expect(html).toContain('<meta property="og:image:width" content="2400">');
    expect(html).toContain('<meta property="og:image:height" content="1260">');
    expect(html).toContain(
      '<meta property="og:image:alt" content="Hrvatska energetika u brojkama &amp; više">',
    );
  });

  it("cuts the picture's description to X's 420 characters at a figure's end, and only for X", () => {
    const figures = Array.from({ length: 30 }, (_, i) => `Brojka ${String(i)}: 12,34 TWh (+5 %)`);
    const alt = `Hrvatska energetika u 2026., 2026. prema 2025. — ${figures.join("; ")}`;
    const html = renderPage({ ...page, image: "/x.png", imageAlt: alt }, site);
    expect(html).toContain(`<meta property="og:image:alt" content="${alt}">`);
    const x = /<meta name="twitter:image:alt" content="([^"]*)">/.exec(html)?.[1] ?? "";
    expect(x.length).toBeLessThanOrEqual(420);
    expect(x).toMatch(/^Hrvatska energetika u 2026\., 2026\. prema 2025\. — Brojka 0: /);
    expect(x).toMatch(/\(\+5 %\)…$/);
    // a short one stays whole
    expect(renderPage({ ...page, image: "/x.png", imageAlt: "Kratko" }, site)).toContain(
      '<meta name="twitter:image:alt" content="Kratko">',
    );
  });

  it("dates a text by the day its content changed, not by the data build", () => {
    const article = {
      ...page,
      jsonLd: [{ "@context": "https://schema.org", "@type": "Article", dateModified: "2026-11-23T13:46:49" }],
      contentModified: "2026-11-19",
    };
    expect(renderPage(article, site)).toContain('"dateModified":"2026-11-19"');
    // the build passes the manifest's day in (here every page is new, so the day of this build)
    const files = staticFiles(site);
    const manifest = JSON.parse(files.get("seo-manifest.json") ?? "{}") as {
      pages: Record<string, { lastmod: string }>;
    };
    const day = manifest.pages["/edukacija/"]?.lastmod;
    expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const html = files.get("edukacija/index.html") ?? "";
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain(`"dateModified":"${String(day)}"`);
  });
});
