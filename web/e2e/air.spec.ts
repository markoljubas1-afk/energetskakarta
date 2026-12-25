import { expect, test } from "@playwright/test";

import { AIR_NOW_RAW } from "../src/data/air.fixture";
import { AIR_PATTERNS_RAW } from "../src/data/airPatterns.fixture";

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

test("the air page opens with the winter's days, read by finger, slider and button", async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  const pm25 = Array.from({ length: 90 }, (_, day) => (day === 53 ? 147 : day % 40));
  const winterDays = [
    { season: "2016/17", firstDay: "2016-12-01", pm25, temperatureMean: pm25, windMean: pm25 },
  ];
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.route(/\/air\/now\/index\.json/, (route) => route.fulfill({ json: AIR_NOW_RAW }));
  await page.route(/\/air\/zagreb\/patterns\.json/, (route) =>
    route.fulfill({ json: { ...AIR_PATTERNS_RAW, winterDays } }),
  );
  await page.goto("/?p=air&grad=zagreb");
  const stripes = page.getByRole("region", { name: /^Zagreb: 66 dana iznad/ });
  await expect(stripes).toBeVisible();
  await expect(stripes.getByText("23. siječnja 2017.", { exact: true })).toBeVisible();

  // the middle of the first day of 91
  const row = stripes.getByRole("img", { name: /^Zima 2016\/17/ });
  const box = await row.boundingBox();
  if (!box) throw new Error("the row has no box");
  await row.click({ position: { x: box.width / 182, y: box.height / 2 } });
  await expect(stripes.getByText("1. prosinca 2016.", { exact: true })).toBeVisible();
  await stripes.getByRole("slider").press("ArrowRight");
  await expect(stripes.getByText("2. prosinca 2016.", { exact: true })).toBeVisible();
  await stripes.getByRole("button", { name: /^Najgori dan/ }).click();
  await expect(stripes.getByText("23. siječnja 2017.", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Grad: Zagreb. Odaberi drugi" }).click();
  await page.getByLabel("Pronađi grad ili zemlju").fill("brod");
  await page.getByRole("button", { name: "Slavonski Brod", exact: true }).click();
  await expect(page).toHaveURL(/grad=slavonski-brod/);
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
