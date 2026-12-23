import type { IControl } from "maplibre-gl";
import { describe, expect, it, vi } from "vitest";

import {
  COMPACT_CREDITS_MAX_WIDTH,
  foldCreditsWhenNarrow,
  shortCredits,
  showCredits,
  type CreditControls,
} from "./credits";

/** Just enough of a map to watch controls come and go, in the order the corner shows them (top first). */
function fakeMap() {
  const corner: IControl[] = [];
  const named = new Map<IControl, string>();
  return {
    corner: () => corner.map((control) => named.get(control)),
    controls: {
      credits: (text: string) => {
        const control = { onAdd: () => document.createElement("div"), onRemove: () => undefined };
        named.set(control, `credits: ${text}`);
        return control;
      },
      short: (text: string) => {
        const control = { onAdd: () => document.createElement("div"), onRemove: () => undefined };
        named.set(control, `short: ${text}`);
        return control;
      },
      scale: () => {
        const control = { onAdd: () => document.createElement("div"), onRemove: () => undefined };
        named.set(control, "scale");
        return control;
      },
    } satisfies CreditControls,
    map: {
      // bottom controls stack upwards: the newest goes on top, like MapLibre's insertBefore(firstChild)
      addControl(control: IControl) {
        corner.unshift(control);
        return this;
      },
      removeControl(control: IControl) {
        corner.splice(corner.indexOf(control), 1);
        return this;
      },
      hasControl: (control: IControl) => corner.includes(control),
      getContainer: () => document.createElement("div"),
    },
  };
}

describe("map credits (Faza 56, 4.2)", () => {
  it("shows the text under the scale", () => {
    const fake = fakeMap();
    showCredits(fake.map as never, "OpenStreetMap (ODbL)", "OSM", fake.controls);
    expect(fake.corner()).toEqual(["scale", "credits: OpenStreetMap (ODbL)", "short: OSM"]);
  });

  it("writes the short line as text, never as markup", () => {
    const line = shortCredits("© OpenStreetMap, <b>GEM</b>").onAdd({} as never);
    expect(line.textContent).toBe("© OpenStreetMap, <b>GEM</b>");
    expect(line.children).toHaveLength(0);
  });

  it("replaces the text when the sources change, keeping the scale on top", () => {
    const fake = fakeMap();
    const remove = showCredits(fake.map as never, "OpenStreetMap", "OSM", fake.controls);
    remove();
    showCredits(fake.map as never, "OpenStreetMap | ENTSOG | GIE", "OSM, GIE", fake.controls);
    expect(fake.corner()).toEqual(["scale", "credits: OpenStreetMap | ENTSOG | GIE", "short: OSM, GIE"]);
  });

  it("leaves alone controls that are no longer on the map (a removed map takes its own away)", () => {
    const fake = fakeMap();
    const remove = showCredits(fake.map as never, "OpenStreetMap", "OSM", fake.controls);
    remove();
    const removeControl = vi.spyOn(fake.map, "removeControl");
    remove();
    expect(removeControl).not.toHaveBeenCalled();
    expect(fake.corner()).toEqual([]);
  });
});

/** A map's container with MapLibre's compact credits in it, open or folded, and a count of taps on (i). */
function container(width: number, open: boolean) {
  const root = document.createElement("div");
  Object.defineProperty(root, "clientWidth", { value: width });
  const credits = document.createElement("details");
  credits.className = `maplibregl-ctrl-attrib maplibregl-compact${open ? " maplibregl-compact-show" : ""}`;
  const button = document.createElement("summary");
  button.className = "maplibregl-ctrl-attrib-button";
  const taps = vi.fn(() => {
    credits.classList.toggle("maplibregl-compact-show");
  });
  button.addEventListener("click", taps);
  credits.append(button);
  root.append(credits);
  return { map: { getContainer: () => root }, credits, taps };
}

describe("credits on a narrow map", () => {
  it("folds open credits on a phone, once: a second call does not open them again", () => {
    const phone = container(COMPACT_CREDITS_MAX_WIDTH, true);
    foldCreditsWhenNarrow(phone.map);
    expect(phone.credits).not.toHaveClass("maplibregl-compact-show");
    // found on 22 December 2026: the credits were replaced when the air data arrived and stood open over a
    // phone's short map; the fold is now asked for after every replacement, so it must be safe to repeat
    foldCreditsWhenNarrow(phone.map);
    expect(phone.credits).not.toHaveClass("maplibregl-compact-show");
    expect(phone.taps).toHaveBeenCalledTimes(1);
  });

  it("leaves a wide map's credits as MapLibre shows them", () => {
    const wide = container(COMPACT_CREDITS_MAX_WIDTH + 1, true);
    foldCreditsWhenNarrow(wide.map);
    expect(wide.credits).toHaveClass("maplibregl-compact-show");
    expect(wide.taps).not.toHaveBeenCalled();
  });
});
