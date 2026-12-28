/**
 * The marks of oil terminals and refineries: a round tank under its lid and a plant with a chimney, so the two are
 * told apart by shape and not by colour alone. A site that does not operate has the same outline, empty.
 * Drawn as the plants' signs are (plantIcons.ts), on the same 24 × 24 grid; the legend uses the same paths.
 */
import type { ExpressionSpecification } from "maplibre-gl";

import { OIL_KINDS, type OilKind } from "../data/oilSites";
import type { SignPart } from "./plantIcons";

export const OIL_OUTLINES: Record<OilKind, string> = {
  terminal:
    "M3 6 C3 0.8 21 0.8 21 6 C21 9.6 3 9.6 3 6 Z M3 10.4 C6 13 18 13 21 10.4 V18.5 C21 23 3 23 3 18.5 Z",
  refinery: "M3 21 V11.5 L8.5 7.5 V11.5 L14 7.5 V11.5 H15.5 L16.5 2.5 H20 L21 21 Z",
};
/** width of an empty mark's outline, in grid units */
export const OIL_STROKE = 2.4;

export const OIL_MARK_PREFIX = "oil-mark-";
export const oilMarkId = (kind: OilKind, operating: boolean): string =>
  `${OIL_MARK_PREFIX}${kind}${operating ? "" : "-empty"}`;

/** The style's expression for a site's mark. */
export const oilMarkImage: ExpressionSpecification = [
  "concat",
  OIL_MARK_PREFIX,
  ["get", "kind"],
  ["case", ["==", ["get", "operating"], true], "", "-empty"],
];

/** Every mark's image by its name in the style. */
export const OIL_MARKS: ReadonlyMap<string, readonly SignPart[]> = new Map(
  OIL_KINDS.flatMap((kind): [string, readonly SignPart[]][] => [
    [oilMarkId(kind, true), [{ fill: OIL_OUTLINES[kind] }]],
    [oilMarkId(kind, false), [{ stroke: OIL_OUTLINES[kind], width: OIL_STROKE }]],
  ]),
);
