/**
 * Checks the hidden air quality layer on a preview address (tasks/todo.md, Faza Z, Z2 step 8 and Z3 step 6): the layer only
 * exists in builds made with VITE_FEATURES=air, i.e. pull request previews while FEATURES_PREVIEW=air is set.
 *
 *   node scripts/air-preview.mjs <preview url> <output dir>
 *
 * For light and dark on a desktop and light on a phone it switches the layer on from the layer list, the way a
 * visitor would, and reports how long the bar took to appear, to show its cities (now.json loaded) and to draw
 * a city's week after a click. It then opens the city's "Zime" tab and reports how long the winter patterns took
 * to load and the worst week's charts to draw. It saves a picture of the page and of the bar, a picture of the
 * top of the "Zime" tab and one per section (each section scrolled to the top of the bar), and fails on a page error, a
 * console error or a step that never happens.
 *
 * Two hosts fail on every preview address and have nothing to do with the layer, so they are counted apart and
 * do not fail the check: MapTiler refuses the basemap until the pages.dev domain is on the key's list, and
 * Cloudflare's own analytics beacon is refused outside the production domain.
 */
import { mkdirSync } from "node:fs";

import { chromium, devices } from "@playwright/test";

const [base, out] = process.argv.slice(2);
if (!base || !out) {
  console.error("usage: node scripts/air-preview.mjs <preview url> <output dir>");
  process.exit(2);
}
mkdirSync(out, { recursive: true });

// The map opens dark whatever the system says and keeps a reader's choice (src/app/theme.ts), so the theme is
// set the way a reader's earlier choice would be, not through the browser's colour scheme.
const THEME_KEY = "energymap-theme";
const RUNS = [
  { name: "desktop-light", device: { viewport: { width: 1440, height: 900 } }, theme: "light" },
  { name: "desktop-dark", device: { viewport: { width: 1440, height: 900 } }, theme: "dark" },
  { name: "mobile-light", device: devices["Pixel 7"], theme: "light" },
];
const STEP_TIMEOUT = 60_000;
const PREVIEW_ONLY = ["api.maptiler.com", "cloudflareinsights.com"];
const previewOnly = (text) => PREVIEW_ONLY.some((host) => text.includes(host));
// The worst week has four line charts (PM2.5, temperature, boundary layer, wind); the months chart is the fifth.
const EPISODE_CHARTS = 4;

/**
 * Finds the box that scrolls the bar and, when asked, scrolls it so that a heading sits at its top. Returns the
 * box's place on the screen, for clipping the picture. scrollIntoView would also move the page, which on a phone
 * shifts the whole layout.
 */
function scrollBarTo(heading, scroll) {
  let box = heading.parentElement;
  while (
    box &&
    !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))
  ) {
    box = box.parentElement;
  }
  if (!box) throw new Error("the bar has no scrolling box");
  // a little room above the heading: the phone's sheet keeps its handle over the top of the box
  if (scroll) box.scrollTop += heading.getBoundingClientRect().top - box.getBoundingClientRect().top - 48;
  const { x, y, width, height } = box.getBoundingClientRect();
  return { x, y, width, height };
}

/** Waits until the panel shows at least `least` drawn charts (Chart.js canvases). */
async function expectCharts(panel, least) {
  const deadline = Date.now() + STEP_TIMEOUT;
  while ((await panel.locator("canvas").count()) < least) {
    if (Date.now() > deadline) throw new Error(`fewer than ${least} charts after ${STEP_TIMEOUT} ms`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

const browser = await chromium.launch();
let failed = false;
try {
  for (const run of RUNS) {
    const context = await browser.newContext(run.device);
    await context.addInitScript(
      ([key, theme]) => window.localStorage.setItem(key, theme),
      [THEME_KEY, run.theme],
    );
    const page = await context.newPage();
    const errors = [];
    let ignored = 0;
    page.on("pageerror", (error) => errors.push(`page: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      if (previewOnly(`${message.location().url} ${message.text()}`)) ignored += 1;
      else errors.push(`console: ${message.text()}`);
    });

    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator('[data-map-status="ready"]').waitFor({ timeout: STEP_TIMEOUT });
    const shown = await page.evaluate(() => document.documentElement.dataset.theme);
    if (shown !== run.theme) throw new Error(`${run.name}: the page shows the ${shown} theme`);
    const filters = page.getByRole("button", { name: "Filtri i pregled" });
    if (await filters.isVisible()) await filters.click();

    const started = Date.now();
    await page.getByRole("checkbox", { name: "Kvaliteta zraka (pregled)" }).check();
    const bar = page.getByRole("region", { name: "Kvaliteta zraka (pregled)" });
    await bar.waitFor({ timeout: STEP_TIMEOUT });
    const barShown = Date.now() - started;
    const hide = page.getByRole("button", { name: "Sakrij filtre i pregled" });
    if (await hide.isVisible()) await hide.click();

    const zagreb = bar.getByRole("button", { name: /Zagreb/ });
    await zagreb.waitFor({ timeout: STEP_TIMEOUT });
    const citiesShown = Date.now() - started;

    const clicked = Date.now();
    await zagreb.click();
    await bar.getByRole("img", { name: /onečišćenja/ }).waitFor({ timeout: STEP_TIMEOUT });
    const weekDrawn = Date.now() - clicked;

    await page.waitForTimeout(1500); // the chart's own drawing animation
    await page.screenshot({ path: `${out}/${run.name}.png` });
    await bar.screenshot({ path: `${out}/${run.name}-bar.png` });

    // The "Zime" tab: patterns.json loads on the first click, the worst week's four charts come last.
    const winters = Date.now();
    await bar.getByRole("tab", { name: "Zime" }).click();
    const panel = bar.getByRole("tabpanel");
    await panel.getByRole("heading", { name: /^Hladno i bez miješanja/ }).waitFor({ timeout: STEP_TIMEOUT });
    const patternsShown = Date.now() - winters;
    await panel.getByRole("heading", { name: /^Najgori tjedan/ }).waitFor({ timeout: STEP_TIMEOUT });
    await expectCharts(panel, EPISODE_CHARTS + 1);
    const episodeDrawn = Date.now() - winters;
    await page.waitForTimeout(1500);
    const sections = panel.getByRole("heading", { level: 4 });
    const count = await sections.count();
    // The picture is clipped to the box that scrolls: on a phone the bar is taller than the screen and its
    // sheet does the scrolling, so a picture of the bar itself would be mostly off screen.
    const first = await sections.first().evaluate(scrollBarTo, false);
    await page.screenshot({ path: `${out}/${run.name}-winters-0.png`, clip: first });
    for (let i = 0; i < count; i++) {
      const clip = await sections.nth(i).evaluate(scrollBarTo, true);
      await page.screenshot({ path: `${out}/${run.name}-winters-${i + 1}.png`, clip });
    }
    console.log(
      `${run.name}: bar ${barShown} ms, cities ${citiesShown} ms, week after click ${weekDrawn} ms, ` +
        `winters ${patternsShown} ms, worst week drawn ${episodeDrawn} ms, ${count} sections` +
        (ignored > 0 ? `, ${ignored} preview-only errors (${PREVIEW_ONLY.join(", ")})` : "") +
        (errors.length > 0 ? `, ERRORS: ${errors.join(" | ")}` : ""),
    );
    if (errors.length > 0) failed = true;
    await context.close();
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
