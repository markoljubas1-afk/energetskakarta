import { expect, test, type Page } from "@playwright/test";

/**
 * The solar potential layer. The test data has no atlas (it is a separate, manual publication), so the page is
 * handed a small one: two cells of 5 degrees over the region, and a one-pixel picture.
 */
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const SOLAR = {
  version: 1,
  generatedAt: "2026-11-16T20:00:00+00:00",
  source: "Global Solar Atlas 2.0",
  license: "CC-BY-4.0",
  attribution: "Global Solar Atlas 2.0 (World Bank / ESMAP), solar resource data © 2019 Solargis, CC BY 4.0",
  unit: "kWh/kWp per year",
  countries: ["Croatia"],
  bounds: [12, 42, 22, 47],
  min: 1250,
  max: 1300,
  ramp: [
    [900, "#2c1a5c"],
    [1750, "#fcf0a4"],
  ],
  grid: { west: 12, north: 47, cellDeg: 5, cols: 2, rows: 1, values: [1250, 1300] },
  image: "solar/pvout-0123456789abcdef.png",
};

/** The daily shapes behind the house: sun from 07:00 to 17:00 with its peak at noon, an evening household. */
const DAY_OF_SUN = Array.from({ length: 24 }, (_, hour) => Math.max(0, 600 - 100 * Math.abs(hour - 12)));
const DAY_OF_HOUSE = Array.from({ length: 24 }, (_, hour) => (hour >= 18 ? 200 : 90));
const HOME = {
  version: 1,
  generatedAt: "2026-11-18T20:00:00+00:00",
  timezone: "Europe/Zagreb",
  sun: {
    source: "PVGIS 5.3",
    sourceUrl: "https://re.jrc.ec.europa.eu/pvg_tools/en/",
    license: "CC-BY-4.0",
    attribution: "PVGIS © European Communities, 2001-2026",
    plane: { slopeDeg: 35, azimuthDeg: 0 },
    unit: "W/m2",
    grid: { west: 12, south: 44, step: 2, cols: 1, rows: 1 },
    points: [Array.from({ length: 12 }, () => DAY_OF_SUN)],
  },
  household: {
    source: "HEP ODS, nadomjesne krivulje opterećenja (NKO KSK), skupina kućanstvo K0",
    sourceUrl: "https://www.hep.hr/ods/",
    license: "HEP-ODS-permission",
    year: 2026,
    group: "K0",
    unit: "W per 1000 kWh/year",
    months: Array.from({ length: 12 }, () => DAY_OF_HOUSE),
  },
};

async function open(page: Page): Promise<void> {
  await page.route("https://api.maptiler.com/**", (route) => route.abort());
  await page.route("**/local-data/solar/index.json", (route) => route.fulfill({ json: SOLAR }));
  await page.route("**/local-data/solar/pvout-*.png", (route) =>
    route.fulfill({ contentType: "image/png", body: PIXEL }),
  );
  // open water west of Istria: nothing there to select, so the click is the layer's own
  await page.goto("/?l=solar&v=44.9,13.2,9");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
}

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("a click on the map reads the expected yearly output there, with the caveat and the source", async ({
  page,
}) => {
  await open(page);
  const bar = page.getByRole("region", { name: "Sunčani potencijal" });
  await expect(bar.getByText(/Kliknite bilo gdje na karti/)).toBeVisible();
  await expect(bar.getByText(/ne studija izvedivosti/)).toBeVisible();
  await expect(bar.getByText(/© 2019 Solargis, CC BY 4.0/)).toBeVisible();

  const box = await page.locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("the map has no box");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
  await expect(bar.getByText("1.250", { exact: true })).toBeVisible();
  // how many panels a year's consumption would take at this very place: 4,000 kWh at 1,250 kWh/kWp
  await expect(bar.getByRole("slider", { name: /Vaša godišnja potrošnja struje/ })).toHaveValue("4000");
  await expect(bar).toContainText("Ovdje za to treba oko 3,2 kWp, otprilike 8 panela od 430 W.");
  await bar.getByRole("slider", { name: /Vaša godišnja potrošnja struje/ }).fill("10000");
  await expect(bar).toContainText("Ovdje za to treba oko 8 kWp, otprilike 19 panela od 430 W.");
  await expect(bar.getByRole("link", { name: "PVGIS" })).toHaveAttribute(
    "href",
    "https://re.jrc.ec.europa.eu/pvg_tools/en/",
  );

  // the X closes the card only: the layer stays on until it is switched off in the filters, and a new
  // click on the map opens the card again with that place's reading
  await bar.getByRole("button", { name: "Zatvori karticu sunčanog potencijala" }).click();
  await expect(bar).toHaveCount(0);
  await expect(page).toHaveURL(/solar/);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
  await expect(bar.getByText("1.250", { exact: true })).toBeVisible();
});

