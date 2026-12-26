/**
 * The duel (reports/duel.ts) as static markup: a table whose cells hold a bar, the two sides mirrored round the
 * source's name. Shared by the comparisons page and the monthly reports, so the two draw it the same way.
 */
import type { I18n } from "../i18n";
import {
  duelFigure,
  duelSides,
  duelSourceName,
  type Duel,
  type DuelRow,
  type DuelValue,
} from "../reports/duel";
import { escapeHtml as e } from "./markup";

/** The smallest share that is not written as 0,0 %. */
const SHOWN = 0.0005;

/** The shares of one month's sources on both sides; empty when that month is not in the duel. */
export function duelMarkup(duel: Duel, period: string, i18n: I18n, caption: string): string {
  const pair = duel.at(period);
  if (!pair) return "";
  const [a, b] = duelSides(duel, period, i18n);
  // one month stands here, so its own largest bar is the scale; the app's slider needs one for all months
  const max = Math.max(...pair.rows.flatMap((row) => [row.a?.share ?? 0, row.b?.share ?? 0]));
  const bar = (row: DuelRow, value: DuelValue | null, mirrored: boolean): string => {
    const length = value === null || max <= 0 ? 0 : Math.max(0, Math.round((value.share / max) * 1000));
    return `<svg viewBox="0 0 1000 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="t-${row.tech ?? "other"}" x="${String(mirrored ? 1000 - length : 0)}" width="${String(length)}" height="10"/></svg>`;
  };
  // one month stands here: a source that would read "0,0 %" on every side says nothing (the app keeps its rows)
  const seen = (value: DuelValue | null): boolean => value !== null && value.share >= SHOWN;
  const rows = pair.rows
    .filter((row) => seen(row.a) || seen(row.b))
    .map(
      (row) =>
        `<tr><td>${bar(row, row.a, true)}<span>${e(duelFigure(row.a, "share", i18n))}</span></td><th scope="row">${e(duelSourceName(row, i18n))}</th><td><span>${e(duelFigure(row.b, "share", i18n))}</span>${bar(row, row.b, false)}</td></tr>`,
    );
  return `<table class="duel"><caption>${e(caption)}</caption><thead><tr><th scope="col">${e(a)}</th><td></td><th scope="col">${e(b)}</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}
