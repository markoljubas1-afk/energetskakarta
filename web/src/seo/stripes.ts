/**
 * A row of values as stripes in colour (tasks/todo.md, „Novi izgled u osam cjelina”): one SVG path per band, in a
 * space one unit wide per value and ten high. Neighbours of one band are one rectangle, so a row is a few hundred
 * bytes. A value that is missing has no stripe, never a colour; a band without a value is an empty string.
 */
export function stripes(
  values: readonly (number | null)[],
  bandOf: (value: number) => number,
  bands: number,
): string[] {
  const paths = Array.from({ length: bands }, () => "");
  let start = 0;
  while (start < values.length) {
    const value = values[start] ?? null;
    let end = start + 1;
    if (value !== null) {
      const band = bandOf(value);
      for (; end < values.length; end += 1) {
        const next = values[end] ?? null;
        if (next === null || bandOf(next) !== band) break;
      }
      paths[band] = `${paths[band] ?? ""}M${String(start)} 0h${String(end - start)}v10H${String(start)}z`;
    }
    start = end;
  }
  return paths;
}
