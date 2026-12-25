/**
 * The grid to keep at 50 hertz, at the top of the learning page: the frequency on its scale, a picture of the
 * plants and the town, and the controls. Rendered in balance, as gridModel.ts starts; the script
 * (widgets/gridBalance.ts, served as /learn-grid.js) switches the controls on.
 */
import type { Lang } from "../state/url";
import {
  HIGHEST,
  LOADS,
  LOWEST,
  outcome,
  SOURCES,
  START,
  STEADY,
  type LoadId,
  type SourceId,
  type Verdict,
} from "../widgets/gridModel";
import { createI18n } from "../i18n";
import { e } from "./markup";

interface PlayCopy {
  heading: string;
  picture: string;
  says: Record<Verdict | "below" | "above", string>;
  generation: string;
  load: string;
  sources: Record<SourceId, string>;
  loads: Record<LoadId, string>;
  balance: string;
  calm: string;
  note: string;
}

export const PLAY_COPY: Record<Lang, PlayCopy> = {
  hr: {
    heading: "Održi mrežu na 50 herca",
    picture:
      "Vjetroelektrane, brana i plinska elektrana lijevo, grad desno. Prozori grada svijetle dok struje ima dovoljno.",
    says: {
      idle: "Ništa ne radi: nema ni proizvodnje ni potrošnje.",
      balance: "Mreža je u ravnoteži: proizvodi se onoliko koliko se troši.",
      small: "Malo odstupanje. To ispravljaju rezerve.",
      low: "Premalo struje. Treba dodati snagu ili smanjiti potrošnju.",
      high: "Previše struje. Neka elektrana mora smanjiti snagu.",
      shed: "Opasno nisko. Automatika isključuje oko {share}\u00a0% potrošnje da spasi ostatak mreže.",
      collapse: "Mreža se raspada: isključivanje dijela potrošnje više nije dovoljno.",
      below: "ispod 48 Hz",
      above: "iznad 52 Hz",
    },
    generation: "Proizvodnja",
    load: "Potrošnja",
    sources: { wind: "Vjetar", water: "Voda", gas: "Plin" },
    loads: {
      homes: "Kućanstva navečer",
      factory: "Tvornica",
      cars: "Punjenje automobila",
      heat: "Dizalice topline",
    },
    balance: "Neka voda i plin uravnoteže",
    calm: "Utišaj vjetar",
    note: "Mreža je izmišljena, a račun pojednostavljen: odstupanje raste s razlikom proizvodnje i potrošnje. U stvarnoj europskoj mreži odstupanja su puno manja jer ih dijeli velik broj elektrana. Granice na ljestvici su stvarne.",
  },
  en: {
    heading: "Keep the grid at 50 hertz",
    picture:
      "Wind turbines, a dam and a gas plant on the left, a town on the right. The town's windows are lit while there is enough electricity.",
    says: {
      idle: "Nothing is running: no generation and no consumption.",
      balance: "The grid is in balance: as much is generated as is used.",
      small: "A small deviation. Reserves put this right.",
      low: "Too little electricity. Add generation or use less.",
      high: "Too much electricity. A power plant has to turn down.",
      shed: "Dangerously low. Automatic protection cuts off about {share}% of consumption to save the rest of the grid.",
      collapse: "The grid is collapsing: cutting off part of consumption is no longer enough.",
      below: "below 48 Hz",
      above: "above 52 Hz",
    },
    generation: "Generation",
    load: "Consumption",
    sources: { wind: "Wind", water: "Water", gas: "Gas" },
    loads: { homes: "Homes in the evening", factory: "Factory", cars: "Car charging", heat: "Heat pumps" },
    balance: "Let water and gas balance it",
    calm: "Calm the wind",
    note: "The grid is made up and the arithmetic simplified: the deviation grows with the gap between generation and consumption. In the real European grid deviations are much smaller, because very many power plants share them. The limits on the scale are real.",
  },
};

const place = (hz: number): number => ((hz - LOWEST) / (HIGHEST - LOWEST)) * 100;

/** The scale in hertz: red to 49, amber to the steady-state limit, green around 50. */
function scale(): string {
  const band = (from: number, to: number, fill: string): string =>
    `<rect x="${String(place(from))}" width="${String(place(to) - place(from))}" height="1" fill="${fill}"/>`;
  return (
    `<div class="hz-scale" aria-hidden="true"><svg viewBox="0 0 100 1" preserveAspectRatio="none">` +
    band(LOWEST, 49, "#a94f45") +
    band(49, 50 - STEADY, "#c98b2d") +
    band(50 - STEADY, 50 + STEADY, "#7fd1a8") +
    band(50 + STEADY, HIGHEST, "#c98b2d") +
    `</svg><i data-pin></i><p><span>48</span><span>49</span><span>50</span><span>51</span><span>52</span></p></div>`
  );
}

