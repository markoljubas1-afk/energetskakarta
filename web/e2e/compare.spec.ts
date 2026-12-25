import { expect, test, type Page } from "@playwright/test";

/*
 * The comparisons page (Faza 49). Synthetic energy data from pipeline/scripts/web_fixture.py: HR 2024–2025
 * (12 days missing in March 2025), SI only from 2025; no monthly prices.
 */

async function openCompare(page: Page, query = ""): Promise<void> {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto(`/?p=compare${query}`);
  await expect(page.getByRole("heading", { name: "Usporedbe: mjeseci, godine, zemlje" })).toBeVisible();
}

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("the page opens with a duel: its month, opponent and measure go into the link, which opens the same", async ({
  page,
}) => {
  await openCompare(page);
  const duel = page.getByRole("region", { name: "Dvoboj" });
  await expect(
    duel.getByRole("heading", { name: /Hrvatska [\d,]+\s% obnovljive struje, Slovenija/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/[?&]cd=SI%2C2025-\d\d(&|$)/);
  const slider = duel.getByRole("slider", { name: "Mjesec" });
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", /2025/);
  await duel.getByRole("button", { name: "Količina" }).click();
  await expect(duel.getByRole("row", { name: /Wh/ }).first()).toBeVisible();
  await expect(page).toHaveURL(/[?&]cd=SI%2C2025-01%2Cmwh(&|$)/);
  await page.reload();
  await expect(duel.getByRole("button", { name: "Količina" })).toHaveAttribute("aria-pressed", "true");
  await duel.getByRole("combobox", { name: "Usporedi s" }).selectOption({ label: "Godinu ranije" });
  await expect(duel.getByRole("heading", { name: /^Hrvatska, .* godinu ranije/ })).toBeVisible();
  // nothing runs off the side of the page
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});

test("a month across the years: the choice goes into the link, and a month reported in part says so", async ({
  page,
}) => {
  await openCompare(page);
  const card = page.getByRole("region", { name: "Jedan mjesec kroz godine" });
  await expect(card.getByRole("img", { name: /Složeni stupci proizvodnje po izvoru za/ })).toBeVisible();
  await card.getByRole("button", { name: "ožujak", exact: true }).click();
  await expect(page).toHaveURL(/[?&]cm=3(&|$)/);
  await expect(card.getByRole("row", { name: /^2025 nepotpuno/ })).toBeVisible();
  await expect(card.getByRole("row", { name: /^2024 / })).toBeVisible();
  // the finding is about the newest month reported in full: March 2025 is partial, so it is March 2024, alone
  await expect(
    card.getByText(/^Hrvatska, ožujak 2024\.: proizvodnja struje [\d,]+\s\S+\. Udio obnovljivih/),
  ).toBeVisible();
  await expect(card.getByRole("button", { name: "Kopiraj rečenicu" })).toBeVisible();
  await expect(
    card.getByRole("list", { name: "Ključne brojke usporedbe" }).getByRole("listitem"),
  ).toHaveCount(3);

  // the same link opens the same comparison
  await page.reload();
  await expect(
    page
      .getByRole("region", { name: "Jedan mjesec kroz godine" })
      .getByRole("button", { name: "ožujak", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("year against year compares the same months, and the countries stand side by side", async ({ page }) => {
  await openCompare(page);
  const years = page.getByRole("region", { name: "Godina prema godini" });
  await expect(
    years.getByRole("group", { name: "Prva godina" }).getByRole("button", { pressed: true }),
  ).toHaveText("2024");
  await expect(
    years.getByRole("group", { name: "Druga godina" }).getByRole("button", { pressed: true }),
  ).toHaveText("2025");
  // March 2025 was reported in part, so March is left out of both years
  await expect(
    years.getByText(
      /Uspoređuju se samo mjeseci potpuno objavljeni u obje godine: svi mjeseci osim: ožujak\./,
    ),
  ).toBeVisible();
  await expect(years.getByRole("row", { name: /^Ukupna proizvodnja/ })).toBeVisible();

  const countries = page.getByRole("region", { name: "Zemlje usporedno" });
  await expect(countries.getByRole("row", { name: /^Hrvatska/ })).toBeVisible();
  await expect(countries.getByRole("row", { name: /^Slovenija/ })).toBeVisible();
  await expect(countries.getByText(/CO₂ je izračun/)).toBeVisible();
  // Croatia among the countries: its half of Krško is said under the card (and goes onto its picture)
  await expect(countries.getByText(/^Hrvatskoj pripada i polovica/)).toBeVisible();
  await countries.getByRole("button", { name: "Godina" }).click();
  await expect(page).toHaveURL(/[?&]cu=year/);
  // the test data has no year complete for two countries (Slovenia from 2025, Croatia missing days in
  // March 2025): nothing is put side by side, and there is no empty list to choose from
  await expect(
    countries.getByText("Za to razdoblje nema potpunih podataka ni za dvije zemlje."),
  ).toBeVisible();
  await expect(countries.getByRole("combobox")).toHaveCount(0);
  // no year to pick either
  await expect(countries.getByRole("button", { name: /^\d{4}$/ })).toHaveCount(0);
  await countries.getByRole("button", { name: "Mjesec" }).click();
  await expect(countries.getByRole("combobox")).toHaveValue("2025-12");
});

test("every comparison is passed on as a link, a citation, a CSV and a picture", async ({ page }) => {
  await openCompare(page, "&cm=6");
  const card = page.getByRole("region", { name: "Jedan mjesec kroz godine" });
  await expect(card.getByRole("img", { name: /Složeni stupci/ })).toBeVisible();
  // on this page the share controls stand open in a row under each chart: nothing to unfold
  await card.getByRole("button", { name: "Citiraj" }).click();
  await expect(card.getByText(/^Izvor: GridAtlas \(.+\), prema podacima ENTSO-E/)).toBeVisible();
  const csv = page.waitForEvent("download");
  await card.getByRole("button", { name: "Preuzmi podatke (CSV)" }).click();
  expect((await csv).suggestedFilename()).toMatch(/^jedan-mjesec-kroz-godine-.*\.csv$/);
  const png = page.waitForEvent("download");
  await card.getByRole("button", { name: "Spremi sliku (PNG)" }).click();
  expect((await png).suggestedFilename()).toMatch(/\.png$/);
});

test("a link copied without choosing anything still holds what is on screen", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openCompare(page);
  // the latest of everything is written into the address as soon as the data is there
  await expect(page).toHaveURL(/[?&]cm=12&cy=2024%2C2025&cp=2025-12/);
  const card = page.getByRole("region", { name: "Godina prema godini" });
  await card.getByRole("button", { name: "Kopiraj poveznicu na graf" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/\?p=compare&cd=SI%2C2025-12&cm=12&cy=2024%2C2025&cp=2025-12#years$/);
  // and it did not add a step to the history: back leaves the page
  await page.goBack();
  await expect(page).not.toHaveURL(/p=compare/);
});

test("the reports lead to the comparisons, the list and each month", async ({ page }) => {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.goto("/izvjestaji/");
  await page.getByRole("link", { name: "Otvori usporedbe" }).click();
  await expect(page).toHaveURL(/\/\?p=compare&/);
  await expect(page.getByRole("heading", { name: "Usporedbe: mjeseci, godine, zemlje" })).toBeVisible();

  // the monthly card: a download beside the report, served as a PNG (todo: „Nacrt: mjesečna kartica”).
  // The fixture's March 2025 is reported in part, so January–February is the year so far that has figures.
  await page.goto("/izvjestaji/2025-02/");
  const card = page.getByRole("link", { name: "Preuzmi karticu (PNG)" });
  await expect(card).toHaveAttribute("download", "gridatlas-kartica-2025-02.png");
  const picture = await page.request.get("/izvjestaji/2025-02/kartica.png");
  expect(picture.status()).toBe(200);
  expect(picture.headers()["content-type"]).toBe("image/png");
  // the report opens with the month against the same month a year earlier, both complete in the fixture
  const versus = page.locator(".versus");
  await expect(versus.getByRole("heading", { level: 2 })).toContainText("U veljači 2025. obnovljivi izvori");
  await expect(versus.getByRole("columnheader", { name: "Veljača 2024." })).toBeVisible();

  // December's card is the year's, listed on the index: the fixture's 2024 is complete, its 2025 is not
  await page.goto("/izvjestaji/");
  await page.getByRole("link", { name: "2024. u brojkama" }).click();
  await expect(page).toHaveURL(/\/izvjestaji\/2024-12\/$/);
  await expect(page.getByRole("heading", { name: "2024. u brojkama" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Preuzmi karticu (PNG)" })).toHaveAttribute(
    "download",
    "gridatlas-kartica-2024.png",
  );
  const year = await page.request.get("/izvjestaji/2024-12/kartica.png");
  expect(year.status()).toBe(200);
  expect(year.headers()["content-type"]).toBe("image/png");
  await page.goto("/izvjestaji/2025-12/");
  await expect(page.getByRole("heading", { name: "2025. u brojkama" })).toHaveCount(0);

  // from March on the year so far has no figure: no card is offered rather than an empty one
  await page.goto("/izvjestaji/2025-10/");
  await expect(page.getByRole("heading", { name: "Kartica za objavu" })).toHaveCount(0);
  await page.getByRole("link", { name: "Otvori usporedbe" }).click();
  await expect(page).toHaveURL(/\/\?p=compare&cd=SI%2C2025-12&cm=10&cy=2024%2C2025&cp=2025-10$/);
  await expect(
    page
      .getByRole("region", { name: "Jedan mjesec kroz godine" })
      .getByRole("button", { name: "listopad", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Zemlje usporedno" }).getByRole("combobox")).toHaveValue(
    "2025-10",
  );
});

test("the page fits the screen", async ({ page }, testInfo) => {
  await openCompare(page);
  await expect(page.getByRole("region", { name: "Zemlje usporedno" }).getByRole("img")).toBeVisible();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(wide).toBe(false);
  await page.screenshot({
    path: testInfo.outputPath(`${testInfo.project.name}-compare.png`),
    fullPage: true,
  });
});
