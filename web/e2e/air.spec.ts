import { expect, test } from "@playwright/test";

/** The air quality layer is built only with VITE_FEATURES=air (preview builds). The e2e build has no flag, so a
 * shared link with zrak=1 must open the normal map: no switch, no bar, and no request for the air data. */

test("without the build flag, zrak=1 shows no air switch or bar and fetches no air data", async ({
  page,
}) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  const airRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("air/")) airRequests.push(request.url());
  });
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/?zrak=1");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();

  const toggle = page.getByRole("button", { name: "Filtri i pregled" });
  if (await toggle.isVisible()) await toggle.click();
  // The neighbouring live switch is there, so the list has rendered and the absence below means something.
  await expect(page.getByRole("checkbox", { name: "Tokovi i cijene struje uživo" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Kvaliteta zraka (pregled)" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Kvaliteta zraka (pregled)" })).toHaveCount(0);
  expect(airRequests).toEqual([]);
});

test("without the build flag, the air page's link opens the map and the header offers no air page", async ({
  page,
}) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  const airRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("air/")) airRequests.push(request.url());
  });
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/?p=air&grad=zagreb");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  const pages = page.getByRole("group", { name: "Prikaz" });
  await expect(pages.getByRole("button", { name: "Karta" })).toBeVisible();
  await expect(pages.getByRole("button", { name: "Zrak" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Zimski zrak" })).toHaveCount(0);
  expect(airRequests).toEqual([]);
});

test("without the build flag, ?pic=airwinter opens no picture and the pictures offer no winter air", async ({
  page,
}) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  const airRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("air/") || request.url().includes("airWinterCard"))
      airRequests.push(request.url());
  });
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/?pic=airwinter&grad=zagreb");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // the pictures opened another way list every other kind, and not this one
  await page.goto("/?pic=solarhead");
  const kinds = page.getByRole("dialog").getByRole("combobox", { name: "Što je na slici" });
  await expect(kinds).toBeVisible();
  await expect(kinds.locator("option")).not.toHaveCount(0);
  await expect(kinds.locator('option[value="airwinter"]')).toHaveCount(0);
  expect(airRequests).toEqual([]);
});
