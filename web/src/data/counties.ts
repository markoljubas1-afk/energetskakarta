/**
 * What stands in each Croatian county (pipeline counties.py): its plants, the high-voltage substations and the
 * charging stations. The county is found in the pipeline, from the borders of OpenStreetMap; here the rows
 * become records and nothing is worked out again.
 */
import { z } from "zod";

import { PLANNED_PHASES, STATUSES, TECHNOLOGIES } from "../domain";

const Count = z.number().int().min(0);

/** The columns of a plant's row, in the order the file names them (`plantFields`). */
const PLANT_FIELDS = [
  z.literal("id"),
  z.literal("name"),
  z.literal("nameHr"),
  z.literal("technology"),
  z.literal("capacityMw"),
  z.literal("status"),
  z.literal("plannedPhase"),
  z.literal("year"),
  z.literal("approximate"),
] as const;

const PlantRow = z
  .tuple([
    z.string().min(1),
    z.string().nullable(),
    z.string().nullable(),
    z.enum(TECHNOLOGIES),
    z.number().min(0).nullable(),
    z.enum(STATUSES),
    z.enum(PLANNED_PHASES).nullable(),
    z.number().int().nullable(),
    z.boolean(),
  ])
  .transform(([id, name, nameHr, technology, capacityMw, status, plannedPhase, year, approximate]) => ({
    id,
    name,
    nameHr,
    technology,
    capacityMw,
    status,
    plannedPhase,
    /** the year it started; of one that does not run yet, the year the source expects it in */
    year,
    /** the source knows only the area: it may stand in the neighbouring county */
    approximate,
  }));

export const CountiesSchema = z.object({
  version: z.literal(1),
  license: z.string(),
  bordersRetrievedAt: z.string(),
  plantFields: z.tuple([...PLANT_FIELDS]),
  counties: z.array(
    z.object({
      code: z.string().regex(/^HR-(0[1-9]|1\d|2[01])$/),
      /** "Splitsko-dalmatinska županija", "Grad Zagreb" */
      name: z.string().min(1),
      plants: z.array(PlantRow),
      /** in operation, by their highest voltage */
      substations: z.object({ "400": Count, "220": Count, "110": Count }),
      chargers: z.object({ fast: Count, slow: Count, unknown: Count }),
    }),
  ),
  /** records the map counts as Croatian that stand just across the border */
  outside: z.array(z.string()),
});

export type Counties = z.infer<typeof CountiesSchema>;
export type CountyData = Counties["counties"][number];
export type CountyPlant = CountyData["plants"][number];
