import { describe, expect, it } from "vitest";

import { ALL_BARS, barsAreFolded, foldForStep } from "./bars";

describe("the cards under the map", () => {
  it("are folded when the reader folded exactly the cards that are open", () => {
    expect(barsAreFolded("air", "air")).toBe(true);
    // another card opened since: the cards show again
    expect(barsAreFolded("air,live", "air")).toBe(false);
    expect(barsAreFolded("air", null)).toBe(false);
    // nothing open is nothing folded
    expect(barsAreFolded("", ALL_BARS)).toBe(false);
  });

  it("start folded on a story's step that asks for it, whichever cards are open", () => {
    const folded = foldForStep(null, true);
    expect(barsAreFolded("air", folded)).toBe(true);
    expect(barsAreFolded("air,live", folded)).toBe(true);
    // the next step does not ask: the story's fold is lifted
    expect(foldForStep(folded, false)).toBeNull();
    // but a fold the reader made stays theirs
    expect(foldForStep("air", false)).toBe("air");
    // the reader showing the cards on a folded step (null) is not folded again until the step changes
    expect(barsAreFolded("air", null)).toBe(false);
  });
});
