import { describe, expect, it } from "vitest";

import { SAMPLE_LNG } from "./lngTerminals.fixture";
import {
  latestTerminal,
  lngCountries,
  lngMonths,
  lngOverlay,
  lngTotal,
  monthBefore,
  lngReadings,
  parseLng,
  PLACES,
  shortName,
  yearBefore,
} from "./lngTerminals";

const terminal = (id: string) => {
  const found = SAMPLE_LNG.terminals.find((each) => each.id === id);
  if (!found) throw new Error(id);
  return found;
};
const KRK = "31W-0000-G-000-Z";
const PANIGAGLIA = "59W0000000000011";
const RAVENNA = "59WBWSINGAPORERX";

describe("the LNG document", () => {
  it("parses the document the pipeline published", () => {
    const parsed = parseLng(JSON.parse(JSON.stringify(SAMPLE_LNG)));
    expect(parsed.terminals.map((each) => each.id)).toEqual([KRK, PANIGAGLIA, RAVENNA]);
    expect(parsed.units.sendOutGwh).toBe("GWh/d");
  });

  it("refuses a series that does not match the days", () => {
    const broken = structuredClone(SAMPLE_LNG);
    broken.terminals[0]?.sendOutGwh.pop();
    expect(() => parseLng(broken)).toThrow(/one value per day/);
  });
});

describe("a terminal's reading", () => {
  it("measures the last day against the declared capacities and the same day a year earlier", () => {
    const reading = latestTerminal(SAMPLE_LNG, terminal(KRK));
    expect(reading).not.toBeNull();
    if (!reading) return;
    expect(reading.day).toBe("2026-12-02");
    expect(reading.sendOut).toBe(94.5);
    expect(reading.utilization).toBeCloseTo((94.5 / 102.4) * 100, 6);
    expect(reading.fill).toBeCloseTo((126.6 / 140) * 100, 6);
    // 815.3 GWh in the tanks at 94.5 GWh a day, without a new cargo
    expect(reading.daysToEmpty).toBeCloseTo(815.3 / 94.5, 6);
    expect(reading.yearAgo?.day).toBe("2025-12-02");
    expect(reading.yearAgo?.sendOut).toBe(102.4);
    expect(reading.history).toHaveLength(365);
    expect(reading.history.at(-1)).toEqual({ day: "2026-12-02", sendOut: 94.5 });
  });

  it("gives no days to empty when nothing is sent out", () => {
    const reading = latestTerminal(SAMPLE_LNG, terminal(RAVENNA));
    expect(reading?.sendOut).toBe(0);
    expect(reading?.utilization).toBe(0);
    expect(reading?.daysToEmpty).toBeNull();
  });

  it("takes each terminal's own last day and leaves out a utilization without a declared capacity", () => {
    const lng = structuredClone(SAMPLE_LNG);
    const krk = lng.terminals[0];
    if (!krk) throw new Error("no Krk");
    krk.sendOutGwh[krk.sendOutGwh.length - 1] = null;
    krk.dtrsGwh[krk.dtrsGwh.length - 2] = 0;
    const reading = latestTerminal(lng, krk);
    expect(reading?.day).toBe("2026-12-01");
    expect(reading?.utilization).toBeNull();
  });

  it("puts the home country first", () => {
    expect(lngReadings(SAMPLE_LNG, "HR").map((reading) => shortName(reading.terminal))).toEqual([
      "LNG Krk",
      "Panigaglia",
      "Ravenna",
    ]);
  });
});

describe("dates and names", () => {
  it("finds the same day a year earlier, and none for 29 February", () => {
    expect(yearBefore("2026-12-02")).toBe("2025-12-02");
    expect(yearBefore("2028-02-29")).toBeNull();
  });

  it("shortens a name the map does not know", () => {
    expect(shortName({ id: "x", name: "Esempio LNG Terminal (FSRU Esempio)" })).toBe("Esempio");
  });
});

