/**
 * The nearest fast charging stations, worked out in the browser from one small file (pipeline
 * fast_chargers.py): the reader's place is never sent anywhere. Distances are straight lines.
 */
import { z } from "zod";

import { SOCKET_KINDS, type SocketKind } from "../domain";
import { sockets } from "../map/selection";
import { DataError } from "./current";
import { distanceM } from "./geo";

const Row = z.tuple([
  z.string(),
  z.number(),
  z.number(),
  z.string().nullable(),
  z.string().nullable(),
  z.number().positive().nullable(),
  z.string().nullable(),
  z.enum(["customers"]).nullable(),
  z.string(),
]);

export const FastChargersSchema = z.object({
  version: z.literal(1),
  /** when OpenStreetMap was read; null for a file without stations */
  retrievedAt: z.string().nullish(),
  fields: z.tuple([
    z.literal("id"),
    z.literal("lon"),
    z.literal("lat"),
    z.literal("name"),
    z.literal("operator"),
    z.literal("maxKw"),
    z.literal("sockets"),
    z.literal("access"),
    z.literal("country"),
  ]),
  stations: z.array(Row),
  /** places of the stations whose power and plugs nobody wrote down, to about 100 m */
  unknown: z.array(z.tuple([z.number(), z.number()])),
});
export type FastChargers = z.infer<typeof FastChargersSchema>;

/** Farther than this is no answer: from Tirana the nearest is 176 km away, across the sea in Italy. */
export const NEAREST_WITHIN_KM = 100;
export const NEAREST_COUNT = 5;
/** records of one operator this close to each other are one place: 417 of the 2,804 have such a neighbour */
const ONE_PLACE_M = 100;

export interface ChargingPlace {
  /** the strongest station there, which the map then opens */
  id: string;
  lon: number;
  lat: number;
  /** operator, else the name; null when OpenStreetMap has neither */
  label: string | null;
  maxKw: number | null;
  sockets: SocketKind[];
  /** every station there is for customers only */
  customersOnly: boolean;
  country: string;
  stations: number;
  metres: number;
}

export interface Nearest {
  places: ChargingPlace[];
  /** stations of unknown speed nearer than the first place, or, without any, within the whole reach */
  unknownNearer: number;
}

export async function loadFastChargers(url: string, signal: AbortSignal): Promise<FastChargers> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new DataError(`fast charging stations returned HTTP ${response.status}`);
  return FastChargersSchema.parse(await response.json());
}

export function nearestFast(data: FastChargers, from: { lon: number; lat: number }): Nearest {
  const reach = NEAREST_WITHIN_KM * 1000;
  const within = data.stations
    .map(([id, lon, lat, name, operator, maxKw, plugs, access, country]) => ({
      id,
      lon,
      lat,
      label: operator ?? name,
      maxKw,
      sockets: sockets(plugs).map(({ kind }) => kind),
      customersOnly: access === "customers",
      country,
      stations: 1,
      metres: distanceM(from.lat, from.lon, lat, lon),
    }))
    .filter(({ metres }) => metres <= reach)
    .sort((a, b) => a.metres - b.metres);

  const places: ChargingPlace[] = [];
  for (const station of within) {
    const index = places.findIndex(
      (p) => p.label === station.label && distanceM(p.lat, p.lon, station.lat, station.lon) <= ONE_PLACE_M,
    );
    const place = places[index];
    if (!place) {
      places.push(station);
      continue;
    }
    const stronger = (station.maxKw ?? 0) > (place.maxKw ?? 0) ? station : place;
    places[index] = {
      ...stronger,
      sockets: SOCKET_KINDS.filter((kind) => place.sockets.includes(kind) || station.sockets.includes(kind)),
      customersOnly: place.customersOnly && station.customersOnly,
      stations: place.stations + 1,
      metres: place.metres,
    };
  }

  const limit = places[0]?.metres ?? reach;
  return {
    places: places.slice(0, NEAREST_COUNT),
    unknownNearer: data.unknown.filter(([lon, lat]) => distanceM(from.lat, from.lon, lat, lon) < limit)
      .length,
  };
}

/** Directions to a station; the reader's own place is not in the link. */
export function navigationUrl(place: { lon: number; lat: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat}%2C${place.lon}`;
}
