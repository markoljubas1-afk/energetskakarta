import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import type { StyleSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";

import { SCOPE_COUNTRIES, type CountryCode } from "../domain";
import { createI18n } from "../i18n";
import { composeStyle } from "./basemap";
import { PALETTES } from "./palette";
import { pictureBasemap, pictureStyle } from "./pictureMap";
import { BOUNDARY_SOURCE } from "./sources";

const names = Object.fromEntries(
  SCOPE_COUNTRIES.map((code) => [code, createI18n("hr").country(code)]),
) as Record<CountryCode, string>;

const label = {
  id: "energymap-plant-names",
  type: "symbol",
  source: "plants",
  layout: { "text-field": ["get", "name"], "text-font": ["IBM Plex Sans"] },
} as const;

const drawn = (theme: "light" | "dark"): StyleSpecification => {
  const palette = PALETTES[theme];
  const own = pictureBasemap(palette);
  const composed = composeStyle(
    own.style,
    {
      [BOUNDARY_SOURCE]: { type: "vector", url: "pmtiles://https://data.example/boundaries.pmtiles" },
      plants: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    },
    [label as unknown as StyleSpecification["layers"][number]],
  );
  return pictureStyle(composed, names, palette, own.fonts ?? []);
};

describe("the style of a saved picture", () => {
  it.each(["light", "dark"] as const)("is valid and asks MapTiler for nothing (%s)", (theme) => {
    const style = drawn(theme);
    expect(validateStyleMin(style)).toEqual([]);
    expect(JSON.stringify(style)).not.toMatch(/maptiler/i);
    // no glyph server and no icon sheet: the letters are drawn in the page's own font
    expect(style.glyphs).toBeUndefined();
    expect(style.sprite).toBeUndefined();
  });

  it("names every country under our own labels, which keep their place", () => {
    const style = drawn("light");
    const ids = style.layers.map((layer) => layer.id);
    expect(ids.indexOf("energymap-picture-names")).toBeGreaterThan(ids.indexOf("energymap-fallback-borders"));
    expect(ids.indexOf("energymap-picture-names")).toBeLessThan(ids.indexOf(label.id));
    const source = style.sources["energymap-picture-names"];
    const text = JSON.stringify(source);
    for (const code of SCOPE_COUNTRIES) expect(text).toContain(names[code]);
  });

  it("does not fade in: the picture is taken at once", () => {
    expect(drawn("light").transition).toEqual({ duration: 0, delay: 0 });
  });
});
