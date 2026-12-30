import { expect, test } from "@playwright/test";

/** The static pages, sitemap and crawler files that `npm run build` writes next to the app. */

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("the about page is complete HTML with structured data and links back to the map", async ({ page }) => {
  await page.goto("/o-karti/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("O karti: izvori, licence i način rada");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "http://localhost:4173/o-karti/",
  );
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    "href",
    "http://localhost:4173/en/about/",
  );
  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = jsonLd.map((text) => (JSON.parse(text) as { "@type": string })["@type"]);
  expect(types).toEqual(["Dataset", "FAQPage", "BreadcrumbList"]);
  await expect(page.getByRole("link", { name: "Hrvatska" }).first()).toHaveAttribute("href", "/zemlja/hr/");
  await expect(page.getByRole("link", { name: /Dalekovodi i kabeli/ })).toHaveAttribute(
    "href",
    /local-data\/builds\/.*\/lines\.ndjson\.gz$/,
  );
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/about\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/About the map/);
});

test("the static pages fit the screen: a wide table scrolls in its own box, not the page", async ({
  page,
}) => {
  for (const path of ["/o-karti/", "/zemlja/hr/", "/edukacija/", "/najvece-elektrane/", "/en/api/"]) {
    await page.goto(path);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(wide, path).toBe(false);
  }
});

test("the quiz is played with the keyboard alone, and without a script every answer opens", async ({
  page,
  browser,
}) => {
  await page.goto("/edukacija/");
  await page.getByRole("link", { name: "Kviz: koliko znaš o struji?" }).click();
  await expect(page).toHaveURL(/\/edukacija\/kviz\/$/);
  const question = page.getByRole("group", { name: /^Pitanje 1 od/ });
  await expect(question).toBeVisible();
  await expect(page.getByRole("group", { name: /^Pitanje/ })).toHaveCount(1);
  // wrong, said in words, and the right one shown
  await question.getByRole("button", { name: "10 MWh", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(question.getByRole("status")).toContainText("Netočno. Energija je snaga puta vrijeme");
  await expect(question.getByRole("button", { name: "1000 MWh Točan odgovor" })).toBeVisible();
  await question.getByRole("button", { name: "Sljedeće pitanje" }).press("Enter");
  // the focus went along: one Tab leads to the first answer of the next question, which is right
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: /^Pitanje 2 od/ }).getByRole("status")).toContainText(
    "Točno.",
  );
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(wide).toBe(false);

  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto("/edukacija/kviz/");
  await plain.getByText("Kojom frekvencijom titra struja u kontinentalnoj Europi?").first().click();
  await expect(plain.getByText("Točan odgovor: 50 Hz.")).toBeVisible();
  await expect(plain.getByRole("button", { name: "Sljedeće pitanje" })).toHaveCount(0);
  await context.close();
});

test("every worksheet prints on one A4 page, black on white from the dark theme too, and fits a phone", async ({
  page,
}) => {
  await page.goto("/edukacija/");
  await page.getByRole("link", { name: "Radni listovi za nastavu" }).click();
  await expect(page).toHaveURL(/\/edukacija\/radni-listovi\/$/);
  await expect(page.getByRole("link", { name: "Rješenja svih listova" })).toBeVisible();
  for (const path of [
    "/edukacija/radni-listovi/put-struje/",
    "/edukacija/radni-listovi/snaga-i-energija/",
    "/edukacija/radni-listovi/izvori-energije/",
    "/en/learn/worksheets/path-of-electricity/",
    "/en/learn/worksheets/power-and-energy/",
    "/en/learn/worksheets/energy-sources/",
  ]) {
    await page.emulateMedia({ media: null, colorScheme: "dark" });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(wide, path).toBe(false);
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    // the margins are the sheet's own (@page in seo/style.ts)
    const pdf = (await page.pdf({ format: "A4" })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g), path).toHaveLength(1);
    await page.emulateMedia({ media: "print", colorScheme: "dark" });
    await expect(page.getByRole("banner")).toBeHidden();
    await expect(page.getByRole("contentinfo")).toBeHidden();
    await expect(page.locator(".task").first()).toHaveCSS("color", "rgb(0, 0, 0)");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  }
});

