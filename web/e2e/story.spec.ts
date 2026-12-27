import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, query: string): Promise<void> {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto(`/?${query}`);
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
}

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("a guided story walks the map through its steps and gives the map back at the end", async ({ page }) => {
  await open(page, "l=lines,plants&story=put-struje");
  const card = page.getByRole("region", { name: "Put struje od elektrane do utičnice" });
  await expect(card.getByRole("heading", { name: "Jedna mreža za cijelu regiju" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Natrag" })).toBeDisabled();
  // the first step shows the lines alone, whatever the link asked for
  await expect(page).not.toHaveURL(/plants/);

  await card.getByRole("button", { name: "Dalje" }).click();
  await expect(card.getByRole("heading", { name: "Sve počinje u elektrani" })).toBeVisible();
  await expect(page).toHaveURL(/l=lines%2Csubstations%2Cplants/);
  await expect(page).toHaveURL(/story=put-struje/);
  // the map has moved to the step's place (Krško, zoom 9.5)
  await expect(page).toHaveURL(/v=45\.9\d+%2C15\.5\d+%2C9\.50/, { timeout: 20_000 });

  await card.getByRole("button", { name: "Natrag" }).click();
  await expect(card.getByRole("heading", { name: "Jedna mreža za cijelu regiju" })).toBeVisible();

  await card.getByRole("button", { name: "Zatvori priču" }).click();
  await expect(card).toHaveCount(0);
  await expect(page).not.toHaveURL(/story=/);
  // what the reader had before the story is back
  await expect(page).toHaveURL(/l=lines%2Cplants/);
});

test("the learning page links to the stories", async ({ page }) => {
  await page.goto("/edukacija/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Edukacijski kutak");
  await expect(page.getByRole("link", { name: "Zašto su granice važne" })).toHaveAttribute(
    "href",
    "/?story=granice",
  );
  // fifteen terms of the glossary and seven frequently asked questions, each folded
  await expect(page.locator(".glossary details")).toHaveCount(22);
  await expect(page.getByRole("heading", { name: "Česta pitanja" })).toBeVisible();
  // the same questions as structured data (a script has no visible text, so its source is read)
  const marked = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((scripts) => scripts.filter((each) => each.textContent.includes('"FAQPage"')).length);
  expect(marked).toBe(1);
  // the live box is filled by the page's own small script from the same data the map reads
  const now = page.locator("[data-live-now]");
  await expect(now).toBeVisible();
  await expect(now).toContainText(/\d+ % proizvodnje je iz obnovljivih izvora/);
  await expect(now).toHaveAttribute("data-band", /^(low|mid|high|stale)$/);
  await expect(now.locator('[data-part="price"]')).toContainText(
    /Cijena na burzi \(dan unaprijed\): [\d.,−-]+ €\/MWh/,
  );
  // a story card says what it does
  await expect(page.locator(".doors em", { hasText: "Pokreni priču" }).first()).toBeVisible();
  // the navigation leads to the list of monthly reports
  await expect(
    page.getByRole("navigation", { name: "Glavna navigacija" }).getByRole("link", { name: "Izvještaji" }),
  ).toHaveAttribute("href", "/izvjestaji/");
});

test("the kilowatt-hour story sends a point along a real route, which can be paused and replayed", async ({
  page,
}) => {
  // the test build's lines make no route; hand the page one, as a build with routes.json would
  await page.route(/\/local-data\/current\.json/, async (route) => {
    const response = await route.fetch();
    const current = (await response.json()) as Record<string, unknown>;
    await route.fulfill({ response, json: { ...current, routes: "routes-test.json" } });
  });
  await page.route("**/local-data/routes-test.json", (route) =>
    route.fulfill({
      json: {
        version: 1,
        source: "OpenStreetMap",
        license: "ODbL-1.0",
        routes: {
          "dalmacija-zagreb": {
            from: "Konjsko",
            to: "Tumbri",
            minKv: 380,
            km: 250,
            lines: 1,
            stops: [
              [16.501, 43.602],
              [15.868, 45.681],
            ],
            coordinates: [
              [16.501, 43.602],
              [16.2, 44.6],
              [15.868, 45.681],
            ],
          },
        },
      },
    }),
  );
  await open(page, "story=kilovatsat");
  const card = page.getByRole("region", { name: "Put jednog kilovatsata" });
  await expect(card.getByRole("heading", { name: "Ovdje hvatamo vjetar" })).toBeVisible();
  await card.getByRole("button", { name: "Dalje" }).click();
  await expect(card.getByRole("heading", { name: "Priprema za put" })).toBeVisible();
  await card.getByRole("button", { name: "Dalje" }).click();
  await expect(card.getByRole("heading", { name: "Energetska autocesta" })).toBeVisible();

  // the point is on its way: it can be stopped, sent on, and started again
  await expect(card.getByText("Točka je ilustracija, ne stvarni tok.")).toBeVisible();
  await card.getByRole("button", { name: "Pauza" }).click();
  await expect(card.getByRole("button", { name: "Pusti" })).toBeEnabled();
  await card.getByRole("button", { name: "Pusti" }).click();
  await expect(card.getByRole("button", { name: "Pauza" })).toBeVisible();
  await card.getByRole("button", { name: "Ispočetka" }).click();
  await expect(card.getByRole("button", { name: "Pauza" })).toBeVisible();

  await card.getByRole("button", { name: "Dalje" }).click();
  await expect(card.getByRole("heading", { name: "Silazak s autoceste" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Pauza" })).toHaveCount(0);
});

test("the air story turns the air layer on for its steps and gives the map back at the end", async ({
  page,
}) => {
  await open(page, "l=lines,plants&story=zrak");
  const card = page.getByRole("region", { name: "Kako čitati zrak na karti" });
  await expect(card.getByRole("heading", { name: "Krug je grad, boja je razred" })).toBeVisible();
  // the layer the story is about is on, and the layers the link asked for are put away
  await expect(page).toHaveURL(/zrak=1/);
  await expect(page).not.toHaveURL(/plants/);
  await card.getByRole("button", { name: "Dalje" }).click();
  await expect(card.getByRole("heading", { name: "Sivo i isprekidano" })).toBeVisible();
  await expect(page).toHaveURL(/zrak=1/);

  await card.getByRole("button", { name: "Zatvori priču" }).click();
  await expect(card).toHaveCount(0);
  // the reader had the air layer off and the lines and plants on: that is what comes back
  await expect(page).not.toHaveURL(/story=/);
  await expect(page).not.toHaveURL(/zrak=1/);
  await expect(page).toHaveURL(/l=lines%2Cplants/);
});

test("the geothermal story shows its layer and names its places without the marks of a fault", async ({
  page,
}) => {
  await open(page, "l=lines,plants&story=geotermalna");
  const card = page.getByRole("region", { name: "Toplina ispod nas" });
  await expect(card.getByRole("heading", { name: "Koliko topline stiže iz dubine" })).toBeVisible();
  await expect(page).toHaveURL(/l=geothermal/);
  for (const title of [
    "Topli sjever, hladnija obala",
    "Toskana: struja iz Zemlje",
    "Elektrana koja je stala",
    "Toplina se već koristi",
    "Što se planira",
  ]) {
    await card.getByRole("button", { name: "Dalje" }).click();
    await expect(card.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.locator("[data-mark-ring]")).toHaveCount(0);
  }
  await card.getByRole("button", { name: "Zatvori priču" }).click();
  await expect(card).toHaveCount(0);
  await expect(page).not.toHaveURL(/story=/);
  await expect(page).toHaveURL(/l=lines%2Cplants/);
});

test("without a route in the build the kilowatt-hour story is not played", async ({ page }) => {
  await open(page, "story=kilovatsat");
  await expect(page.getByRole("region", { name: "Put jednog kilovatsata" })).toHaveCount(0);
});

test("the outage story marks where each line failed, and the map still settles while the mark pulses", async ({
  page,
}) => {
  await open(page, "story=kad-ispadne-vod");
  const card = page.getByRole("region", { name: "Kad ispadne vod" });
  const next = card.getByRole("button", { name: "Dalje" });
  const rings = page.locator("[data-mark-ring]");
  const ready = page.locator('[data-map-status="ready"]');
  await expect(rings).toHaveCount(0);

  await next.click();
  await next.click();
  await expect(card.getByRole("heading", { name: "21. lipnja 2024., 12:09" })).toBeVisible();
  await expect(rings).toHaveCount(1);
  await expect(rings).toHaveAttribute("data-mark-ring", "Ispad 12:09 (približno)");
  // the ring is CSS only: the style stays still, so the map goes idle and is ready (L-119)
  await expect(ready).toBeVisible({ timeout: 20_000 });
  const swell = await rings.locator("span").evaluate((ring) => getComputedStyle(ring).animationName);
  expect(swell).not.toBe("none");

  // the second fault pulses; the first stays, quiet, in the style (no ring of its own)
  await next.click();
  await expect(card.getByRole("heading", { name: "12:21: drugi vod" })).toBeVisible();
  await expect(rings).toHaveCount(1);
  await expect(rings).toHaveAttribute("data-mark-ring", "Ispad 12:21");
  await expect(ready).toBeVisible({ timeout: 20_000 });

  // at the collapse both are earlier faults: no ring swells
  await next.click();
  await expect(card.getByRole("heading", { name: "12:24: mrak" })).toBeVisible();
  await expect(rings).toHaveCount(0);

  await card.getByRole("button", { name: "Natrag" }).click();
  await expect(rings).toHaveCount(1);
  await card.getByRole("button", { name: "Zatvori priču" }).click();
  await expect(rings).toHaveCount(0);
});

test("a reader who asked for less motion sees the fault's ring at rest", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "story=kad-ispadne-vod");
  const card = page.getByRole("region", { name: "Kad ispadne vod" });
  await card.getByRole("button", { name: "Dalje" }).click();
  await card.getByRole("button", { name: "Dalje" }).click();
  const ring = page.locator("[data-mark-ring] span");
  await expect(ring).toHaveCount(1);
  expect(await ring.evaluate((each) => getComputedStyle(each).animationName)).toBe("none");
});

test("a button on the map opens the stories, gives way to what covers it, and stays hidden once closed", async ({
  page,
  isMobile,
}) => {
  await open(page, "");
  const chip = page.locator("[data-stories-chip]");
  if (isMobile) {
    // a phone shows no welcome card: the button is there at once, short, floating over the map's corner
    await expect(chip.getByRole("button", { name: "Priče", exact: true })).toBeVisible();
    const box = await chip.boundingBox();
    const map = await page.locator(".maplibregl-canvas").boundingBox();
    const credits = await page.locator(".maplibregl-ctrl-attrib").boundingBox();
    expect(box && map && credits).toBeTruthy();
    if (box && map && credits) {
      expect(box.y).toBeGreaterThanOrEqual(map.y);
      expect(box.y + box.height).toBeLessThanOrEqual(credits.y);
      expect(box.x + box.width).toBeLessThanOrEqual(map.x + map.width);
      expect(box.height).toBeGreaterThanOrEqual(40);
    }
  } else {
    // on a computer the welcome card already leads to the stories: the button waits until it is closed
    await expect(page.locator("[data-welcome]")).toBeVisible();
    await expect(chip).toHaveCount(0);
    await page.getByRole("button", { name: "Zatvori dobrodošlicu" }).click();
    await expect(chip.getByRole("button", { name: /^Vođene priče\s*·\s*\d$/ })).toBeVisible();
  }

  // it opens the same picker as the welcome card, and is away while the picker is open
  await chip.getByRole("button", { name: isMobile ? /^Priče$/ : /^Vođene priče/ }).click();
  const picker = page.getByRole("dialog", { name: "Vođene priče" });
  await expect(picker).toBeVisible();
  await expect(chip).toHaveCount(0);
  await picker.getByRole("button", { name: "Zatvori izbornik priča" }).click();
  await expect(chip).toBeVisible();

  // a story plays without it, and it comes back when the story ends
  await chip.locator("button").first().click();
  await picker.getByRole("button", { name: /Zašto su granice važne/ }).click();
  await expect(page).toHaveURL(/story=granice/);
  await expect(chip).toHaveCount(0);
  await page.getByRole("button", { name: "Zatvori priču" }).click();
  await expect(chip).toBeVisible();

  // the × hides it for good in this browser
  await chip.getByRole("button", { name: "Sakrij vođene priče" }).click();
  await expect(chip).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  await expect(chip).toHaveCount(0);
});
