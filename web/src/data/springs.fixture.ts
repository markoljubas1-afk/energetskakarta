/**
 * Thermal springs for tests: real OpenStreetMap springs of 2026-12-08 (© OpenStreetMap contributors, ODbL),
 * a few per country, in the shape the pipeline publishes (springs.py), ordered by id as it orders them.
 */
import type { Springs } from "./springs";

export const SAMPLE_SPRINGS: Springs = {
  version: 1,
  source: "OpenStreetMap",
  license: "ODbL-1.0",
  retrievedAt: "2026-12-08T06:00:00+00:00",
  fields: ["lon", "lat", "country", "name", "temperatureC", "id"],
  springs: [
    [11.795064, 45.325612, "IT", null, 80, "osm:node/13650052919"],
    [15.23313, 45.906351, "SI", "Izvir Klevevške toplice", null, "osm:node/367046092"],
    [16.281652, 45.937208, "HR", "Jokobanja", 52, "osm:node/4398544992"],
    [11.512694, 42.648071, "IT", null, 37, "osm:node/456875079"],
    [15.909469, 46.873067, "AT", "Max-Quelle", 40, "osm:node/2512070427"],
    [16.069272, 43.803097, "HR", "Hot spring", null, "osm:node/6832277559"],
    [20.223895, 40.92613, "AL", "Holta Springs", null, "osm:node/9201246515"],
    [20.085807, 41.021504, "AL", "Hydrat Springs", null, "osm:node/9201262589"],
    [8.539841, 46.197973, "IT", "Bagni di Craveggia", null, "osm:way/1554524658"],
  ],
};
