/** The Union list of PCIs and PMIs (Faza U, U-2), against the real list the build publishes. */
import { describe, expect, it } from "vitest";

import { SAMPLE_UNION } from "./unionProjects.fixture";
import { unionCounts, unionFeatures, UnionProjectsSchema } from "./unionProjects";

const doc = UnionProjectsSchema.parse(SAMPLE_UNION);

describe("Union list projects", () => {
  it("parses the published list, and refuses an act address that is not https", () => {
    expect(doc.projects).toHaveLength(30);
    expect(() => UnionProjectsSchema.parse({ ...doc, actUrl: "javascript:alert(1)" })).toThrow();
    expect(() => UnionProjectsSchema.parse({ ...doc, actUrl: "http://example.org/act" })).toThrow();
  });

  it("draws only the projects with a geometry, lines and storage sites as the list places them", () => {
    const features = unionFeatures(doc).features;
    expect(features).toHaveLength(19);
    expect(unionCounts(doc)).toEqual({ drawn: 19, total: 30 });
    // a smart grid has no single place: it stays in the document, off the map
    expect(features.find((each) => each.id === "eu:12.5")).toBeUndefined();

    const corridor = features.find((each) => each.id === "eu:2.12");
    expect(corridor?.geometry).toEqual({
      type: "LineString",
      coordinates: [
        [19.714647, 46.039305],
        [20.128397, 46.305868],
      ],
    });
    expect(corridor?.properties).toEqual({
      union: true,
      code: "2.12",
      list: "PMI",
      name: "Interconnector between Subotica (RS) and Sándorfalva (HU)",
      nameHr: "Interkonekcijski vod između Subotice (RS) i Sándorfalve (HU)",
      knownAs: "Pannonian Corridor",
      knownAsHr: "Panonski koridor",
      kind: "interconnector",
      countries: "RS, HU",
    });
    // no name it is known by: none is made up
    const kozjak = features.find((each) => each.id === "eu:2.22");
    expect(kozjak?.geometry.type).toBe("Point");
    expect(kozjak?.properties).not.toHaveProperty("knownAs");
  });
});
