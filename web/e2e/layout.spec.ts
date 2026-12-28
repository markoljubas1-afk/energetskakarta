import { expect, test, type Locator, type Page } from "@playwright/test";

/** Floating elements must never cover one another: every pair of visible boxes is checked, in every state
 * that adds an element to the screen (live bar, its table, details panel). Found by looking at a snapshot
 * (the status bar covered the bottom of the live bar); this keeps it found. */

const PIPELINE = "emodnet:pipelines/101";

interface Box {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function open(page: Page, query: string): Promise<void> {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto(`/?${query}`);
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
}

function floating(page: Page): Record<string, Locator> {
  return {
    "live bar": page.getByRole("region", { name: "Tokovi preko granica i cijene po satu" }),
    "data version": page.locator("[data-data-version]"),
    downloads: page.getByRole("button", { name: "Preuzmi bazu", exact: true }),
    // the scrolling frame around the legend, not its (possibly taller, clipped) content
    legend: page.locator("details", { hasText: "Legenda" }).locator(".."),
    "settings panel": page.locator("#settings-panel"),
    "settings button": page.getByRole("button", { name: "Filtri i pregled" }),
    details: page.getByRole("complementary", { name: "Detalji objekta" }),
    "zoom buttons": page.locator(".maplibregl-ctrl-top-right .maplibregl-ctrl-group"),
    scale: page.locator(".maplibregl-ctrl-scale"),
    attribution: page.locator(".maplibregl-ctrl-attrib"),
  };
}

/**
 * The part of an element that can be seen: its box cut to every scrolling box around it. On a phone the
 * cards scroll together in the dock (S-3), so a card taller than the dock reaches past it unseen; only the
 * part the dock shows can cover anything.
 */
async function shownBox(locator: Locator): Promise<Omit<Box, "name"> | null> {
  return locator.evaluate((element) => {
    let { left, top, right, bottom } = element.getBoundingClientRect();
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(parent);
      if (overflowX === "visible" && overflowY === "visible") continue;
      const clip = parent.getBoundingClientRect();
      if (overflowX !== "visible") [left, right] = [Math.max(left, clip.left), Math.min(right, clip.right)];
      if (overflowY !== "visible") [top, bottom] = [Math.max(top, clip.top), Math.min(bottom, clip.bottom)];
    }
    return right > left && bottom > top
      ? { x: left, y: top, width: right - left, height: bottom - top }
      : null;
  });
}

/** Boxes of the named elements that are on screen now; `required` must be among them. */
async function visibleBoxes(page: Page, required: readonly string[]): Promise<Box[]> {
  const boxes: Box[] = [];
  for (const [name, locator] of Object.entries(floating(page))) {
    if (required.includes(name)) await expect(locator, name).toBeVisible();
    if (!(await locator.isVisible())) continue;
    const box = await shownBox(locator);
    if (box !== null) boxes.push({ name, ...box });
  }
  return boxes;
}

function overlaps(boxes: readonly Box[]): string[] {
  const found: string[] = [];
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(i + 1)) {
      if (intersects(a, b)) found.push(`${a.name} × ${b.name}`);
    }
  });
  return found;
}

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("the live bar, the status bar and the map controls never cover one another", async ({ page }) => {
  await open(page, "live=1");
  const required = ["live bar", "data version", "downloads", "zoom buttons", "attribution"];
  expect(overlaps(await visibleBoxes(page, required))).toEqual([]);

  // the table makes the bar taller; it has to grow away from its neighbours. Which borders it lists, and
  // in which direction, depends on the hour, so this waits for the table itself, not for a named row.
  await page.getByText("Brojke za odabrani sat").click();
  await expect(page.getByRole("table").first()).toBeVisible();
  expect(overlaps(await visibleBoxes(page, required))).toEqual([]);
});

/** On phones the details are a bottom sheet the reader opens and closes: like any sheet it may cover what
 * lies under it (live bar, scale, attribution) while open. Buttons and the status bar stay free everywhere. */
const UNDER_A_PHONE_SHEET = ["live bar", "scale", "attribution"];

