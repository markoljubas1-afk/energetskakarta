import { describe, expect, it } from "vitest";

import { parsePatterns, type AirPatterns } from "../data/airPatterns";
import { AIR_PATTERNS_RAW } from "../data/airPatterns.fixture";
import { createI18n } from "../i18n";
import { sharedLastWinter, storyFacts, storyLeads } from "./story";

const hr = createI18n("hr");
const en = createI18n("en");
const zagreb = parsePatterns(AIR_PATTERNS_RAW, "zagreb");

/** Zagreb's file changed where a test needs it, under another city's name */
function city(
  change: (raw: Record<string, unknown>) => void,
  id = "slavonski-brod",
  name = "Slavonski Brod",
) {
  const raw = JSON.parse(JSON.stringify(AIR_PATTERNS_RAW)) as Record<string, unknown>;
  raw.city = { ...(raw.city as object), id, name };
  change(raw);
  return parsePatterns(raw, id);
}

const stats = (median: number, days = 80) => ({ days, median, p90: median * 2 });

describe("the figures behind the story (Z3b, step 4)", () => {
  it("picks Zagreb's worst and best month, its extreme weather, wind and worst week from the published file", () => {
    const facts = storyFacts(zagreb);
    expect(facts.months?.worst).toEqual({ index: 0, median: 26.8 });
    expect(facts.months?.best).toEqual({ index: 4, median: 8.1 });
    expect(facts.regimes?.coldLow.median).toBe(53.9);
    expect(facts.regimes?.warmHigh.median).toBe(13.0);
    // in Zagreb a low layer is worse the colder it is: nothing to point out
    expect(facts.regimes?.warmLowOverMild).toBeNull();
    expect(facts.wind).toMatchObject({
      calm: { median: 32.2 },
      windy: { median: 11.4, days: 65 },
      allDays: 1165,
    });
    expect(facts.episode).toMatchObject({
      firstDay: "2016-01-03",
      mean: 91.6,
      worst: { value: 144.6 },
      missing: 1,
    });
  });

  it("compares whole winters only: the first and last whole one, and the worst", () => {
    const winters = storyFacts(zagreb).winters;
    // 2012/13 was measured on 60 of its 90 days, so the series' first whole winter is 2013/14
    expect(winters?.first).toEqual({ season: "2013/14", days: 90, median: 27.8, daysOver: 51 });
    expect(winters?.last.season).toBe("2024/25");
    expect(winters?.worst).toEqual({ season: "2016/17", days: 89, median: 39.8, daysOver: 66 });
  });

  it("points out warm days with a low layer when they were worse than mild ones (as in Slavonski Brod)", () => {
    const brod = city((raw) => {
      const [cold, mild, warm] = raw.regimes as [unknown[], unknown[], unknown[]];
      raw.regimes = [cold, [stats(59.5, 140), ...mild.slice(1)], [stats(71.7, 82), ...warm.slice(1)]];
    });
    expect(storyFacts(brod).regimes?.warmLowOverMild).toMatchObject({
      warmLow: { median: 71.7 },
      mildLow: { median: 59.5 },
    });
    expect(storyLeads([brod], hr).regimes).toContain(
      "na 5 °C ili toplije, uz sloj ispod 400 m, medijan je 71,7 µg/m³, više nego na 0–5 °C uz jednako nizak sloj (59,5 µg/m³). To pokazuje što se poklapa, a ne što je uzrok.",
    );
  });

  it("leaves out a finding whose figures are missing, rather than guess", () => {
    const sparse = city((raw) => {
      const [cold, mild, warm] = raw.regimes as [unknown[], unknown[], unknown[]];
      raw.regimes = [[{ days: 12 }, ...cold.slice(1)], mild, warm];
      (raw.wind as unknown[])[2] = { days: 9 };
      raw.episode = null;
      // one whole winter only: nothing to compare it with
      raw.winters = [{ season: "2015/16", days: 90, median: 30, p90: 60, daysOver: 50 }];
    });
    const facts = storyFacts(sparse);
    expect(facts.regimes).toBeNull();
    expect(facts.wind).toBeNull();
    expect(facts.episode).toBeNull();
    expect(facts.winters).toBeNull();
    const leads = storyLeads([sparse], hr);
    expect([leads.regimes, leads.wind, leads.episode, leads.winters]).toEqual([null, null, null, null]);
    expect(leads.months).not.toBeNull();
    expect(storyLeads([], hr)).toEqual({
      months: null,
      regimes: null,
      wind: null,
      episode: null,
      winters: null,
    });
  });
});

