import { describe, expect, it } from "vitest";

import {
  lastTwelveMonths,
  latest,
  partnerName,
  partnersAt,
  seriesOf,
  TradeSchema,
  yearBefore,
  type Trade,
} from "./trade";
import { SAMPLE_TRADE } from "./trade.fixture";

const doc: Trade = TradeSchema.parse(SAMPLE_TRADE);

describe("trade", () => {
  it("reads Eurostat's real document and finds a country's series", () => {
    const gas = seriesOf(doc, "HR", "gas", "import", "month");
    expect(gas?.unit).toBe("GWh");
    expect(seriesOf(doc, "BA", "gas", "import", "month")).toBeNull();
    expect(seriesOf(doc, "XX", "gas", "import", "year")).toBeNull();
  });

  it("gives the latest period, its partners and the same period a year earlier", () => {
    const gas = seriesOf(doc, "HR", "gas", "import", "month");
    if (!gas) throw new Error("no gas");
    const now = latest(gas);
    expect(now).toMatchObject({ period: "2026-10", total: 1968.944, provisional: true });
    if (!now) throw new Error("no period");
    expect(partnersAt(gas, now.index).map((each) => [each.partner, each.value])).toEqual([
      ["US", 1322.639],
      ["HU", 646.306],
    ]);
    expect(yearBefore(gas, now)?.period).toBe("2025-10");
    const electricity = seriesOf(doc, "HR", "electricity", "import", "year");
    if (!electricity) throw new Error("no electricity");
    const year = latest(electricity);
    expect(year?.period).toBe("2024");
    if (!year) throw new Error("no year");
    expect(yearBefore(electricity, year)?.total).toBe(10037.9);
  });

  it("sums twelve whole months by partner, and none when a month is missing", () => {
    const gas = seriesOf(doc, "HR", "gas", "import", "month");
    if (!gas) throw new Error("no gas");
    const window = lastTwelveMonths(gas);
    expect(window).toMatchObject({ from: "2025-11", to: "2026-10" });
    expect(window?.partners[0]?.partner).toBe("US");
    const added = window?.partners.reduce((sum, each) => sum + each.value, 0) ?? 0;
    expect(added).toBeCloseTo(window?.total ?? -1, 1);
    // a month taken out: no sum that claims twelve months
    const gap = { ...gas, periods: gas.periods.filter((period) => period !== "2026-03") };
    gap.total = gap.periods.map((period) => gas.total[gas.periods.indexOf(period)] ?? 0);
    gap.flags = gap.periods.map(() => null);
    gap.partners = {};
    expect(lastTwelveMonths(gap)).toBeNull();
    const yearly = seriesOf(doc, "HR", "gas", "import", "year");
    expect(yearly && lastTwelveMonths(yearly)).toBeNull();
  });

  it("names countries and Eurostat's residuals in the reader's language", () => {
    const country = (code: string): string => `<${code}>`;
    expect(partnerName(doc, "US", "hr", country)).toBe("<US>");
    expect(partnerName(doc, "NSP", "hr", country)).toBe("nije navedeno");
    expect(partnerName(doc, "NSP", "en", country)).toBe("not specified");
    expect(
      partnerName({ ...doc, partnerLabels: { ZZ_OTH: "Something else" } }, "ZZ_OTH", "hr", country),
    ).toBe("Something else");
  });

  it("refuses columns that do not align with the periods", () => {
    const broken = structuredClone(SAMPLE_TRADE);
    const first = broken.countries.HR?.[0];
    if (!first) throw new Error("no series");
    first.total = first.total.slice(1);
    expect(() => TradeSchema.parse(broken)).toThrow(/align/);
  });
});