test("the details panel leaves the zoom buttons and the bars free", async ({ page }, testInfo) => {
  await open(page, `live=1&v=44.7,13.85,9&sel=${encodeURIComponent(PIPELINE)}`);
  await expect(page.getByRole("heading", { name: "Plinovod Primjer" })).toBeVisible();
  const required = ["details", "zoom buttons", "data version", "downloads"];
  const boxes = await visibleBoxes(page, required);
  const underSheet = (pair: string): boolean =>
    testInfo.project.name === "mobile" &&
    UNDER_A_PHONE_SHEET.some((name) => pair === `${name} × details` || pair === `details × ${name}`);
  expect(overlaps(boxes).filter((pair) => !underSheet(pair))).toEqual([]);
});

test("a small laptop window keeps the same guarantee", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "phones have their own layout, covered above");
  await page.setViewportSize({ width: 1024, height: 640 });
  await open(page, "live=1");
  const required = ["live bar", "data version", "downloads", "settings panel", "zoom buttons"];
  expect(overlaps(await visibleBoxes(page, required))).toEqual([]);
});

/*
 * Tablets and small windows (Faza 57-C1). Between 721 and 1000 px there is no room for the filters, the details
 * and the bars side by side: the details take the filters' place while they are open. Up to 1200 px the bars
 * end where the details begin.
 */
for (const width of [800, 1100]) {
  test(`a ${String(width)} px window: details, bars, legend and zoom keep clear of one another`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "phones have their own layout, covered above");
    await page.setViewportSize({ width, height: 800 });
    await open(page, `live=1&v=44.7,13.85,9&sel=${encodeURIComponent(PIPELINE)}`);
    await expect(page.getByRole("heading", { name: "Plinovod Primjer" })).toBeVisible();
    const required = ["details", "live bar", "legend", "zoom buttons", "data version"];
    expect(overlaps(await visibleBoxes(page, required))).toEqual([]);
    // on a tablet the filters give way to the details, and come back when they close
    await expect(page.locator("#settings-panel")).toBeVisible({ visible: width > 1000 });
    await page.getByRole("button", { name: "Zatvori detalje" }).click();
    await expect(page.locator("#settings-panel")).toBeVisible();
  });
}

/* Measured on 28 December 2026: between 900 and 1045 px the search covered the end of the name and the first page
   button, up to 1539 px the end of the description, and from 515 to 480 px the page buttons covered the name. */
for (const [address, search, pages] of [
  ["/", "Pretraga", "Prikaz"],
  ["/en/", "Search", "View"],
] as const)
  test(`nothing in the header covers anything else (${address})`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the narrowest phones are measured below");
    await page.goto(address);
    const parts = [
      // the name with its description, where that is shown
      page
        .locator("header div")
        .filter({ has: page.locator("h1") })
        .first(),
      page.getByRole("combobox", { name: search }),
      page.getByRole("group", { name: pages, exact: true }),
    ];
    for (const part of parts) await expect(part).toBeVisible();
    for (const width of [
      485, 515, 565, 765, 905, 1000, 1045, 1085, 1200, 1350, 1405, 1440, 1485, 1536, 1585,
    ]) {
      await page.setViewportSize({ width, height: 800 });
      const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(i + 1)) {
          if (!a || !b) throw new Error("the name, the search and the pages are in the header");
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `at ${String(width)} px`).toBe(true);
        }
      });
      const wider = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(wider, `at ${String(width)} px`).toBeLessThanOrEqual(0);
    }
  });

/*
 * Phones: the credits are folded behind their (i), and stay folded when a layer brings sources of its own.
 * MapLibre opens every new credits control; on 22 December 2026 they stood open over the short map once the
 * air layer's sources arrived.
 */
