/** Three motorways in the shape of the real file of 2026-12-28 and one without a stop; for tests. */
import { MotorwayChargersSchema, type MotorwayChargers, type MotorwayStop } from "./motorwayChargers";

const stop = (
  towards: MotorwayStop["towards"],
  km: number,
  name: string | null,
  speed: MotorwayStop["speed"],
  rest: Partial<MotorwayStop> = {},
): MotorwayStop => ({
  towards,
  km,
  name,
  lon: 15.5,
  lat: 45.25,
  speed,
  maxKw: null,
  operators: [],
  stations: [`osm:node/${String(km)}`],
  ...rest,
});

export const MOTORWAYS_DOCUMENT = {
  version: 1,
  readAt: "2026-12-27T21:21:36+00:00",
  motorways: [
    {
      ref: "A1",
      start: "Zagreb",
      end: "Ploče",
      km: 484,
      stops: [
        stop("end", 57, "Odmorište Vukova Gorica", "fast", { maxKw: 175, operators: ["ELEN"] }),
        stop("end", 162, "Odmorište Janjče", "fast", { maxKw: 250, operators: ["ELEN", "Tesla <b>"] }),
        stop("end", 308, "Odmorište Prokljan jug", "fast", { maxKw: 50 }),
        stop("end", 404, "Odmorište Mosor jug", "unknown", { stations: ["ev:mosor-jug"] }),
        stop("end", 442, "Odmorište Rašćane Gornje", "fast", { maxKw: 50 }),
        stop("start", 57, "Odmorište Vukova Gorica", "fast", { maxKw: 175, operators: ["ELEN"] }),
        stop("start", 121, "Odmorište Sokolac - istok", "slower", { maxKw: 22 }),
        stop("start", 442, null, "unknown"),
      ],
      longest: {
        end: { km: 146, after: 1, before: 2, unknown: [] },
        start: { km: 140, after: null, before: 5, unknown: [7] },
      },
    },
    {
      ref: "A2",
      start: "Macelj",
      end: "Zagreb",
      km: 61,
      stops: [stop("start", 4, "Odmorište Lepa Bukva", "fast")],
      longest: {
        end: { km: 61, after: null, before: null, unknown: [] },
        start: { km: 56, after: null, before: 0, unknown: [] },
      },
    },
    {
      ref: "A3",
      start: "Bregana",
      end: "Lipovac",
      km: 305,
      stops: [
        stop("end", 4, "Odmorište Gradna - jug", "fast"),
        stop("end", 77, "Odmorište Novoselec - jug", "unknown"),
        stop("end", 158, "Odmorište Dragalić - jug", "fast"),
        stop("start", 4, "Odmorište Gradna - sjever", "fast"),
        stop("start", 77, "Odmorište Novoselec - sjever", "unknown"),
        stop("start", 158, "Odmorište Dragalić - sjever", "fast"),
      ],
      longest: {
        end: { km: 154, after: 0, before: 2, unknown: [1] },
        start: { km: 154, after: 5, before: 3, unknown: [4] },
      },
    },
    {
      ref: "A5",
      start: "Beli Manastir",
      end: "Svilaj",
      km: 89,
      stops: [],
      longest: {
        end: { km: 89, after: null, before: null, unknown: [] },
        start: { km: 89, after: null, before: null, unknown: [] },
      },
    },
  ],
};

export const MOTORWAYS: MotorwayChargers = MotorwayChargersSchema.parse(MOTORWAYS_DOCUMENT);