const BLADE = "M0 0L5-20L0-74L-3-20z";
const turbine = (x: number, size: number): string =>
  `<g transform="translate(${String(x)} 320) scale(${String(size)})"><path d="M-3 0L-1.5-150H1.5L3 0z" fill="#c9d6df"/><g transform="translate(0-150)"><g data-rotor fill="#eef4f7">${[0, 120, 240].map((turn) => `<path d="${BLADE}" transform="rotate(${String(turn)})"/>`).join("")}</g></g></g>`;

/** left edge, columns of windows, floors */
const HOUSES = [
  [760, 3, 6],
  [842, 4, 4],
  [946, 3, 8],
  [1028, 5, 5],
  [1154, 3, 3],
  [1236, 4, 7],
] as const;
const house = ([x, columns, floors]: (typeof HOUSES)[number]): string => {
  const top = 320 - floors * 24 - 26;
  const windows = Array.from({ length: columns * floors }, (_, index) => {
    const column = index % columns;
    const floor = Math.floor(index / columns);
    return `<rect data-window x="${String(x + 10 + column * 22)}" y="${String(top + 14 + floor * 24)}" width="12" height="14" fill="#ffd778"/>`;
  });
  return `<rect x="${String(x)}" y="${String(top)}" width="${String(columns * 22 + 10)}" height="${String(320 - top)}" fill="#0f1a26"/>${windows.join("")}`;
};

function scene(label: string): string {
  const { water, gas } = START.sources;
  return (
    `<svg class="town" viewBox="0 0 1366 340" preserveAspectRatio="xMidYMax meet" role="img" aria-label="${e(label)}">` +
    `<path d="M0 250C160 190 260 210 380 240S620 220 760 262S1120 236 1366 256V340H0z" fill="#27455c"/>` +
    `<path d="M475 320L503 232H605L633 320z" fill="#8fa3b1"/><path d="M515 232H593V262H515z" fill="#4f9bd3"/><path data-water d="M535 262H545V320H535zM565 262H575V320H565z" fill="#a9daf5" opacity="${String(water / SOURCES[1].max)}"/>` +
    `<path d="M660 320V250H685V210H699V250H735V320z" fill="#5b6872"/><path data-steam d="M692 205C675 188 711 176 695 158C719 172 703 190 705 205z" fill="#dbe3e8" opacity="${String(gas / SOURCES[2].max)}"/>` +
    turbine(90, 1.1) +
    turbine(210, 0.85) +
    turbine(400, 1) +
    HOUSES.map(house).join("") +
    `<rect y="318" width="1366" height="22" fill="#0c141d"/></svg>`
  );
}

export function gridPlay(lang: Lang): string {
  const copy = PLAY_COPY[lang];
  const i18n = createI18n(lang);
  const now = outcome(START);
  const slot = (name: string, value: number): string => `<b data-v="${name}">${i18n.number(value)}</b> MW`;
  const sliders = SOURCES.map(
    ({ id, max }) =>
      `<label><span>${e(copy.sources[id])}</span><span>${slot(id, START.sources[id])}</span><input type="range" data-source="${id}" aria-label="${e(copy.sources[id])}" min="0" max="${String(max)}" step="10" value="${String(START.sources[id])}" autocomplete="off"></label>`,
  );
  const buttons = LOADS.map(
    ({ id, mw }) =>
      `<button type="button" data-load="${id}" aria-pressed="${String(START.loads[id])}"><span>${e(copy.loads[id])}</span><span>${String(mw)} MW</span></button>`,
  );
  return (
    `<section class="grid-play" data-grid-play data-verdict="${now.verdict}" data-lang="${lang}" data-words="${e(JSON.stringify(copy.says))}" aria-labelledby="grid-play">` +
    `<div class="stage"><div class="hz"><h2 id="grid-play">${e(copy.heading)}</h2><div><strong data-v="hz">${new Intl.NumberFormat(lang, { minimumFractionDigits: 2 }).format(now.hz ?? 0)} Hz</strong><p data-v="says" role="status">${e(copy.says[now.verdict])}</p></div></div>${scale()}${scene(copy.picture)}</div>` +
    `<fieldset disabled><div><h3>${e(copy.generation)}: ${slot("generation", now.generation)}</h3>${sliders.join("")}</div>` +
    `<div><h3>${e(copy.load)}: ${slot("load", now.load)}</h3><div class="loads">${buttons.join("")}</div><div class="acts"><button type="button" data-act="balance">${e(copy.balance)}</button><button type="button" data-act="calm">${e(copy.calm)}</button></div></div></fieldset>` +
    `<p class="made-up">${e(copy.note)}</p></section><script type="module" src="/learn-grid.js"></script>`
  );
}
