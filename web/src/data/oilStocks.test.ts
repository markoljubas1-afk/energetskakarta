import { describe, expect, it } from "vitest";

import { newestIndex, OilStocksSchema } from "./oilStocks";
import { SAMPLE_OIL_STOCKS } from "./oilStocks.fixture";

describe("oil stocks", () => {
  it("reads Eurostat's document, a series a country does not report included", () => {
    const doc = OilStocksSchema.parse(SAMPLE_OIL_STOCKS);
    expect(doc.countries.ME?.days).toBeNull();
    expect(doc.countries.BA).toBeUndefined();
    const croatia = newestIndex(doc.countries.HR?.days ?? null);
    expect(doc.months[croatia ?? -1]).toBe("2026-09");
    expect(doc.months[newestIndex(doc.countries.AT?.days ?? null) ?? -1]).toBe("2026-10");
  });

  it("refuses a series that does not align with the months", () => {
    const HR = { ...SAMPLE_OIL_STOCKS.countries.HR, days: [90] };
    expect(OilStocksSchema.safeParse({ ...SAMPLE_OIL_STOCKS, countries: { HR } }).success).toBe(false);
  });

  it("has no newest month where there is no value; a real zero is one", () => {
    expect(newestIndex(null)).toBeNull();
    expect(newestIndex([null, null])).toBeNull();
    expect(newestIndex([5, 0, null])).toBe(1);
  });
});