test("the bar folds away and a click on the map brings it back with the reading", async ({ page }) => {
  await open(page);
  const bar = page.getByRole("region", { name: "Sunčani potencijal" });
  await page.getByRole("button", { name: "Sakrij kartice" }).click();
  await expect(bar).toBeHidden();
  const box = await page.locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("the map has no box");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
  await expect(bar.getByText("1.250", { exact: true })).toBeVisible();
});

test("a link with a place opens the reading and the house there, without a click", async ({ page }) => {
  await page.route("**/local-data/solar/home.json", (route) => route.fulfill({ json: HOME }));
  await page.route("**/local-data/solar/index.json", (route) => route.fulfill({ json: SOLAR }));
  await page.route("**/local-data/solar/pvout-*.png", (route) =>
    route.fulfill({ contentType: "image/png", body: PIXEL }),
  );
  await page.goto("/?l=lines,solar&v=45.8150,15.9819,10&sun=45.8150,15.9819");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  const bar = page.getByRole("region", { name: "Sunčani potencijal" });
  await expect(bar.getByText("1.250", { exact: true })).toBeVisible();
  await expect(bar.getByRole("img", { name: /paneli daju/ })).toBeVisible();
});

test("the house under the calculator shows where the electricity goes, hour by hour, with a battery", async ({
  page,
}, testInfo) => {
  // Two screenshots of the drawing for review: with the map's WebGL in software rendering they take 20–40 s on
  // a loaded CI runner, and the test ran 13–55 s against the 45 s limit on every branch (2026-12-12).
  test.slow();
  await page.route("**/local-data/solar/home.json", (route) => route.fulfill({ json: HOME }));
  await open(page);
  const bar = page.getByRole("region", { name: "Sunčani potencijal" });
  const box = await page.locator(".maplibregl-canvas").boundingBox();
  if (!box) throw new Error("the map has no box");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
  const house = bar.getByRole("img", { name: /paneli daju/ });
  await house.scrollIntoViewIfNeeded();
  // 13:00 without a battery: the panels cover the house and the rest goes to the grid
  await expect(house).toHaveAccessibleName(
    /^U 13:00, prosječan dan, \S+: paneli daju [\d,]+ kW, kuća troši [\d,]+ kW\. U mrežu ide [\d,]+ kW\.$/,
  );
  await expect(house.locator('[data-flow="pvToGrid"]')).toHaveCount(1);
  await expect(house.locator('[data-flow="gridToHome"]')).toHaveCount(0);
  await bar.screenshot({ path: testInfo.outputPath("house-noon.png") });

  // 20:00: no sun, the grid feeds the house
  const hour = bar.getByRole("slider", { name: "Sat u danu" });
  await hour.fill("20");
  await expect(house).toHaveAccessibleName(/^U 20:00, .*paneli daju 0 kW, .*Iz mreže dolazi [\d,]+ kW\.$/);
  await expect(house.locator('[data-flow="gridToHome"]')).toHaveCount(1);
  const before = await bar.getByText(/^Kroz godinu \(izračun\)/).textContent();

  // with a battery the evening comes from it, and the year's shares rise beside the ones without it
  await bar.getByRole("checkbox", { name: "Želim i kućnu bateriju" }).check();
  await expect(house).toHaveAccessibleName(/Baterija daje kući [\d,]+ kW\.$/);
  await expect(house.locator('[data-flow="batteryToHome"]')).toHaveCount(1);
  await expect(house.locator('[data-flow="gridToHome"]')).toHaveCount(0);
  const after = bar.getByText(/^Kroz godinu \(izračun\)/);
  await expect(after).toContainText(/Bez baterije: \d+ % i \d+ %\./);
  expect(await after.textContent()).not.toBe(before);
  await expect(bar).toContainText("PVGIS © European Communities, 2001-2026");
  await expect(bar).toContainText("HEP ODS, nadomjesne krivulje opterećenja");
  await bar.screenshot({ path: testInfo.outputPath("house-evening-battery.png") });

  // the drawing stays inside the bar
  const drawing = await house.boundingBox();
  const around = await bar.boundingBox();
  if (!drawing || !around) throw new Error("no box");
  expect(drawing.x).toBeGreaterThanOrEqual(around.x);
  expect(drawing.x + drawing.width).toBeLessThanOrEqual(around.x + around.width + 0.5);
});

