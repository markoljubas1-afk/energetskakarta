import { expect, test, type Page } from "@playwright/test";

/**
 * Oil terminals and refineries, from pipeline/tests/fixtures/oil_sites_sample.yaml: "Terminal Uzorak" at
 * (16.1, 45.4) in HR shares its group's capacity; "Rafinerija Stara" at (16.5, 45.6) no longer runs. All of it
 * is invented test data.
 */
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

test("a terminal opens its card, with its group's capacity and its source", async ({ page }) => {
  await open(page, "l=oil&v=45.4,16.1,11");
  const canvas = page.locator("canvas.maplibregl-canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("map canvas has no size");
  const card = page.getByRole("complementary", { name: "Detalji objekta" });
  // the list loads apart from the map, so the mark can come a moment after the map is ready
  await expect(async () => {
    await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
    await expect(card.getByRole("heading", { name: "Terminal Uzorak" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(card).toContainText("900.000 m³ nafte");
  await expect(card).toContainText("po terminalu nije objavljen");
  await expect(card.getByRole("link", { name: "Izvor podatka" })).toHaveAttribute(
    "href",
    "https://example.invalid/terminal",
  );
  await card.getByRole("button", { name: "Zatvori detalje" }).click();
  await expect(card).toHaveCount(0);
});

test("the layer is off at first and has its switch", async ({ page }) => {
  await open(page, "v=45.4,16.1,9");
  const toggle = page.getByRole("button", { name: "Filtri i pregled" });
  if (await toggle.isVisible()) await toggle.click();
  const checkbox = page.getByRole("checkbox", { name: "Naftni terminali i rafinerije" });
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await expect(page).toHaveURL(/oil/);
});
