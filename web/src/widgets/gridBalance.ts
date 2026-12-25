/**
 * The learning page's grid to keep at 50 hertz: reads the sliders and the consumers, asks gridModel.ts what
 * the frequency would be, and moves the picture. The page carries every word and the picture in balance
 * (seo/gridPlay.ts); the controls are switched on only here, so without a script none of them stands dead.
 * Things move only in answer to the reader: the blades turn a little further with each change, then rest.
 */
import { balanced, LOADS, outcome, SOURCES, START, type GridState, type Verdict } from "./gridModel";

const LIT = "#ffd778";
const IDLE = "#3a4d5f";
const DARK = "#1d2c3a";

export function start(box: HTMLElement): void {
  const { lang = "hr", words = "{}" } = box.dataset;
  const says = JSON.parse(words) as Record<Verdict | "below" | "above", string>;
  const number = (value: number, digits = 0): string =>
    new Intl.NumberFormat(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
      value,
    );
  const write = (name: string, text: string): void => {
    for (const slot of box.querySelectorAll(`[data-v="${name}"]`))
      // a live region repeats what is written into it, so the same words are not written again
      if (slot.textContent !== text) slot.textContent = text;
  };
  const windows = [...box.querySelectorAll("[data-window]")];
  const slider = (id: string): HTMLInputElement | null => box.querySelector(`input[data-source="${id}"]`);
  let state: GridState = { sources: { ...START.sources }, loads: { ...START.loads } };
  let turned = 0;

  const show = (next: GridState): void => {
    state = next;
    const { generation, load, hz, verdict, shed } = outcome(state);
    for (const { id } of SOURCES) {
      const mw = state.sources[id];
      const input = slider(id);
      if (input) {
        input.value = String(mw);
        input.setAttribute("aria-valuetext", `${number(mw)} MW`);
      }
      write(id, number(mw));
    }
    for (const { id } of LOADS)
      box.querySelector(`button[data-load="${id}"]`)?.setAttribute("aria-pressed", String(state.loads[id]));
    write("generation", number(generation));
    write("load", number(load));
    const figure = hz === null ? "–" : `${number(hz, 2)} Hz`;
    write("hz", verdict === "collapse" ? says.below : hz === 52 ? says.above : figure);
    write("says", says[verdict].replace("{share}", number(shed)));
    box.dataset.verdict = verdict;
    const pin = box.querySelector<HTMLElement>("[data-pin]");
    if (pin) pin.style.left = `${String((((hz ?? 50) - 48) / 4) * 100)}%`;
    const dark = verdict === "collapse" ? windows.length : Math.round((windows.length * shed) / 100);
    windows.forEach((each, index) => {
      each.setAttribute("fill", index < dark ? DARK : state.loads.homes ? LIT : IDLE);
    });
    box.querySelector("[data-water]")?.setAttribute("opacity", String(state.sources.water / SOURCES[1].max));
    box.querySelector("[data-steam]")?.setAttribute("opacity", String(state.sources.gas / SOURCES[2].max));
    turned += state.sources.wind;
    for (const rotor of box.querySelectorAll<SVGElement>("[data-rotor]"))
      rotor.style.transform = `rotate(${String(turned)}deg)`;
  };

  for (const { id } of SOURCES)
    slider(id)?.addEventListener("input", (event) => {
      const value = Number((event.currentTarget as HTMLInputElement).value);
      show({ ...state, sources: { ...state.sources, [id]: value } });
    });
  for (const { id } of LOADS)
    box.querySelector(`button[data-load="${id}"]`)?.addEventListener("click", () => {
      show({ ...state, loads: { ...state.loads, [id]: !state.loads[id] } });
    });
  box.querySelector("[data-act=balance]")?.addEventListener("click", () => {
    show(balanced(state));
  });
  box.querySelector("[data-act=calm]")?.addEventListener("click", () => {
    show({ ...state, sources: { ...state.sources, wind: 0 } });
  });
  show(state);
  const controls = box.querySelector("fieldset");
  if (controls) controls.disabled = false;
}

const box = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-grid-play]");
if (box) start(box);
