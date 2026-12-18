import { describe, expect, it } from "vitest";

import { featureDefines, FeaturesError, parseFeatures } from "./features";

describe("features still being built", () => {
  it("are all off without the variable", () => {
    expect(parseFeatures(undefined).size).toBe(0);
    expect(parseFeatures("").size).toBe(0);
    expect(parseFeatures(" , ").size).toBe(0);
    expect(featureDefines(parseFeatures(undefined))).toEqual({ __FEATURE_AIR__: "false" });
  });

  it("are switched on by name, with spaces and capitals forgiven", () => {
    expect([...parseFeatures("air")]).toEqual(["air"]);
    expect([...parseFeatures(" Air ,")]).toEqual(["air"]);
    expect(featureDefines(parseFeatures("air"))).toEqual({ __FEATURE_AIR__: "true" });
  });

  it("stop the build on a word they do not know", () => {
    expect(() => parseFeatures("air,zrak")).toThrow(FeaturesError);
    expect(() => parseFeatures("aire")).toThrow("unknown features: aire (known: air)");
  });
});
