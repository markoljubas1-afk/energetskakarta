import { describe, expect, it } from "vitest";

import type { FlowRow } from "../data/gasFlows";
import { createI18n } from "../i18n";
import { flowName, gwh } from "./gasFlowCard";

const hr = createI18n("hr");
const border = (label: string, neighbour: string | null): FlowRow => ({
  key: label,
  label,
  kind: "ITP",
  direction: "entry",
  neighbour,
  kwh: 1e6,
  share: 0.5,
  shared: false,
});

describe("gas flow card", () => {
  it("names a border point once: the country only where ENTSOG's name does not already say it", () => {
    expect(flowName(border("Murfeld (AT)/Ceršak (SI)", "AT"), hr)).toBe("Murfeld (AT) / Ceršak (SI)");
    expect(flowName(border("Gorizia (IT) /Šempeter (SI)", "IT"), hr)).toBe("Gorizia (IT) / Šempeter (SI)");
    expect(flowName(border("Rogatec", "HR"), hr)).toBe("Rogatec (Hrvatska)");
    expect(flowName(border("Dravaszerdahely", null), hr)).toBe("Dravaszerdahely");
  });

  it("keeps the decimal on a picture, where amounts stand side by side, and drops a trailing zero in prose", () => {
    expect(hr.fixed(45, 1)).toBe("45,0");
    expect(gwh(45e6, hr)).toBe("45");
    expect(gwh(18.24e6, hr)).toBe("18,2");
  });
});
