import { expect, test } from "@playwright/test";

/**
 * "?pic=geothermal" opens the pictures on geothermal energy through the years. The test data has two years
 * only, so the page is handed a document with Eurostat's figures of 2026-12-21 for two countries.
 */
const years = (rows: [year: number, gwh: number, mw: number, heatTj: number][]) =>
  rows.map(([year, gwh, mw, heatTj]) => ({
    year,
    gwh,
    mw,
    heatTj,
    generationFlag: null,
    capacityFlag: null,
    heatFlag: null,
  }));
const dataset = (name: string) => ({
  dataset: name,
  url: `https://ec.europa.eu/eurostat/databrowser/view/${name}/default/table`,
  updated: null,
});
const STATS = {
  version: 1,
  source: "Eurostat",
  license: "CC-BY-4.0",
  generation: dataset("nrg_bal_peh"),
  capacity: dataset("nrg_inf_epcrw"),
  heat: dataset("nrg_bal_c"),
  retrievedAt: "2026-12-21T11:53:40+00:00",
  year: 2024,
  countries: {
    HR: years([
      [2020, 93.7, 10, 302.8],
      [2021, 89.7, 10, 207.8],
      [2022, 72.7, 10, 198.3],
      [2023, 20.6, 10, 174.4],
      [2024, 0, 10, 172.8],
    ]),
    SI: years([
      [2020, 0, 0, 439.23],
      [2021, 0, 0, 452.03],
      [2022, 0, 0, 532.12],
      [2023, 0, 0, 545.31],
      [2024, 0, 0, 563.86],
    ]),
  },
  behind: [],
  flagLabels: {},
};

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("the picture of geothermal energy through the years opens from its link and can be saved", async ({
  page,
}, testInfo) => {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.route(/\/local-data\/eurostat\/geothermal\.json/, (route) => route.fulfill({ json: STATS }));
  await page.goto("/?pic=geothermal");
  const dialog = page.getByRole("dialog", { name: "Slika za dijeljenje" });
  await expect(dialog.getByLabel("Što je na slici")).toHaveValue("geothermal");
  const picture = dialog.getByRole("img");
  await expect(picture).toHaveAccessibleName(
    /Hrvatska · 2020\.–2024\.: Geotermalna struja 0 GWh \(najviše 93,7 GWh \(2020\.\)\).*Izravno korištena toplina 48 GWh \(−43\s% od 2020\.\)/,
  );
  await dialog.getByRole("radio").nth(1).check();
  const downloading = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Preuzmi sliku (PNG)" }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/^gridatlas-geotermalna-hr-2024-story-\d{4}-\d{2}-\d{2}\.png$/);
  await file.saveAs(testInfo.outputPath("geothermal-card.png"));
  // a country without electricity has the heat alone
  await dialog.getByRole("combobox", { name: "Zemlja", exact: true }).selectOption("SI");
  await expect(picture).toHaveAccessibleName(/Slovenija · 2020\.–2024\.: Izravno korištena toplina 157 GWh/);
  await expect(picture).not.toHaveAccessibleName(/struja/);
});