describe("the map's points", () => {
  it("places Krk and Panigaglia from OpenStreetMap and labels each with its utilization", () => {
    const features = lngOverlay(SAMPLE_LNG).features;
    expect(features.map((feature) => feature.properties.id)).toEqual([KRK, PANIGAGLIA, RAVENNA]);
    expect(features[0]?.geometry.coordinates).toEqual([PLACES[KRK]?.lon, PLACES[KRK]?.lat]);
    expect(features[1]?.geometry.coordinates).toEqual([PLACES[PANIGAGLIA]?.lon, PLACES[PANIGAGLIA]?.lat]);
    // Ravenna keeps ALSI's own point
    expect(features[2]?.geometry.coordinates).toEqual([12.3034, 44.4764]);
    expect(features[0]?.properties.text).toBe("LNG Krk\n92 %");
    expect(features[2]?.properties.text).toBe("Ravenna\n0 %");
  });

  it("leaves out a terminal with no point at all", () => {
    const lng = structuredClone(SAMPLE_LNG);
    const ravenna = lng.terminals[2];
    if (!ravenna) throw new Error("no Ravenna");
    ravenna.lon = null;
    expect(lngOverlay(lng).features).toHaveLength(2);
  });

  it("names its source for every hand-placed point", () => {
    for (const place of Object.values(PLACES)) {
      expect(place).toMatchObject({ source: "OpenStreetMap", license: "ODbL" });
      expect(place.sourceId).toMatch(/^way\/\d+$/);
      expect(place.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("months and totals", () => {
  it("adds a terminal's days up by month and marks a month that is not whole", () => {
    const months = lngMonths(SAMPLE_LNG, terminal(KRK));
    // the sample starts on 25 November 2025 and ends on 2 December 2026
    expect(months[0]).toMatchObject({ month: "2025-11", days: 6, complete: false });
    expect(months.at(-1)).toMatchObject({ month: "2026-12", days: 2, complete: false });
    const november = months.find((each) => each.month === "2026-11");
    expect(november?.complete).toBe(true);
    expect(november?.days).toBe(30);
    const krk = terminal(KRK);
    const at = SAMPLE_LNG.days.flatMap((day, index) => (day.startsWith("2026-11") ? [index] : []));
    const sent = at.reduce((sum, index) => sum + (krk.sendOutGwh[index] ?? 0), 0);
    const declared = at.reduce((sum, index) => sum + (krk.dtrsGwh[index] ?? 0), 0);
    expect(november?.sendOutGwh).toBeCloseTo(sent, 6);
    expect(november?.utilization).toBeCloseTo((sent / declared) * 100, 6);
    expect(monthBefore("2026-01")).toBe("2025-01");
  });

  it("adds a country's terminals up on the last day every one of them reported", () => {
    const italy = lngTotal(SAMPLE_LNG, "IT");
    expect(italy?.terminals.map((each) => each.id)).toEqual([PANIGAGLIA, RAVENNA]);
    expect(italy?.day).toBe("2026-12-02");
    const at = SAMPLE_LNG.days.length - 1;
    const sum = (id: string) => terminal(id).sendOutGwh[at] ?? 0;
    expect(italy?.sendOut).toBeCloseTo(sum(PANIGAGLIA) + sum(RAVENNA), 6);
    // one terminal silent on the last day: the total is of the day before, not a mix of two days
    const lng = structuredClone(SAMPLE_LNG);
    const ravenna = lng.terminals[2];
    if (!ravenna) throw new Error("no Ravenna");
    ravenna.sendOutGwh[at] = null;
    expect(lngTotal(lng, "IT")?.day).toBe("2026-12-01");
    expect(lngTotal(lng, "HR")?.yearAgo).toEqual({ day: "2025-12-02", sendOut: 102.4 });
    expect(lngCountries(SAMPLE_LNG, ["HR", "SI", "IT"])).toEqual(["HR", "IT"]);
    expect(lngTotal(SAMPLE_LNG, "SI")).toBeNull();
  });
});
