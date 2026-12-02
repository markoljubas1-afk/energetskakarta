/**
 * What a click on a plant type in the map's legend chooses (Faza „vrste elektrana”): the same choice as the
 * type chips of the filters, made from where the colours are explained. From every type shown, a click
 * shows that type alone; after that each click adds or removes one type, so several can be compared; the
 * last one removed brings every type back rather than an empty map. Pure, so it is checked.
 */
export function legendChoice<T>(
  current: ReadonlySet<T>,
  all: readonly T[],
  clicked: T,
  plantsOn: boolean,
): Set<T> {
  // with the plants off, or every type on, the reader asks to see this one
  if (!plantsOn || current.size >= all.length) return new Set([clicked]);
  const next = new Set(current);
  if (next.has(clicked)) next.delete(clicked);
  else next.add(clicked);
  return next.size === 0 ? new Set(all) : next;
}