describe("the story's sentences", () => {
  it("say Zagreb's findings with its figures, in Croatian", () => {
    const leads = storyLeads([zagreb], hr);
    expect(leads.months).toBe(
      "Najlošiji mjesec je siječanj, s medijanom dnevnog PM2.5 od 26,8 µg/m³. Najbolji je svibanj, s 8,1 µg/m³: 3,3 puta manje. Medijan iznad 25 µg/m³ znači da je više od pola dana u tom mjesecu bilo iznad dnevne granične vrijednosti EU za 2030.",
    );
    expect(leads.regimes).toBe(
      "Kad je srednja dnevna temperatura ispod 0 °C, a granični sloj ni danju ne naraste do 400 m, medijan dnevnog PM2.5 je 53,9 µg/m³. Na 5 °C ili toplije, uz sloj od 800 m ili više, medijan je 13 µg/m³: 4,1 puta manje.",
    );
    expect(leads.wind).toBe(
      "Na danima sa srednjim vjetrom slabijim od 2 m/s medijan je 32,2 µg/m³, a uz vjetar od 4 m/s ili jači 11,4 µg/m³. Takvih je vjetrovitih zimskih dana malo: 65 dana od 1.165.",
    );
    expect(leads.episode).toBe(
      "Najgori tjedan počeo je 3. siječnja 2016., s prosjekom od 91,6 µg/m³. Najgori dan u tri prikazana tjedna, 8. siječnja 2016., imao je 144,6 µg/m³, 5,8 puta više od dnevne granične vrijednosti EU za 2030. Dani bez mjerenja u tri prikazana tjedna: 1 dan.",
    );
    expect(leads.winters).toBe(
      "Prva cijela zima u nizu, 2013/14, imala je medijan od 27,8 µg/m³ i 51 dan iznad 25 µg/m³. Zadnja cijela, 2024/25, imala je 20,4 µg/m³ i 35 dana. Najgora cijela zima bila je 2016/17, s medijanom od 39,8 µg/m³.",
    );
  });

  it("speak English with the English templates", () => {
    expect(storyLeads([zagreb], en).months).toBe(
      "The worst month is January, with a median day of 26.8 µg/m³ of PM2.5. The best is May, with 8.1 µg/m³: 3.3 times less. A median above 25 µg/m³ means that more than half of the days in that month were above the EU daily limit value for 2030.",
    );
  });

  it("say nothing of the limit where the figures stay under it, and call windy days few only when they are", () => {
    const clean = city((raw) => {
      raw.months = (raw.months as { days: number }[]).map((group, index) =>
        stats(index === 0 ? 20 : 8, group.days),
      );
      raw.wind = [stats(30, 500), stats(20, 400), stats(10, 300)];
      const episode = raw.episode as { pm25: (number | null)[] };
      episode.pm25 = episode.pm25.map((value) => (value === null ? null : Math.min(value, 24)));
    });
    const leads = storyLeads([clean], hr);
    expect(leads.months).not.toContain("Medijan iznad");
    expect(leads.wind).not.toContain("malo");
    // every day capped at 24: the first of the equal days is the worst
    expect(leads.episode).toContain(
      "Najgori dan u tri prikazana tjedna bio je 27. prosinca 2015., s 24 µg/m³.",
    );
    expect(leads.episode).not.toContain("puta više");
  });

  it("compare two cities in the same winter, the last one whole in both", () => {
    const other = city((raw) => {
      // its 2024/25 is partial: the shared winter is the one before
      raw.winters = (raw.winters as { season: string; days: number }[]).map((winter) =>
        winter.season === "2024/25" ? { ...winter, days: 40 } : winter,
      );
    });
    const shared = sharedLastWinter([zagreb, other] as AirPatterns[]);
    expect(shared?.season).toBe("2023/24");
    expect(sharedLastWinter([zagreb])).toBeNull();
    const leads = storyLeads([zagreb, other], hr);
    expect(leads.winters).toContain(
      "U zadnjoj zimi koja je cijela u oba grada (2023/24), dana iznad 25 µg/m³: Zagreb 30 dana, Slavonski Brod 30 dana.",
    );
    expect(leads.months).toContain("Za usporedbu, najlošiji mjesec: Slavonski Brod siječanj, 26,8 µg/m³.");
    // beside a second city, every finding names its own
    for (const lead of Object.values(leads)) expect(lead).toMatch(/^Zagreb: /);
    expect(storyLeads([zagreb], hr).months).toMatch(/^Najlošiji mjesec/);
  });
});
