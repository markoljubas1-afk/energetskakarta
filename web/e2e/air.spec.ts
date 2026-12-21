import { expect, test } from "@playwright/test";

/**
 * The air quality layer, its page and its picture are part of every build (Faza Z, released in Z5). The e2e data
 * has no air files, so each of them must show its "not published" state, never an error or a blank.
 */

test("the air switch sits under fresh data and opens its bar", async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();

  const toggle = page.getByRole("button", { name: "Filtri i pregled" });
  if (await toggle.isVisible()) await toggle.click();
  const fresh = page.getByRole("group", { name: "Svježi podaci" });
  const air = fresh.getByRole("checkbox", { name: "Kvaliteta zraka" });
  await expect(air).toBeVisible();
  await air.check();
  await expect(page).toHaveURL(/[?&]zrak=1/);
  const bar = page.getByRole("region", { name: "Kvaliteta zraka" });
  await expect(bar).toBeVisible();
  await expect(bar.getByText("Podaci o kvaliteti zraka još nisu objavljeni.")).toBeVisible();
});

test("the header offers the air page, which opens on its own address", async ({ page }, testInfo) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/?p=air&grad=zagreb");
  // a phone's row has room for two page buttons; there the air page is reached by its address (Header.tsx)
  const pages = page.getByRole("group", { name: "Prikaz" });
  await expect(pages.getByRole("button", { name: "Zrak" })).toBeVisible({
    visible: testInfo.project.name === "desktop",
  });
  await expect(page.getByRole("heading", { name: "Zimski zrak" })).toBeVisible();
  await expect(page.getByText("Podaci o kvaliteti zraka trenutno nisu objavljeni.")).toBeVisible();
});

test("the pictures offer the winter air", async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/?pic=solarhead");
  const kinds = page.getByRole("dialog").getByRole("combobox", { name: "Što je na slici" });
  await expect(kinds).toBeVisible();
  await expect(kinds.locator('option[value="airwinter"]')).toHaveCount(1);
});
