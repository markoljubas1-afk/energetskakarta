import { useState } from "react";

/**
 * True from the first render on which `value` is true, and for good after it. For what is costly to bring in
 * and worth keeping once it is there: the map is mounted when its page is first opened and stays mounted
 * behind the other pages, so coming back to it is at once (App.tsx).
 */
export function useLatched(value: boolean): boolean {
  const [latched, setLatched] = useState(value);
  if (value && !latched) setLatched(true);
  return latched || value;
}
