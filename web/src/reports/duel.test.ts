import { describe, expect, it } from "vitest";

import type { Periods } from "../data/energy";
import { createI18n } from "../i18n";
import { ENERGY_AREAS, parseState, serializeState, type DuelState, type EnergyArea } from "../state/url";
import {
  duelFigure,
  duelHeadline,
  duelKrsko,
  duelLength,
  duelOf,
  duelSides,
  duelTable,
  resolveDuel,
} from "./duel";

const hr = createI18n("hr");
const en = createI18n("en");
const plain = (text: string | null): string => (text ?? "").replace(/\p{Zs}/gu, " ");

/** Invented MWh. October 2026 is only half reported in Slovenia; Slovenia has no wind at all. */
const months = ["2025-09", "2025-10", "2026-09", "2026-10"];
const block = (periods: string[], generation: Record<string, (number | null)[]>, coverage: number[]) => ({
  periods,
  generation,
  consumption: {},
  load: periods.map(() => null),
  coverage: { generation: coverage, load: coverage },
});
const empty = block([], {}, []);
const periods: Periods = {
  version: 1,
  unit: "MWh",
  countries: {
    HR: {
      months: block(
        months,
        {
          hydro: [400, 500, 600, 700],
          wind: [100, 100, 200, 100],
          gas: [500, 400, 195, 195],
          oil: [0, 0, 3, 3],
          other: [0, 0, 2, 2],
        },
        [1, 1, 1, 1],
      ),
      years: empty,
    },
    SI: {
      months: block(
        months,
        { hydro: [400, 400, 500, 500], nuclear: [1600, 1600, 1500, 1500] },
        [1, 1, 1, 0.5],
      ),
      years: empty,
    },
    ME: { months: block(months, { hydro: [100, 100, 100, 100] }, [0.5, 0.5, 0.5, 0.5]), years: empty },
  },
};
const areas: EnergyArea[] = ENERGY_AREAS.filter((area) => area in periods.countries);
const none: DuelState = { vs: null, period: null, measure: "share" };
const duel = (area: EnergyArea, vs: EnergyArea | "prev") => {
  const found = duelOf(periods, area, vs);
  if (!found) throw new Error("no duel");
  return found;
};

describe("the duel", () => {
  it("offers only the months reported in full on both sides", () => {
    expect(duel("HR", "SI").periods).toEqual(["2025-09", "2025-10", "2026-09"]);
    expect(duel("HR", "prev").periods).toEqual(["2026-09", "2026-10"]);
    expect(duelOf(periods, "HR", "ME")).toBeNull();
  });

  it("keeps the sources and the scale the same in every month, the small ones together", () => {
    const found = duel("HR", "SI");
    const sources = (period: string) => found.at(period)?.rows.map((row) => row.tech);
    expect(sources("2025-09")).toEqual(sources("2026-09"));
    expect(sources("2026-09")?.at(-1)).toBeNull();
    expect(found.max).toEqual({ mwh: 1600, share: 0.8 });
    const nuclear = found.at("2025-09")?.rows.find((row) => row.tech === "nuclear");
    expect(duelLength(found, nuclear?.b ?? null, "share")).toBe(1000);
    expect(duelLength(found, null, "share")).toBe(0);
  });

  it("shows a source an area does not report as a dash, never as zero", () => {
    const wind = duel("HR", "SI")
      .at("2026-09")
      ?.rows.find((row) => row.tech === "wind");
    expect(wind?.b).toBeNull();
    expect(duelFigure(null, "share", hr)).toBe("–");
    expect(plain(duelFigure(wind?.a ?? null, "share", hr))).toBe("20,0 %");
    expect(plain(duelFigure(wind?.a ?? null, "mwh", hr))).toBe("200 MWh");
  });

  it("says both renewable shares, of two areas and of one area and its last year", () => {
    expect(plain(duelHeadline(duel("HR", "SI"), "2026-09", hr))).toBe(
      "Rujan 2026.: Hrvatska 80,0 % obnovljive struje, Slovenija 25,0 %",
    );
    expect(plain(duelHeadline(duel("HR", "prev"), "2026-09", en))).toBe(
      "Croatia, September 2026: 80.0% renewable electricity, 50.0% a year earlier",
    );
    expect(duelSides(duel("HR", "prev"), "2026-09", hr)).toEqual(["Rujan 2026.", "Rujan 2025."]);
  });

  it("keeps a choice the data has, and otherwise takes the latest month and an opponent with one", () => {
    expect(resolveDuel(periods, "HR", areas, none).shown).toEqual({ ...none, vs: "SI", period: "2026-09" });
    expect(resolveDuel(periods, "SI", areas, none).shown.vs).toBe("HR");
    // Montenegro shares no complete month with anyone, itself a year ago included
    expect(resolveDuel(periods, "ME", areas, none)).toEqual({ duel: null, shown: { ...none, vs: "prev" } });
    const kept: DuelState = { vs: "prev", period: "2026-10", measure: "mwh" };
    expect(resolveDuel(periods, "HR", areas, kept).shown).toEqual(kept);
    // an area cannot meet itself, and a month only one side has is not kept
    expect(resolveDuel(periods, "HR", areas, { ...kept, vs: "HR" }).shown).toEqual({
      vs: "SI",
      period: "2026-09",
      measure: "mwh",
    });
  });

  it("says Croatia's half of Krško under Croatia and Slovenia only", () => {
    expect(duelKrsko(periods, duel("HR", "SI"), "2026-09", hr)).toMatch(/^Hrvatskoj pripada i polovica/);
    expect(plain(duelKrsko(periods, duel("HR", "SI"), "2026-09", hr))).toContain("rujan 2026.: 750 MWh");
    expect(plain(duelKrsko(periods, duel("HR", "prev"), "2026-09", hr))).toContain(
      "rujan 2025.: 800 MWh · rujan 2026.",
    );
  });

  it("gives the CSV both sides, with an unreported source left empty", () => {
    const table = duelTable(duel("HR", "SI"), "2026-09", hr);
    expect(table.header).toHaveLength(6);
    expect(table.rows.find((row) => row[1] === "Vjetar")).toEqual([
      "2026-09",
      "Vjetar",
      200,
      null,
      0.2,
      null,
    ]);
    expect(table.rows.at(-2)?.slice(2, 4)).toEqual([1000, 2000]);
  });
});

describe("the duel in the address", () => {
  const duelIn = (search: string): DuelState => parseState(search, "hr").compare.duel;
  it("holds the opponent, the month and amounts, and drops what it does not know", () => {
    expect(duelIn("?p=compare&cd=SI,2026-09,mwh")).toEqual({ vs: "SI", period: "2026-09", measure: "mwh" });
    expect(duelIn("?p=compare&cd=prev,2026-09")).toEqual({ vs: "prev", period: "2026-09", measure: "share" });
    expect(duelIn("?p=compare&cd=FR,2026-13,x")).toEqual(none);
    expect(duelIn("?p=compare&ca=SI&cm=3")).toEqual(none);
  });

  it("comes back the same from the address it writes", () => {
    for (const search of ["cd=SI%2C2026-09%2Cmwh", "cd=prev%2C2026-09"]) {
      const state = parseState(`?p=compare&${search}`, "hr");
      const again = parseState(serializeState(state, "hr"), "hr");
      expect(again.compare).toEqual(state.compare);
      expect(serializeState(state, "hr")).toMatch(/[?&]cd=/);
    }
  });
});
