/**
 * How far apart two colours look, for readers with and without colour blindness: the palette's test (palette.test.ts)
 * keeps the colours that must be told apart (voltages, green-share bands, plant types) at least this far.
 *
 * - Colour blindness is simulated with the matrices of Machado, Oliveira and Fernandes (2009), full severity,
 *   applied in linear RGB and clamped to the gamut.
 * - The distance is Euclidean in OKLab (Björn Ottosson, 2020): 0 is the same colour; on a thin line, colours
 *   closer than about 0.05 are not told apart.
 * - Contrast is WCAG 2's ratio of relative luminances (1.4.11 asks 3 : 1 of graphical objects).
 *
 * Pure: no canvas, no DOM.
 */

export type Vision = "normal" | "protan" | "deutan" | "tritan";
export const VISIONS: readonly Vision[] = ["normal", "protan", "deutan", "tritan"];

type Row = readonly [number, number, number];
type Matrix = readonly [Row, Row, Row];

/** Machado et al. 2009, severity 1.0. */
const MACHADO: Record<Exclude<Vision, "normal">, Matrix> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

type Vec = readonly [number, number, number];

const toLinear = (channel: number): number => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** "#RRGGBB" to linear RGB, each 0–1. */
export function linearRgb(hex: string): Vec {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`not a #RRGGBB colour: ${hex}`);
  const [, r = "", g = "", b = ""] = match;
  return [toLinear(parseInt(r, 16)), toLinear(parseInt(g, 16)), toLinear(parseInt(b, 16))];
}

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** The colour as a reader with this vision sees it, in linear RGB. */
export function simulate(rgb: Vec, vision: Vision): Vec {
  if (vision === "normal") return rgb;
  const [r0, r1, r2] = MACHADO[vision];
  const row = (m: Row): number => clamp(m[0] * rgb[0] + m[1] * rgb[1] + m[2] * rgb[2]);
  return [row(r0), row(r1), row(r2)];
}

/** Linear RGB to OKLab [L, a, b]. */
export function oklab([r, g, b]: Vec): Vec {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** How far apart two "#RRGGBB" colours look to a reader with this vision (OKLab distance). */
export function difference(a: string, b: string, vision: Vision): number {
  const [l1, a1, b1] = oklab(simulate(linearRgb(a), vision));
  const [l2, a2, b2] = oklab(simulate(linearRgb(b), vision));
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** WCAG 2 contrast ratio of two "#RRGGBB" colours, 1–21. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string): number => {
    const [r, g, bl] = linearRgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}