test("the learning page's grid answers its controls; without a script it is a picture with no dead controls", async ({
  page,
  browser,
}) => {
  await page.goto("/edukacija/");
  const grid = page.getByRole("region", { name: "Održi mrežu na 50 herca" });
  await expect(grid.getByText("50,00 Hz")).toBeVisible();
  const wind = grid.getByRole("slider", { name: "Vjetar" });
  await wind.focus();
  await page.keyboard.press("Home");
  await expect(grid.getByRole("status")).toContainText("Automatika isključuje");
  await grid.getByRole("button", { name: "Neka voda i plin uravnoteže" }).click();
  await expect(grid.getByRole("status")).toContainText("u ravnoteži");
  // the index of chapters leads to the sections
  await page
    .getByRole("navigation", { name: "Odaberite što vas zanima" })
    .getByText("Zašto baš 50 herca")
    .click();
  await expect(page.getByRole("heading", { name: "Zašto baš 50 herca" })).toBeInViewport();

  const still = await browser.newContext({ javaScriptEnabled: false });
  const plain = await still.newPage();
  await plain.goto("/edukacija/");
  await expect(plain.getByText("50,00 Hz")).toBeVisible();
  await expect(plain.getByRole("slider")).toHaveCount(0);
  await still.close();
});

test("a generation page opens with the year in colour, and the figures stand in a table behind it", async ({
  page,
}) => {
  await page.goto("/proizvodnja/hr/");
  const year = page.locator(".green");
  await expect(year.getByRole("heading", { level: 2 })).toContainText("struje proizvedene u Hrvatskoj");
  await expect(year.locator(".days svg")).toHaveCount(12);
  await year.getByText("Tablica s brojkama").click();
  await expect(year.getByRole("row")).toHaveCount(13);
});

test("a country page carries that country's figures", async ({ page }) => {
  await page.goto("/zemlja/hr/");
  await expect(page).toHaveTitle("Hrvatska: elektrane, dalekovodi i trafostanice");
  // the capacity is a chart, with its table behind a click (Faza 54-3)
  await expect(page.locator(".kpis")).toContainText("Snaga u pogonu");
  await page.getByText("Tablica s brojkama").first().click();
  await expect(page.getByRole("rowheader", { name: "Reverzibilna hidro" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Otvori na karti" })).toHaveAttribute("href", "/?c=HR");
});

test("an asset page opens the map on that asset", async ({ page }) => {
  await page.goto("/objekt/osm-way-109/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("RHE Primjer");
  await expect(page.getByText("276 MW").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /OpenStreetMapu/ })).toHaveAttribute(
    "href",
    "https://www.openstreetmap.org/way/109",
  );
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.getByRole("link", { name: "Prikaži na karti" }).click();
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  const details = page.getByRole("complementary", { name: "Detalji objekta" });
  await expect(details.getByRole("heading", { name: "RHE Primjer" })).toBeVisible();
});

test("robots.txt, sitemap.xml and llms.txt are served and consistent", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("User-agent: GPTBot\nAllow: /");
  expect(robots).toContain("Sitemap: http://localhost:4173/sitemap.xml");

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<loc>http://localhost:4173/</loc>");
  expect(sitemap).toContain("<loc>http://localhost:4173/objekt/osm-way-109/</loc>");
  expect(sitemap).toContain("<loc>http://localhost:4173/en/country/hr/</loc>");
  // every listed page really exists
  const locs = [...sitemap.matchAll(/<loc>http:\/\/localhost:4173(\/[^<]*)<\/loc>/g)].map((m) => m[1] ?? "");
  expect(locs.length).toBeGreaterThan(10);
  for (const loc of locs.filter((l) => l.endsWith("/") && l !== "/")) {
    expect((await request.get(loc)).status(), loc).toBe(200);
  }

  const llms = await (await request.get("/llms.txt")).text();
  expect(llms.startsWith("# GridAtlas")).toBe(true);
  expect(llms).toContain("http://localhost:4173/en/about/");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the home page still says what the site is and links to the static pages", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "GridAtlas: Regionalna energetska karta",
    );
    await expect(page.getByRole("link", { name: /O karti/ })).toHaveAttribute("href", "/o-karti/");
    // the intro list and the country summary both link Slovenia
    await expect(page.getByRole("link", { name: "Slovenija" }).first()).toHaveAttribute(
      "href",
      "/zemlja/si/",
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:4173/");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "http://localhost:4173/og-gridatlas.png",
    );
  });
});

test.describe("the English map at /en/", () => {
  test.use({ javaScriptEnabled: false });

  test("is English before any script runs, with alternates to the Croatian one", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("GridAtlas: Regional energy map");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "http://localhost:4173/en/");
    await expect(page.locator('link[rel="alternate"][hreflang="hr"]')).toHaveAttribute(
      "href",
      "http://localhost:4173/",
    );
    await expect(page.getByRole("link", { name: "Croatia" }).first()).toHaveAttribute(
      "href",
      "/en/country/hr/",
    );
  });
});

