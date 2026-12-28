/**
 * Where electric cars can charge along Croatia's motorways, by direction (pipeline motorways.py). A stop is a
 * rest area with a station, seen from one direction: one that both directions can use is in the file twice.
 */
import { z } from "zod";

const Direction = z.enum(["end", "start"]);

const StopSchema = z.object({
  /** the end of the motorway this side of the road leads to */
  towards: Direction,
  /** from the motorway's start, in both directions */
  km: z.number().min(0),
  name: z.string().min(1).nullable(),
  lon: z.number(),
  lat: z.number(),
  /** "unknown": neither the power nor a plug is recorded */
  speed: z.enum(["fast", "slower", "unknown"]),
  maxKw: z.number().positive().nullable(),
  operators: z.array(z.string()),
  stations: z.array(z.string()).min(1),
});

/** `after` and `before` are stops in the order they are driven past; null is an end of the motorway. */
const StretchSchema = z.object({
  km: z.number().min(0),
  after: z.number().int().min(0).nullable(),
  before: z.number().int().min(0).nullable(),
  unknown: z.array(z.number().int().min(0)),
});

const MotorwaySchema = z
  .object({
    ref: z.string().min(1),
    start: z.string().min(1),
    end: z.string().min(1),
    km: z.number().positive(),
    /** each direction's stops by kilometre, those towards the end first */
    stops: z.array(StopSchema),
    /** the longest stretch without a station known to be fast, for each direction */
    longest: z.object({ end: StretchSchema, start: StretchSchema }),
  })
  // a stretch that names a stop of the other direction would send a driver to the wrong side of the road
  .superRefine((motorway, context) => {
    for (const towards of Direction.options) {
      const { after, before, unknown } = motorway.longest[towards];
      for (const index of [after, before, ...unknown])
        if (index !== null && motorway.stops[index]?.towards !== towards)
          context.addIssue({
            code: "custom",
            message: `${motorway.ref}: stop ${String(index)} is not on the way towards the ${towards}`,
          });
    }
  });

export const MotorwayChargersSchema = z.object({
  version: z.literal(1),
  /** when OpenStreetMap was read */
  readAt: z.string().nullable(),
  /** only the motorways that could be measured */
  motorways: z.array(MotorwaySchema).min(1),
});

export type MotorwayChargers = z.infer<typeof MotorwayChargersSchema>;
export type Motorway = MotorwayChargers["motorways"][number];
export type MotorwayStop = Motorway["stops"][number];
export type Towards = MotorwayStop["towards"];

/** The stops of one direction in the order they are driven past. */
export function driven(motorway: Motorway, towards: Towards): MotorwayStop[] {
  const stops = motorway.stops.filter((stop) => stop.towards === towards);
  return stops.sort((a, b) => (towards === "end" ? a.km - b.km : b.km - a.km));
}