/** The roof planes of the home shapes' one point (Faza 52): an east roof makes 80 % of the best, at 10:00. */
const EAST_DAY = Array.from({ length: 24 }, (_, hour) => Math.max(0, 600 - 100 * Math.abs(hour - 10)));
const plane = (
  id: string,
  facing: string,
  slopeDeg: number,
  azimuthDeg: number,
  yearlyKwh: number,
  day: number[],
) => ({
  id,
  facing,
  slopeDeg,
  azimuthDeg,
  yearlyKwh,
  shape: Array.from({ length: 12 }, () => day),
});
const PLANES = {
  version: 1,
  generatedAt: "2026-11-24T22:00:00+00:00",
  source: "PVGIS 5.3 (European Commission, Joint Research Centre), database PVGIS-SARAH3",
  sourceUrl: "https://re.jrc.ec.europa.eu/pvg_tools/en/",
  license: "CC-BY-4.0",
  attribution: "PVGIS © European Communities, 2001-2026",
  systemLossPercent: 14,
  cell: { col: 0, row: 0, lon: 13, lat: 45 },
  best: { slopeDeg: 36, azimuthDeg: 0, yearlyKwh: 1200 },
  planes: [
    plane("S-15", "S", 15, 0, 1140, DAY_OF_SUN),
    plane("S-30", "S", 30, 0, 1188, DAY_OF_SUN),
    plane("S-45", "S", 45, 0, 1182, DAY_OF_SUN),
    plane("E-30", "E", 30, -90, 960, EAST_DAY),
    plane("flat", "flat", 10, 0, 1110, DAY_OF_SUN),
  ],
};

test("the reader picks the roof's direction and tilt, and the house follows", async ({ page }, testInfo) => {
  // Two screenshots of the drawing for review: with the map's WebGL in software rendering they take 20–40 s on
  // a loaded CI runner, and the test ran 13–55 s against the 45 s limit on every branch (2026-12-12).
  test.slow();
  await page.route("**/local-data/solar/home.json", (route) => route.fulfill({ json: HOME }));
  await page.route("**/local-data/solar/planes/0-0.json", (route) => route.fulfill({ json: PLANES }));
  await page.route("**/local-data/solar/index.json", (route) => route.fulfill({ json: SOLAR }));
  await page.route("**/local-data/solar/pvout-*.png", (route) =>
    route.fulfill({ contentType: "image/png", body: PIXEL }),
  );
  await page.goto("/?l=solar&v=44.9,13.2,9&sun=44.9,13.2");
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  const bar = page.getByRole("region", { name: "Sunčani potencijal" });
  const facing = bar.getByRole("combobox", { name: "Strana krova" });
  await expect(facing).toHaveValue("S");
  // south at 30°: 99 % of the best, 1,238 kWh/kWp of the atlas's 1,250
  await expect(bar).toContainText(
    "Ovaj krov: oko 1.238 kWh po kWp godišnje, 99 % najboljeg krova na ovom mjestu.",
  );
  await facing.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath(`roof-south-${testInfo.project.name}.png`) });

  await facing.selectOption("E");
  await expect(bar).toContainText("80 % najboljeg krova");
  // 4,000 kWh at 1,000 kWh/kWp
  await expect(bar).toContainText("Ovdje za to treba oko 4 kWp, otprilike 10 panela od 430 W.");
  // the east roof's own day: at 08:00 it already makes more than the south roof's day would
  const house = bar.getByRole("img", { name: /paneli daju/ });
  await bar.getByRole("slider", { name: "Sat u danu" }).fill("8");
  await expect(house).toHaveAccessibleName(/^U 08:00, .*paneli daju [\d,]+ kW/);
  await expect(bar).toContainText("Krov nagiba 30° okrenut istoku.");
  await facing.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath(`roof-east-${testInfo.project.name}.png`) });

  await facing.selectOption("flat");
  await expect(bar.getByRole("combobox", { name: "Nagib krova" })).toHaveCount(0);
  await expect(bar).toContainText("Ravni krov, paneli na nosačima od 10° prema jugu.");
  // nothing sticks out of the bar on a phone
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
});