test("on a phone the credits stay folded when the shown sources change", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "computers have room for open credits");
  await open(page, "");
  const credits = page.locator(".maplibregl-ctrl-attrib");
  await expect(credits).not.toHaveClass(/maplibregl-compact-show/);
  // folded, every source is still named beside the (i), clear of it and inside the narrowest phone
  const short = page.locator(".map-credits-short");
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(short).toBeVisible();
  await expect(short).toContainText("© OpenStreetMap, GEM");
  const [line, button] = [await short.boundingBox(), await credits.boundingBox()];
  if (!line || !button) throw new Error("the short credits and the (i) are on the map");
  expect(line.x).toBeGreaterThanOrEqual(0);
  expect(line.x + line.width).toBeLessThanOrEqual(button.x);
  expect(Math.abs(line.y - button.y)).toBeLessThanOrEqual(1);
  // the air layer is credited while it is shown: the credits are replaced
  await page.goto("/?zrak=1");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  await expect(credits).toContainText("Europska agencija za okoliš");
  await expect(short).toContainText("© EEA");
  await expect(credits).not.toHaveClass(/maplibregl-compact-show/);
  // opened by hand they show, and the scale above them steps aside instead of climbing over the zoom buttons
  await credits.locator(".maplibregl-ctrl-attrib-button").click();
  await expect(credits).toHaveClass(/maplibregl-compact-show/);
  await expect(page.locator(".maplibregl-ctrl-scale")).toBeHidden();
  await expect(short).toBeHidden();
});

/* Phones (Faza 57-C2): the legend is a sheet of its own, opened from the bar below the map, one sheet at a time. */
test("on a phone the legend opens from the bar below the map, and gives way to the settings", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "computers show the legend in the map's corner");
  await open(page, "");
  const legendButton = page.getByRole("button", { name: "Legenda", exact: true });
  const legend = page.locator("#map-legend");
  await legendButton.click();
  await expect(legend.getByText("380 kV i više")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zatvori legendu" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await page.getByRole("button", { name: "Filtri i pregled" }).click();
  await expect(page.locator("#settings-panel")).toBeVisible();
  await expect(legend.getByText("380 kV i više")).toBeHidden();
});

test("nothing switched on in this part of the map is said on the map, with a way back", async ({ page }) => {
  // the fixture's lines are in Croatia (map.spec.ts: TS at 45.55, 15.95); filtered to Montenegro, nothing is left
  await open(page, "l=lines&c=ME&v=45.55,15.95,9");
  const notice = page
    .getByRole("status")
    .filter({ hasText: "Na ovom dijelu karte nema ničega od uključenoga" });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "Poništi filtre" }).click();
  await expect(notice).toBeHidden();
});

test("on the narrowest phone the name stays clear of the page buttons", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "a phone's header");
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, "");
  const name = await page.locator("header h1").boundingBox();
  const pages = await page.getByRole("button", { name: "Karta", exact: true }).locator("..").boundingBox();
  if (!name || !pages) throw new Error("the name and the page buttons are in the header");
  expect(pages.x - (name.x + name.width)).toBeGreaterThanOrEqual(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

/* The English "Hide filters and overview" pushed both buttons past the edges (25 December 2026). */
for (const [address, open_, close] of [
  ["/", "Filtri i pregled", "Sakrij filtre i pregled"],
  ["/en/", "Filters and overview", "Hide filters"],
] as const)
  test(`on the narrowest phone the bottom buttons stay on the screen (${address})`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "a phone's bottom bar");
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(address);
    await page.getByRole("button", { name: open_ }).click();
    const settings = page.getByRole("button", { name: close });
    const bar = settings.locator("..").getByRole("button");
    await expect(settings).toBeVisible();
    for (const button of await bar.all()) {
      const box = await button.boundingBox();
      if (!box) throw new Error("both buttons are in the bar");
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }
  });

/* The comparisons and the air had no way in from a phone's header, only an address (23 December 2026). */
test("on a phone the chart pages are reached from one another", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "computers have all four pages in the header");
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "");
  await page.getByRole("button", { name: "Proizvodnja kroz vrijeme" }).click();
  const charts = page.getByRole("group", { name: "Grafovi" });
  for (const [name, address] of [
    ["Usporedbe", /p=compare/],
    ["Zrak", /p=air/],
  ] as const) {
    await charts.getByRole("button", { name }).click();
    await expect(page).toHaveURL(address);
    await expect(charts.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }
  const row = await charts.boundingBox();
  if (!row) throw new Error("the chart pages are in the header");
  expect(row.x).toBeGreaterThanOrEqual(0);
  expect(row.x + row.width).toBeLessThanOrEqual(360);
  expect(row.height).toBeLessThanOrEqual(50); // one line of names
  await page.getByRole("button", { name: "Karta", exact: true }).click();
  await expect(charts).toBeHidden();
});
