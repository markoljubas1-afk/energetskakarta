import { describe, expect, it } from "vitest";

import { AIR_PATTERNS_RAW } from "./airPatterns.fixture";
import { parsePatterns } from "./airPatterns";
import { airCityName, localAirPatterns } from "./airCityNames";

describe("air city names", () => {
  it("puts a city in the reader's language where it has a name of its own there", () => {
    const wien = { id: "wien", name: "Wien" };
    expect(airCityName("hr", wien)).toBe("Beč");
    expect(airCityName("en", wien)).toBe("Vienna");
    expect(airCityName("hr", { id: "trieste", name: "Trieste" })).toBe("Trst");
    expect(airCityName("en", { id: "trieste", name: "Trieste" })).toBe("Trieste");
    expect(airCityName("hr", { id: "budapest", name: "Budapest" })).toBe("Budimpešta");
  });

  it("names the western Balkan cities as each language does (Z4b)", () => {
    expect(airCityName("en", { id: "beograd", name: "Beograd" })).toBe("Belgrade");
    expect(airCityName("hr", { id: "beograd", name: "Beograd" })).toBe("Beograd");
    expect(airCityName("hr", { id: "pristina", name: "Pristina" })).toBe("Priština");
    expect(airCityName("en", { id: "pristina", name: "Pristina" })).toBe("Pristina");
    expect(airCityName("hr", { id: "korce", name: "Korçë" })).toBe("Korča");
    expect(airCityName("en", { id: "korce", name: "Korçë" })).toBe("Korçë");
  });

  it("keeps the file's name for every other city", () => {
    expect(airCityName("en", { id: "slavonski-brod", name: "Slavonski Brod" })).toBe("Slavonski Brod");
    expect(airCityName("hr", { id: "graz", name: "Graz" })).toBe("Graz");
  });

  it("renames a city's patterns and nothing else", () => {
    const patterns = parsePatterns(AIR_PATTERNS_RAW, "zagreb");
    const wien = { ...patterns, city: { ...patterns.city, id: "wien", name: "Wien" } };
    const local = localAirPatterns({ kind: "ready", patterns: wien }, "hr");
    expect(local.kind === "ready" && local.patterns.city).toEqual({ ...wien.city, name: "Beč" });
    expect(local.kind === "ready" && local.patterns.winters).toBe(wien.winters);
    expect(localAirPatterns({ kind: "none" }, "hr")).toEqual({ kind: "none" });
  });
});
