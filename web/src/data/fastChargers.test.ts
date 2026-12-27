import { describe, expect, it } from "vitest";

import { FastChargersSchema, nearestFast, navigationUrl, type FastChargers } from "./fastChargers";

type Station = FastChargers["stations"][number];

const FIELDS = ["id", "lon", "lat", "name", "operator", "maxKw", "sockets", "access", "country"];
const SPLIT = { lon: 16.44, lat: 43.51 };
/** degrees of latitude to a kilometre */
const KM = 1 / 111.195;

/** a station `km` north of Split */
function station(id: string, km: number, given: Partial<Record<string, unknown>> = {}): Station {
  const all: Record<string, unknown> = {
    id: `osm:node/${id}`,
    lon: SPLIT.lon,
    lat: SPLIT.lat + km * KM,
    name: null,
    operator: null,
    maxKw: 50,
    sockets: "ccs:1",
    access: null,
    country: "HR",
    ...given,
  };
  return FIELDS.map((field) => all[field]) as Station;
}

function file(stations: Station[], unknown: [number, number][] = []): FastChargers {
  return FastChargersSchema.parse({ version: 1, fields: FIELDS, stations, unknown });
}

const at = (km: number): [number, number] => [SPLIT.lon, SPLIT.lat + km * KM];

describe("the nearest fast charging stations", () => {
  it("lists the five nearest, nearest first", () => {
    const data = file([9, 3, 40, 1, 25, 60].map((km) => station(String(km), km, { operator: `Op ${km}` })));
    const { places } = nearestFast(data, SPLIT);
    expect(places.map((p) => p.id)).toEqual(["1", "3", "9", "25", "40"].map((id) => `osm:node/${id}`));
    expect(Math.round(places[0]?.metres ?? 0)).toBe(1000);
  });

  it("says how many of unknown speed are nearer, as in Split", () => {
    const data = file([station("1", 13.1)], [at(0.1), at(4.8), at(13), at(20)]);
    expect(nearestFast(data, SPLIT).unknownNearer).toBe(3);
  });

  it("offers nothing beyond 100 km, as in Tirana, and counts the unknown within them", () => {
    const data = file([station("1", 176, { country: "IT" })], [at(1), at(99), at(101)]);
    expect(nearestFast(data, SPLIT)).toEqual({ places: [], unknownNearer: 2 });
  });

  it("makes one place of an operator's records side by side and opens the strongest", () => {
    const data = file([
      station("1", 0.5, { operator: "ELEN", maxKw: 50, sockets: "type2:1,chademo:1", access: "customers" }),
      station("2", 0.55, { operator: "ELEN", maxKw: 150, sockets: "ccs:2" }),
      station("3", 0.55, { operator: "Petrol" }),
      station("4", 0.9, { operator: "ELEN" }),
    ]);
    const { places } = nearestFast(data, SPLIT);
    expect(places.map((p) => [p.id, p.label, p.stations])).toEqual([
      ["osm:node/2", "ELEN", 2],
      ["osm:node/3", "Petrol", 1],
      ["osm:node/4", "ELEN", 1],
    ]);
    expect(places[0]).toMatchObject({
      maxKw: 150,
      sockets: ["ccs", "chademo", "type2"],
      customersOnly: false,
    });
    expect(Math.round(places[0]?.metres ?? 0)).toBe(500);
  });

  it("keeps an unstated power unstated and falls back to the name", () => {
    const [place] = nearestFast(file([station("1", 1, { name: "Hotel", maxKw: null })]), SPLIT).places;
    expect(place).toMatchObject({ label: "Hotel", maxKw: null });
  });

  it("puts only the destination into the directions link", () => {
    expect(navigationUrl({ lon: 15.85, lat: 45.7 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=45.7%2C15.85",
    );
  });

  it("refuses a file whose columns are in another order", () => {
    const wrong = { version: 1, fields: [...FIELDS].reverse(), stations: [], unknown: [] };
    expect(FastChargersSchema.safeParse(wrong).success).toBe(false);
  });
});
