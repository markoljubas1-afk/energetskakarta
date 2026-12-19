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
 * Then it opens the air page (Z3b, step 6) on Slavonski Brod compared with Zagreb: it reports how long the first
 * card and the last chart took, and saves a picture of every card. On the light desktop run it does so in both
 * languages, saves every card's share picture and the picture "winter in three figures" in both shapes, and
 * writes each card's words to `page-<lang>.json`, for checking the findings' figures against the daily data.
 *
 * Two hosts fail on every preview address and have nothing to do with the layer, so they are counted apart and
 * do not fail the check: MapTiler refuses the basemap until the pages.dev domain is on the key's list, and
 * Cloudflare's own analytics beacon is refused outside the production domain.
 */
import { mkdirSync, writeFileSync } from "node:fs";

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

/** the air page as a link opens it: Slavonski Brod, compared with Zagreb */
// AIR_PAGE picks other cities, e.g. "?p=air&grad=klagenfurt&uz=rijeka" for daily means of an hourly monitor
const PAGE = process.env.AIR_PAGE ?? "?p=air&grad=slavonski-brod&uz=zagreb";
const LANGS = [
  {
    lang: "hr",
    path: "/",
    share: "Podijeli: ",
    save: "Spremi sliku (PNG)",
    winter: "Slika zime u tri brojke",
  },
  {
    lang: "en",
    path: "/en/",
    share: "Share: ",
    save: "Save as picture (PNG)",
    winter: "Winter in three figures, as a picture",
  },
];

/** Saves the download a click starts, under `name`. */
async function saveDownload(page, click, name) {
  const download = page.waitForEvent("download", { timeout: STEP_TIMEOUT });
  await click();
  await (await download).saveAs(`${out}/${name}`);
}

/**
 * The air page in one language: timings, a picture of every card, and with `pictures` every card's share picture,
 * the winter picture in both shapes and the cards' words. Returns the line for the report.
 */
async function checkPage(page, run, words, pictures) {
  const started = Date.now();
  await page.goto(new URL(`${words.path}${PAGE}`, base).href, { waitUntil: "domcontentloaded" });
  const cards = page.locator('section[id^="air-"]');
  await page.locator("#air-explain canvas").waitFor({ timeout: STEP_TIMEOUT });
  const firstCard = Date.now() - started;
  await page.locator("#air-winters canvas").first().waitFor({ timeout: STEP_TIMEOUT });
  const lastChart = Date.now() - started;
  await page.waitForTimeout(1500); // the charts' own drawing animation
  const ids = await cards.evaluateAll((all) => all.map((card) => card.id));
  const texts = {};
  for (const id of ids) {
    const card = page.locator(`#${id}`);
    await card.screenshot({ path: `${out}/${run.name}-page-${words.lang}-${id}.png` });
    texts[id] = await card.innerText();
    if (!pictures) continue;
    const share = card.getByRole("button", { name: new RegExp(`^${words.share}`) });
    if ((await share.count()) === 0) continue;
    // a card with only a table offers no picture: its menu has no such item, open or closed
    const save = card.getByRole("button", { name: words.save, includeHidden: true });
    if ((await save.count()) === 0) continue;
    await share.first().click();
    await saveDownload(page, () => save.click(), `picture-${words.lang}-${id}.png`);
    await page.keyboard.press("Escape");
    // the menu is closed before the next card's is opened
    await save.waitFor({ state: "hidden", timeout: STEP_TIMEOUT });
  }
  if (pictures) {
    await page.getByRole("button", { name: words.winter }).click();
    const dialog = page.getByRole("dialog");
    const picture = dialog.getByRole("img");
    await picture.waitFor({ timeout: STEP_TIMEOUT });
    texts.airwinter = await picture.getAttribute("aria-label");
    const download = dialog.getByRole("button", { name: /PNG/ });
    await saveDownload(page, () => download.click(), `picture-${words.lang}-airwinter-wide.png`);
    await dialog.getByRole("radio").nth(1).check();
    await saveDownload(page, () => download.click(), `picture-${words.lang}-airwinter-story.png`);
    await page.keyboard.press("Escape");
    writeFileSync(`${out}/page-${words.lang}.json`, `${JSON.stringify(texts, null, 2)}\n`);
  }
  return `page ${words.lang}: first card ${firstCard} ms, last chart ${lastChart} ms, ${ids.length} cards`;
}

const browser = await chromium.launch();
let failed = false;
try {
  for (const run of RUNS) {
    const context = await browser.newContext({ ...run.device, acceptDownloads: true });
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
    // the air page: both languages and every picture once, on the light desktop; the page alone elsewhere
    const pages = [];
    for (const words of run.name === "desktop-light" ? LANGS : LANGS.slice(0, 1)) {
      pages.push(await checkPage(page, run, words, run.name === "desktop-light"));
    }

    console.log(
      `${run.name}: ${pages.join("; ")}; bar ${barShown} ms, cities ${citiesShown} ms, week after click ${weekDrawn} ms, ` +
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