test("an old ?lang=en link opens the English map at /en/", async ({ page }) => {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/?lang=en&c=HR");
  await expect(page).toHaveURL(/\/en\/\?c=HR$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("an old ?lang=en link to a picture opens that picture in English", async ({ page }) => {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/?lang=en&pic=solarhead");
  await expect(
    page.getByRole("dialog").getByRole("combobox", { name: "What the picture shows" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a topic page lists the country's assets of one kind and links each to its own page", async ({
  page,
}) => {
  await page.goto("/zemlja/hr/reverzibilne-hidroelektrane/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reverzibilne hidroelektrane u Hrvatskoj");
  // the list's own link; the only plant that runs is also the largest tile (D4)
  const plant = page.locator('table a[href="/objekt/osm-way-109/"]');
  await expect(plant).toHaveText("RHE Primjer");
  await expect(page.locator(".kpis")).toContainText("Najveća u pogonu");
  // the planned unit of the same plant (known only to GEM) carries the same name: it is listed apart,
  // with its status, so it never reads as a second plant that runs (Faza V-2)
  await expect(page.getByRole("heading", { name: "U izgradnji i planirano" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Planirano" })).toBeVisible();
  const crumbs = page.getByRole("navigation", { name: "Putanja" });
  await expect(crumbs.getByRole("link", { name: "Hrvatska" })).toHaveAttribute("href", "/zemlja/hr/");
  await plant.click();
  await expect(page).toHaveTitle("RHE Primjer: reverzibilna hidroelektrana 276 MW, Hrvatska");
});

test("the map links to the about page in the reader's language", async ({ page }) => {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  await expect(page.getByRole("link", { name: "O karti" })).toHaveAttribute("href", "/o-karti/");
  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(page.getByRole("link", { name: "About" })).toHaveAttribute("href", "/en/about/");
});

test("every page has a Markdown twin and the main pages are in llms-full.txt", async ({ request }) => {
  const twin = await request.get("/zemlja/hr/index.md");
  expect(twin.status()).toBe(200);
  expect(await twin.text()).toMatch(/^# .*Hrvatska\n/);
  const full = await request.get("/llms-full.txt");
  expect(full.status()).toBe(200);
  expect(await full.text()).toContain("full text of the main pages");
});

test("the energy transition page has its indicators, methodology and structured data", async ({ page }) => {
  await page.goto("/zemlja/hr/");
  await page.getByRole("link", { name: "Zelena tranzicija: pokazatelji za Hrvatsku" }).click();
  await expect(page).toHaveURL(/\/zelena-tranzicija\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Zelena tranzicija u Hrvatskoj" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Izvori i metoda" })).toBeVisible();
  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(jsonLd.join(" ")).toContain('"variableMeasured"');
  const md = await page.request.get("/zelena-tranzicija/index.md");
  expect(md.ok()).toBe(true);
});

/* The labels under the columns made the energy transition 343 px wide and the trade, with the same
   chart but no data in this fixture, 482 (25 December 2026). */
test("the pages with charts are no wider than the narrowest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const address of ["/zelena-tranzicija/", "/en/energy-transition/"]) {
    const response = await page.goto(address);
    expect(response?.status(), address).toBe(200);
    await expect(page.locator(".ticks").first(), address).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(320);
  }
});

test("the page about charging stations is reached from Croatia's page and leads to the fast ones on the map", async ({
  page,
}) => {
  await page.goto("/zemlja/hr/");
  await page.getByRole("link", { name: "Punionice za električna vozila u Hrvatskoj" }).click();
  await expect(page).toHaveURL(/\/punionice\/$/);
  await expect(page.locator(".lead")).toContainText("nije poznata");
  await expect(page.getByRole("rowheader", { name: "Dubrovnik" })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Samo brze punionice" }).click();
  await expect(page).toHaveURL(/chargers.*brze=1/);
});

test("the page about motorways is reached from Croatia's page and opens a rest area's station on the map", async ({
  page,
}) => {
  await page.goto("/zemlja/hr/");
  await page.getByRole("link", { name: "Punionice na autocestama, po smjeru" }).click();
  await expect(page).toHaveURL(/\/punionice-na-autocestama\/$/);
  await expect(page.locator(".lead")).toContainText("za koju znamo da je brza");
  await page.setViewportSize({ width: 320, height: 640 });
  for (const address of ["/en/motorway-charging/", "/punionice-na-autocestama/"]) {
    await page.goto(address);
    await expect(page.locator(".road svg").first(), address).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(320);
  }
  // the fixture's only stop: on the A11, on the side towards Sisak
  await expect(page.getByRole("region", { name: /^A11, smjer Sisak/ })).toBeVisible();
  await expect(page.getByRole("region", { name: /^A11, smjer Zagreb/ })).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.getByRole("link", { name: "Primjer zapad" }).click();
  await expect(page.getByRole("complementary", { name: "Detalji objekta" })).toContainText(
    "Odmorište Primjer zapad",
  );
});

test("the page about promised dates is reached from Croatia's page, leads to a plant's own row and gives its table", async ({
  page,
}) => {
  await page.goto("/zemlja/hr/");
  await page.getByRole("link", { name: "Obećano i izgrađeno: rokovi novih elektrana" }).click();
  await expect(page).toHaveURL(/\/obecano-i-izgradeno\/$/);
  // the fixture's two plants: one with a date that moved, one without a public date
  const moved = page.getByRole("row", { name: /^SE Primjer/ });
  await expect(moved).toContainText("2025.");
  await expect(moved).toContainText("2. tromjesečje 2027.");
  await expect(moved.getByRole("link", { name: "u gradnji" })).toHaveAttribute(
    "href",
    "https://example.org/gradiliste",
  );
  await expect(page.getByRole("row", { name: /^RHE Primjer/ })).toContainText("nismo našli");
  const csv = await page.request.get("/obecano-i-izgradeno/podaci.csv");
  expect(csv.status()).toBe(200);
  expect((await csv.text()).trim().split("\r\n")).toHaveLength(3);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const address of ["/en/promised-and-built/", "/obecano-i-izgradeno/"]) {
    await page.goto(address);
    await expect(page.locator(".dues svg").first(), address).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(320);
  }
});

test("a county is reached from Croatia's page through the list and fits the narrowest phone", async ({
  page,
}) => {
  await page.goto("/zemlja/hr/");
  await page.getByRole("link", { name: "Elektrane po županijama" }).click();
  await expect(page).toHaveURL(/\/zupanije\/$/);
  await page.locator("main .content").getByRole("link", { name: "Grad Zagreb" }).first().click();
  await expect(page).toHaveURL(/\/zupanije\/grad-zagreb\/$/);
  await expect(page.locator("h1")).toHaveText("Energija: Grad Zagreb");
  await page.setViewportSize({ width: 320, height: 640 });
  for (const address of [
    "/zupanije/",
    "/en/counties/",
    "/zupanije/splitsko-dalmatinska/",
    "/en/counties/split-dalmatia/",
  ]) {
    await page.goto(address);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(320);
  }
});

test("the page for journalists is reached from the footer, leads to its figures and fits the narrowest phone", async ({
  page,
}) => {
  await page.goto("/obecano-i-izgradeno/");
  await page.locator("footer").getByRole("link", { name: "Za novinare i istraživače" }).click();
  await expect(page).toHaveURL(/\/za-novinare\/$/);
  await expect(page.getByRole("heading", { name: "Najavljeni rokovi novih elektrana" })).toBeVisible();
  await expect(page.locator("main")).toContainText("Hrvatski projekti koje pratimo");
  // every address on the page answers, in both languages
  await page.setViewportSize({ width: 320, height: 640 });
  for (const address of ["/en/press/", "/za-novinare/"]) {
    await page.goto(address);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(320);
    const links = await page
      .locator('main .content a[href^="/"]')
      .evaluateAll((all) => [...new Set(all.map((link) => link.getAttribute("href") ?? ""))]);
    expect(links.length, address).toBeGreaterThan(5);
    for (const link of links) expect((await page.request.get(link)).status(), link).toBe(200);
  }
});

test("the page about oil stocks is reached from Croatia's page and fits the narrowest phone", async ({
  page,
}) => {
  await page.goto("/zemlja/hr/");
  await page.getByRole("link", { name: "Zalihe nafte u Hrvatskoj i susjedstvu" }).click();
  await expect(page).toHaveURL(/\/zalihe-nafte\/$/);
  await expect(page.locator(".lead")).toContainText("nije današnje stanje");
  await expect(page.locator(".line path").first()).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Slovenija" }).first()).toBeVisible();
  for (const [address, heading, shared] of [
    ["/zalihe-nafte/", "Gdje su veći naftni terminali i rafinerije?", "900.000 m³ nafte"],
    ["/en/oil-stocks/", "Where are the larger oil terminals and refineries?", "900,000 m³ of crude oil"],
  ] as const) {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(address);
    await expect(page.getByRole("heading", { name: heading }), address).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "Terminal Uzorak" }), address).toBeVisible();
    await expect(page.locator("main"), address).toContainText(shared);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(320);
  }
});

test("the geothermal page is reached from the transition page and names a source for every site", async ({
  page,
}) => {
  await page.goto("/zelena-tranzicija/");
  await page.getByRole("link", { name: "Geotermalna energija: elektrane, toplina i potencijal" }).click();
  await expect(page).toHaveURL(/\/geotermalna-energija\/$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Geotermalna energija u Hrvatskoj i zemljama karte" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kako se toplina koristi: kaskada" })).toBeVisible();
  for (const item of await page.locator("main li:has(strong)").all()) {
    await expect(item.locator("a[href^='http']").first()).toBeVisible();
  }
  const md = await page.request.get("/geotermalna-energija/index.md");
  expect(md.ok()).toBe(true);
});
