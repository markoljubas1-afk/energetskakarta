import { expect, test, type Page } from "@playwright/test";

/**
 * The Union list layer (Faza U, U-2), from pipeline/tests/fixtures/union_sample.yaml: project 2.12 "Probni
 * koridor", a line from (14.6, 45.6) in SI to (16.2, 45.7) in HR, whose middle is (15.4, 45.65); a storage
 * site in HR; and a smart grid that is not drawn. All of it is invented test data.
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

test("a Union list project says what it is and that the line is not its route", async ({ page }) => {
  await open(page, "l=union&v=45.65,15.4,9");
  const canvas = page.locator("canvas.maplibregl-canvas");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("map canvas has no size");
  const tooltip = page.locator("[data-map-tooltip]");

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText("Probni koridor");
  await expect(tooltip).toContainText("PMI 2.12");
  await expect(tooltip).toContainText("ne trasa");

  await page.mouse.move(box.x + 4, box.y + 4);
  await expect(tooltip).toBeHidden();
});

test("the legend explains the drawing and links the act; the layer has its switch", async ({ page }) => {
  await open(page, "l=union&v=45.65,15.4,7");
  const legend = page.locator("details", { hasText: "Legenda" });
  if (await legend.isVisible()) {
    // getAttribute("open") is "" (falsy) on an open element, so ask the element itself
    if (!(await legend.evaluate((el: HTMLDetailsElement) => el.open)))
      await legend.locator("summary").click();
    await expect(legend.getByText(/Na karti 2 od 3 projekata/)).toBeVisible();
    await expect(legend.getByRole("link", { name: /Popis Unije \(pregledano/ })).toHaveAttribute(
      "href",
      "https://example.invalid/union-list",
    );
    await expect(legend.getByRole("link", { name: "Popis svih projekata" })).toHaveAttribute(
      "href",
      "/planirani-projekti/",
    );
  }

  const toggle = page.getByRole("button", { name: "Filtri i pregled" });
  if (await toggle.isVisible()) await toggle.click();
  const checkbox = page.getByRole("checkbox", { name: "Projekti EU (PCI/PMI)" });
  await expect(checkbox).toBeChecked();
  await checkbox.uncheck();
  await expect(page).not.toHaveURL(/union/);
  await expect(page.getByText(/Na karti 2 od 3 projekata/)).toHaveCount(0);
});
