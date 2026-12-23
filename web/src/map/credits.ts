/**
 * The credits line in the map's corner (Faza 56, 4.2). It names the sources of what is shown, so it changes
 * when a layer with its own source comes on (gas: ENTSOG, GIE) and when the language changes. MapLibre has
 * no public way to change the text of its AttributionControl, so the control is replaced.
 *
 * While the credits are folded behind their (i), a short line beside it still names every source: the
 * attribution is always visible (CLAUDE.md). MapView.module.css hides the line while the credits are open.
 */
import { AttributionControl, ScaleControl, type IControl, type Map as MapLibreMap } from "maplibre-gl";

/** Below this width the credits start folded behind the (i) button, as phone users expect. */
export const COMPACT_CREDITS_MAX_WIDTH = 640;

type CreditsMap = Pick<MapLibreMap, "addControl" | "removeControl" | "hasControl" | "getContainer">;

/** What the stylesheet knows the short line by. */
export const SHORT_CREDITS_CLASS = "map-credits-short";

export interface CreditControls {
  credits: (text: string) => IControl;
  short: (text: string) => IControl;
  scale: () => IControl;
}

/** The short line, as a control of the map's corner. */
export function shortCredits(text: string): IControl {
  const line = document.createElement("div");
  line.className = `maplibregl-ctrl ${SHORT_CREDITS_CLASS}`;
  line.textContent = text;
  return {
    onAdd: () => line,
    onRemove: () => {
      line.remove();
    },
  };
}

const MAPLIBRE: CreditControls = {
  credits: (text) => new AttributionControl({ compact: true, customAttribution: text }),
  short: shortCredits,
  scale: () => new ScaleControl({ unit: "metric" }),
};

/**
 * Show `text` as the credits, `short` beside them and the scale above, and return what takes them away again.
 * Bottom controls stack upwards from the last one added, so the scale goes in last, and it is replaced with the
 * credits to keep that order.
 */
export function showCredits(
  map: CreditsMap,
  text: string,
  short: string,
  controls: CreditControls = MAPLIBRE,
): () => void {
  const line = controls.short(short);
  const credits = controls.credits(text);
  const scale = controls.scale();
  map.addControl(line, "bottom-right");
  map.addControl(credits, "bottom-right");
  map.addControl(scale, "bottom-right");
  return () => {
    // the map may be gone already (it removes its own controls)
    if (map.hasControl(scale)) map.removeControl(scale);
    if (map.hasControl(credits)) map.removeControl(credits);
    if (map.hasControl(line)) map.removeControl(line);
  };
}

/**
 * MapLibre opens compact credits and folds them on the first drag; on a narrow map they start folded behind
 * the (i) button instead, which the licences allow and which leaves the short map free.
 */
export function foldCreditsWhenNarrow(map: Pick<MapLibreMap, "getContainer">): void {
  const container = map.getContainer();
  if (container.clientWidth > COMPACT_CREDITS_MAX_WIDTH) return;
  const open = container.querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show");
  open?.querySelector<HTMLElement>(".maplibregl-ctrl-attrib-button")?.click();
}
