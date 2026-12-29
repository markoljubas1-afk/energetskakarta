/**
 * The saved picture of the map is drawn on our own background (the countries' outlines), never on MapTiler's:
 * its cloud terms (6.2, 7.2) do not let map content be exported or passed on as an image. So a second map, out
 * of sight, draws the same view with the same data layers, and is thrown away once it has been copied.
 */
import type { Feature, Point } from "geojson";
import {
  Map as MapLibreMap,
  type LayerSpecification,
  type LngLatBoundsLike,
  type StyleSpecification,
} from "maplibre-gl";

import type { CountryCode } from "../domain";
import { fallbackStyle, type Basemap } from "./basemap";
import { COUNTRY_NAME_AT } from "./introStyle";
import { LAYER_PREFIX } from "./sources";
import type { Palette } from "./palette";
import { provideImages } from "./plantIcons";

/** A phone on a slow line loads the tiles from its cache; past this the reader is told that it failed. */
export const PICTURE_TIMEOUT_MS = 30_000;
const NAMES_SOURCE = "energymap-picture-names";

/**
 * Our background for a picture. The style names no glyph server, so MapLibre draws the letters itself, in the
 * font of the page: the plants keep their names and the lines their voltages.
 */
export const pictureBasemap = (palette: Palette): Basemap => ({
  style: fallbackStyle(palette),
  kind: "fallback",
  fonts: ["IBM Plex Sans", "sans-serif"],
});

/** The composed style with the countries' names under our own labels, and nothing fading in. */
export function pictureStyle(
  style: StyleSpecification,
  names: Record<CountryCode, string>,
  palette: Palette,
  fonts: string[],
): StyleSpecification {
  const features = (Object.keys(COUNTRY_NAME_AT) as CountryCode[]).map((code): Feature<Point> => ({
    type: "Feature",
    properties: { name: names[code] },
    geometry: { type: "Point", coordinates: COUNTRY_NAME_AT[code] },
  }));
  const layer: LayerSpecification = {
    id: `${LAYER_PREFIX}picture-names`,
    type: "symbol",
    source: NAMES_SOURCE,
    layout: {
      "text-field": ["get", "name"],
      "text-font": fonts,
      "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11, 8, 17],
      "text-letter-spacing": 0.04,
    },
    paint: {
      "text-color": palette.labelText,
      "text-halo-color": palette.labelHalo,
      "text-halo-width": 1.4,
      "text-opacity": 0.75,
    },
  };
  // a layer listed later is placed first: before our labels, the names give way to them
  const firstLabel = style.layers.findIndex((each) => each.type === "symbol");
  const at = firstLabel < 0 ? style.layers.length : firstLabel;
  return {
    ...style,
    sources: {
      ...style.sources,
      [NAMES_SOURCE]: { type: "geojson", data: { type: "FeatureCollection", features } },
    },
    layers: [...style.layers.slice(0, at), layer, ...style.layers.slice(at)],
    transition: { duration: 0, delay: 0 },
  };
}

/** What the picture takes over from the map on the screen. */
export interface PictureView {
  container: HTMLElement;
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
  pixelRatio: number;
  minZoom: number;
  maxBounds: LngLatBoundsLike | null;
}

/** The next time the map has drawn everything it has, or a failure once `signal` runs out of time. */
function settled(map: MapLibreMap, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const late = (): void => {
      reject(new Error("the picture of the map was not ready in time"));
    };
    if (signal.aborted) {
      late();
      return;
    }
    signal.addEventListener("abort", late, { once: true });
    map.once("idle", () => {
      signal.removeEventListener("abort", late);
      resolve();
    });
    // a change that draws nothing new may not repaint by itself, and "idle" would never come
    map.triggerRepaint();
  });
}

/** The drawing buffer is only readable while MapLibre paints: the copy is taken in a repaint asked for. */
function copyCanvas(map: MapLibreMap): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    map.once("render", () => {
      const source = map.getCanvas();
      const copy = document.createElement("canvas");
      copy.width = source.width;
      copy.height = source.height;
      const context = copy.getContext("2d");
      if (!context) {
        reject(new Error("2D canvas is not available"));
        return;
      }
      context.drawImage(source, 0, 0);
      resolve(copy);
    });
    map.triggerRepaint();
  });
}

/**
 * Draw `style` at `view` out of sight and copy it. `finish` sets what the map on the screen has outside its
 * style (the gas arrows, whose size follows the zoom). The second map goes whatever happens: browsers allow
 * only a few drawing contexts at a time.
 */
export async function drawPicture(
  style: StyleSpecification,
  view: PictureView,
  finish: (map: MapLibreMap) => void,
): Promise<HTMLCanvasElement> {
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  Object.assign(box.style, {
    position: "fixed",
    top: "0",
    left: "-20000px",
    width: `${view.container.clientWidth}px`,
    height: `${view.container.clientHeight}px`,
    pointerEvents: "none",
  });
  document.body.append(box);
  let map: MapLibreMap | null = null;
  let stopImages = (): void => undefined;
  const time = new AbortController();
  const timer = window.setTimeout(() => {
    time.abort();
  }, PICTURE_TIMEOUT_MS);
  try {
    map = new MapLibreMap({
      container: box,
      style: { version: 8, sources: {}, layers: [] },
      center: view.center,
      zoom: view.zoom,
      bearing: view.bearing,
      pitch: view.pitch,
      minZoom: view.minZoom,
      pixelRatio: view.pixelRatio,
      ...(view.maxBounds ? { maxBounds: view.maxBounds } : {}),
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      trackResize: false,
    });
    map.on("error", (event) => {
      console.error("[picture]", event.error);
    });
    // before the style: the first tiles already ask for the plants' signs
    stopImages = provideImages(map);
    map.setStyle(style, { diff: false });
    await settled(map, time.signal);
    finish(map);
    await settled(map, time.signal);
    return await copyCanvas(map);
  } finally {
    window.clearTimeout(timer);
    stopImages();
    map?.remove();
    box.remove();
  }
}
