import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { learnPage } from "../seo/learnPages";
import { bareSite } from "../seo/site.fixture";
import { start } from "./gridBalance";

/** The grid exactly as the learning page renders it. */
function open(lang: "hr" | "en"): HTMLElement {
  document.body.innerHTML = learnPage(bareSite(), lang).figures ?? "";
  const box = document.querySelector<HTMLElement>("[data-grid-play]");
  if (!box) throw new Error("the learning page has no grid");
  return box;
}

const text = (box: HTMLElement, name: string): string =>
  (box.querySelector(`[data-v="${name}"]`)?.textContent ?? "").replace(/\p{Zs}/gu, " ");
const dark = (box: HTMLElement): number => box.querySelectorAll('[data-window][fill="#1d2c3a"]').length;

describe("the grid to keep at 50 hertz", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("is a picture in balance until the script switches its controls on", () => {
    const box = open("hr");
    expect(text(box, "hz")).toBe("50,00 Hz");
    expect(text(box, "says")).toBe("Mreža je u ravnoteži: proizvodi se onoliko koliko se troši.");
    expect(screen.getByRole("slider", { name: "Vjetar" })).toBeDisabled();
    const before = box.querySelector(".stage")?.textContent;
    start(box);
    // the script agrees with the page it found
    expect(box.querySelector(".stage")?.textContent).toBe(before);
    expect(screen.getByRole("slider", { name: "Vjetar" })).toBeEnabled();
  });

  it("answers the sliders and the consumers with the frequency, words and dark windows", () => {
    const box = open("hr");
    start(box);
    fireEvent.input(screen.getByRole("slider", { name: "Vjetar" }), { target: { value: "50" } });
    expect(text(box, "hz")).toBe("48,46 Hz");
    expect(text(box, "generation")).toBe("450");
    expect(text(box, "says")).toContain("isključuje oko 21 % potrošnje");
    const windows = box.querySelectorAll("[data-window]").length;
    expect(dark(box)).toBe(Math.round(windows * 0.21));
    fireEvent.click(screen.getByRole("button", { name: "Neka voda i plin uravnoteže" }));
    expect(text(box, "hz")).toBe("50,00 Hz");
    expect(dark(box)).toBe(0);
    expect(screen.getByRole("slider", { name: "Voda" })).toHaveValue("400");
    fireEvent.click(screen.getByRole("button", { name: "Utišaj vjetar" }));
    fireEvent.click(screen.getByRole("button", { name: /^Dizalice topline/ }));
    expect(screen.getByRole("button", { name: /^Dizalice topline/ })).toHaveAttribute("aria-pressed", "true");
    expect(text(box, "load")).toBe("850");
  });

  it("speaks English, and says so when the frequency leaves the scale", () => {
    const box = open("en");
    start(box);
    const loads = within(box);
    fireEvent.click(loads.getByRole("button", { name: /^Homes in the evening/ }));
    fireEvent.click(loads.getByRole("button", { name: /^Factory/ }));
    expect(text(box, "hz")).toBe("above 52 Hz");
    fireEvent.click(loads.getByRole("button", { name: /^Factory/ }));
    for (const name of ["Wind", "Water", "Gas"])
      fireEvent.input(screen.getByRole("slider", { name }), { target: { value: "0" } });
    expect(text(box, "hz")).toBe("below 48 Hz");
    expect(dark(box)).toBe(box.querySelectorAll("[data-window]").length);
  });
});
