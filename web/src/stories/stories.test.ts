import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { LAYER_KEYS, SCOPE_COUNTRIES, TECHNOLOGIES, VOLTAGE_CLASSES } from "../domain";
import { HOME_BOUNDS } from "../map/firstView";
import { fitZoom, MARK_MARGIN, MAX_ZOOM_OUT } from "../map/frame";
import { defaultState, LANGS, parseState, serializeState } from "../state/url";
import { marksInView } from "./marks";
import { applyStep, isStoryKey, leave, remember, sameBefore, STORIES, STORY_KEYS } from "./stories";

describe("guided stories", () => {
  it("has every story the address knows, each with a handful of steps in both languages", () => {
    expect(Object.keys(STORIES)).toEqual([...STORY_KEYS]);
    for (const key of STORY_KEYS) {
      const story = STORIES[key];
      expect(story.key).toBe(key);
      expect(story.steps.length).toBeGreaterThanOrEqual(4);
      expect(story.steps.length).toBeLessThanOrEqual(6);
      // the card keys its progress dots by the Croatian title
      expect(new Set(story.steps.map((step) => step.title.hr)).size).toBe(story.steps.length);
      for (const lang of LANGS) {
        expect(story.title[lang].length).toBeGreaterThan(5);
        expect(story.summary[lang].length).toBeGreaterThan(20);
        for (const step of story.steps) {
          expect(step.title[lang].length, `${key}: ${step.title.hr}`).toBeGreaterThanOrEqual(3);
          // two or three sentences: enough to say something, short enough to read while the map moves
          expect(step.text[lang].length, `${key}: ${step.title.hr}`).toBeGreaterThan(60);
          expect(step.text[lang].length, `${key}: ${step.title.hr}`).toBeLessThan(330);
        }
      }
    }
  });

  it("only shows what the map has: known layers, countries, technologies, voltages, and places in the region", () => {
    const [west, south, east, north] = [6, 35, 23.5, 49.5];
    expect(HOME_BOUNDS[0]).toBeGreaterThan(west);
    for (const story of Object.values(STORIES)) {
      for (const step of story.steps) {
        const where = `${story.key}: ${step.title.hr}`;
        // a step shows a layer of the map, or the air quality layer, which is not one of them
        expect(step.layers.length > 0 || step.air === true, where).toBe(true);
        for (const layer of step.layers) expect(LAYER_KEYS, where).toContain(layer);
        for (const country of step.countries ?? []) expect(SCOPE_COUNTRIES, where).toContain(country);
        if (step.spotlight?.kind === "technology")
          expect(TECHNOLOGIES, where).toContain(step.spotlight.value);
        if (step.spotlight?.kind === "voltage")
          expect(VOLTAGE_CLASSES, where).toContain(step.spotlight.value);
        // a technology can only be lit where plants are drawn, a voltage where lines are
        if (step.spotlight?.kind === "technology") expect(step.layers, where).toContain("plants");
        if (step.spotlight?.kind === "voltage") expect(step.layers, where).toContain("lines");
        expect(step.view.lng, where).toBeGreaterThan(west);
        expect(step.view.lng, where).toBeLessThan(east);
        expect(step.view.lat, where).toBeGreaterThan(south);
        expect(step.view.lat, where).toBeLessThan(north);
        expect(step.view.zoom, where).toBeGreaterThanOrEqual(5);
        expect(step.view.zoom, where).toBeLessThanOrEqual(12);
      }
    }
  });

  it("applies a step as a state the address can hold, and gives the map back when it ends", () => {
    const mine = parseState("?l=lines,plants,cities&c=HR,SI&y=1990&sel=osm:way/1&story=granice", "hr");
    const before = remember({ ...mine, story: null });
    const step = STORIES.granice.steps[3];
    if (!step) throw new Error("the story has a fourth step");
    const shown = applyStep(mine, step);
    expect([...shown.layers]).toEqual(["lines"]);
    expect(shown.live).toBe(true);
    expect(shown.countries.size).toBe(0);
    expect(shown.selected).toBeNull();
    expect(shown.year).toBeNull();
    expect(shown.story).toBe("granice");
    // what a step shows survives a trip through the address bar
    const again = parseState(serializeState(shown, "hr"), "hr");
    expect([...again.layers]).toEqual([...shown.layers]);
    expect(again.live).toBe(true);
    expect(again.story).toBe("granice");

    const after = leave(shown, before);
    expect(after.story).toBeNull();
    expect([...after.layers]).toEqual(["lines", "plants", "cities"]);
    expect([...after.countries]).toEqual(["HR", "SI"]);
    expect(after.year).toBe(1990);
    expect(after.live).toBe(false);
    expect(sameBefore(before, after)).toBe(true);
    expect(sameBefore(before, shown)).toBe(false);
  });

  it("turns the air layer on for the steps of the air story, off for any other, and gives it back", () => {
    const mine = parseState("?l=lines,plants&zrak=1&story=zrak", "hr");
    const before = remember({ ...mine, story: null });
    // every step of the air story shows the layer it is about, and nothing that would draw over it
    for (const step of STORIES.zrak.steps) {
      expect(step.air, step.title.hr).toBe(true);
      const shown = applyStep(mine, step);
      expect(shown.air).toBe(true);
      expect(parseState(serializeState(shown, "hr"), "hr").air).toBe(true);
    }
    // another story's step puts the layer away while it tells its own, and the reader gets it back
    const other = STORIES.granice.steps[0];
    if (!other) throw new Error("the story has a first step");
    const shown = applyStep(mine, other);
    expect(shown.air).toBe(false);
    expect(sameBefore(before, shown)).toBe(false);
    const after = leave(shown, before);
    expect(after.air).toBe(true);
    expect(sameBefore(before, after)).toBe(true);
    // and a reader who had it off gets it off again after the air story
    const plain = parseState("?l=lines&story=zrak", "hr");
    const first = STORIES.zrak.steps[0];
    if (!first) throw new Error("the story has a first step");
    expect(leave(applyStep(plain, first), remember({ ...plain, story: null })).air).toBe(false);
  });

  it("teaches how to read the air layer without a figure that ages or a claim about causes", () => {
    const { steps } = STORIES.zrak;
    expect(steps).toHaveLength(5);
    // the steps about the circles start with the cards folded, or the air card would cover the map; the two
    // about the list and a city's card show them
    expect(steps.map((step) => step.cards ?? "shown")).toEqual([
      "folded",
      "folded",
      "shown",
      "shown",
      "folded",
    ]);
    for (const lang of LANGS) {
      const all = steps.map((step) => `${step.title[lang]} ${step.text[lang]}`).join(" ");
      // the only numbers are the map's own rules: the eight hours after which a reading is grey
      const figures = all.replace(/PM2[.,]5|PM10|NO₂/g, "").match(/\d+/g) ?? [];
      expect(figures).toEqual(["8"]);
      expect(all).toMatch(/iszz\.azo\.hr/);
      expect(all).toMatch(/EEA/);
      // it says what the colours mean, not why the air is bad or what it does to health
      expect(all).not.toMatch(/zdravlj|health|grijanj|heating|inverzij|inversion|promet uzrok|caused by/i);
    }
  });

  it("names geothermal sites as overrides/geothermal.yaml has them today: their place and their phase", () => {
    // the story's text is fixed, the file is not: a plant that runs again must not stay "stopped" here
    const yaml = readFileSync(
      resolve(import.meta.dirname, "../../../overrides/geothermal.yaml"),
      "utf8",
    ).replaceAll("\r\n", "\n");
    const sites = new Map(
      yaml
        .split(/^ {2}- id: /m)
        .slice(1)
        .map((block) => {
          const field = (name: string) => new RegExp(`^ {4}${name}: (.+)$`, "m").exec(block)?.[1]?.trim();
          return [
            block.slice(0, block.indexOf("\n")).trim(),
            { status: field("status"), at: [Number(field("lon")), Number(field("lat"))] },
          ] as const;
        }),
    );
    const statuses = (...ids: string[]) => ids.map((id) => sites.get(id)?.status);
    const points = (...ids: string[]) => ids.map((id) => sites.get(id)?.at);
    const { steps } = STORIES.geotermalna;
    expect(steps).toHaveLength(6);
    const marksOf = (index: number) => steps[index]?.marks?.map((mark) => [mark.lng, mark.lat]);
    expect(statuses("velika-1")).toEqual(["stopped"]);
    expect(marksOf(3)).toEqual(points("velika-1"));
    // exactly the sites that run
    const running = [...sites].filter(([, site]) => site.status === "operating").map(([id]) => id);
    expect(running.sort()).toEqual(["bizovac", "bosnjaci", "sveta-nedelja", "topusko", "zagreb"]);
    expect(marksOf(4)).toEqual(points("topusko", "zagreb", "bizovac", "bosnjaci"));
    // exactly the power plants in preparation
    const planned = [...sites].filter(([, site]) => site.status === "project").map(([id]) => id);
    expect(planned.sort()).toEqual(["babina-greda", "kutnjak", "legrad-1", "slatina-2"]);
    expect(marksOf(5)).toEqual(points("legrad-1", "slatina-2", "babina-greda"));
    for (const step of steps) {
      expect(step.layers, step.title.hr).toEqual(["geothermal"]);
      expect(step.cards, step.title.hr).toBe("folded");
      // places, not faults, and on a narrow phone all of them still on screen
      for (const mark of step.marks ?? []) expect(mark.place, mark.label.hr).toBe(true);
      const keep = marksInView(step.marks ?? []);
      if (keep.length === 0) continue;
      const zoom = fitZoom(step.view, step.view.zoom, keep, { width: 360, height: 340 }, MARK_MARGIN);
      expect(zoom, step.title.hr).toBeGreaterThan(step.view.zoom - MAX_ZOOM_OUT);
    }
  });

  it("reads the story from the address and ignores one it does not know", () => {
    expect(parseState("?story=put-struje", "hr").story).toBe("put-struje");
    expect(parseState("?story=nepoznata", "hr").story).toBeNull();
    expect(defaultState("hr").story).toBeNull();
    expect(serializeState(defaultState("hr"), "hr")).toBe("");
    expect(isStoryKey("granice")).toBe(true);
    expect(isStoryKey(null)).toBe(false);
  });

  it("gives a point of light only to a story with a route, and lets it travel exactly once", () => {
    for (const story of Object.values(STORIES)) {
      const modes = story.steps.flatMap((step) => (step.traveller ? [step.traveller] : []));
      if (story.route === undefined) {
        expect(modes, story.key).toEqual([]);
        continue;
      }
      // it waits, travels, and has arrived, in that order; the journey itself runs along the lines
      expect(modes, story.key).toEqual(["start", "travel", "end"]);
      const travelling = story.steps.find((step) => step.traveller === "travel");
      expect(travelling?.layers, story.key).toContain("lines");
    }
    expect(STORIES.kilovatsat.route).toBe("dalmacija-zagreb");
  });

  it("tells N-1 on the real grid, then the outages of 21 June 2024 in the order the ENTSO-E report gives", () => {
    const story = STORIES["kad-ispadne-vod"];
    expect(story.steps).toHaveLength(6);
    // the 400 kV mesh first, lit
    expect(story.steps[0]?.spotlight).toEqual({ kind: "voltage", value: "380+" });
    // the incident's times (CEST, as in the report): first trip, second trip, collapse
    for (const lang of LANGS) {
      expect(story.steps.slice(2, 5).map((step) => /\d\d:\d\d/.exec(step.title[lang])?.[0])).toEqual([
        "12:09",
        "12:21",
        "12:24",
      ]);
    }
    // the first trip in Montenegro (Podgorica 2 at 19.20, 42.46; Ribarevine at 19.74, 42.99), the second
    // by the Albanian-Greek border near Korçë; both on screen, the lines lit
    const [, , first, second] = story.steps;
    expect(first?.view.lng).toBeGreaterThan(19.2);
    expect(first?.view.lng).toBeLessThan(19.74);
    expect(first?.view.lat).toBeGreaterThan(42.46);
    expect(first?.view.lat).toBeLessThan(42.99);
    expect(second?.view.lng).toBeGreaterThan(20.6);
    expect(second?.view.lng).toBeLessThan(21.4);
    expect(second?.view.lat).toBeGreaterThan(40.3);
    expect(second?.view.lat).toBeLessThan(40.9);
    for (const step of [first, second]) {
      expect(step?.layers).toContain("lines");
      expect(step?.spotlight).toEqual({ kind: "voltage", value: "380+" });
    }
  });

  it("marks where the lines failed, and keeps the first fault, quiet, while the second happens", () => {
    const steps = STORIES["kad-ispadne-vod"].steps;
    expect(steps.map((step) => step.marks?.length ?? 0)).toEqual([0, 0, 1, 2, 2, 0]);
    // each mark's label carries the time of the step that brings it, in both languages
    for (const lang of LANGS) {
      const labels = steps[4]?.marks?.map((mark) => /\d\d:\d\d/.exec(mark.label[lang])?.[0]);
      expect(labels).toEqual(["12:09", "12:21"]);
      expect(steps[2]?.marks?.[0]?.label[lang]).toContain("12:09");
      // the first fault's place is not in the report, so its label says the mark is approximate
      expect(steps[2]?.marks?.[0]?.label[lang]).toMatch(lang === "hr" ? /\(približno\)$/ : /\(approx\.\)$/);
      expect(steps[3]?.marks?.[1]?.label[lang]).not.toMatch(/približno|approx/);
    }
    // only the step's own fault pulses; the earlier one, and both at the collapse, stay quiet
    expect(steps.slice(2, 5).map((step) => step.marks?.map((mark) => mark.past === true))).toEqual([
      [false],
      [true, false],
      [true, true],
    ]);
    // the first on the line between Podgorica 2 (19.20, 42.46) and Ribarevine (19.74, 42.99); the second in
    // Albania, east of Zemblak (20.88, 40.70) and short of the Greek border (about 21.03 on that line)
    const [first, second] = steps[4]?.marks ?? [];
    expect(first?.lng).toBeGreaterThan(19.2);
    expect(first?.lng).toBeLessThan(19.74);
    expect(first?.lat).toBeGreaterThan(42.46);
    expect(first?.lat).toBeLessThan(42.99);
    expect(second?.lng).toBeGreaterThan(20.88);
    expect(second?.lng).toBeLessThan(21.02);
    expect(second?.lat).toBeGreaterThan(40.58);
    expect(second?.lat).toBeLessThan(40.7);
    // the step's own fault, and both at the collapse, are on screen in a modest map, 600 by 500 px around the
    // view's middle (a 512 px world at zoom 0; north-south degrees shrink with the cosine of the latitude); the
    // earlier fault may be off screen while the map is by the second
    for (const [index, step] of steps.entries()) {
      const degreesPerPx = 360 / 512 / 2 ** step.view.zoom;
      for (const mark of (step.marks ?? []).filter((m) => m.past !== true || index === 4)) {
        expect(Math.abs(mark.lng - step.view.lng)).toBeLessThan(300 * degreesPerPx);
        const north = Math.cos((step.view.lat * Math.PI) / 180);
        expect(Math.abs(mark.lat - step.view.lat)).toBeLessThan(250 * degreesPerPx * north);
      }
    }
    // on a narrow phone (360 px, the story's card leaving about 340 px of map above it) the map goes out
    // for them (map/frame.ts), and not so far that it stops at its limit and leaves one outside
    for (const step of steps) {
      const keep = marksInView(step.marks ?? []);
      if (keep.length === 0) continue;
      const zoom = fitZoom(step.view, step.view.zoom, keep, { width: 360, height: 340 }, MARK_MARGIN);
      expect(zoom).toBeGreaterThan(step.view.zoom - MAX_ZOOM_OUT);
    }
  });
});
