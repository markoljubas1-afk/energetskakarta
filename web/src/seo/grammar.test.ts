import { describe, expect, it } from "vitest";

import { pastHr } from "./grammar";
import { TRADE_COPY } from "./tradePages";

describe("Croatian sentences agree with the country (Faza AX)", () => {
  it("puts a neuter country's participle in the neuter", () => {
    expect(pastHr("Kosovo", "uvezla")).toBe("uvezlo");
    expect(pastHr("Kosovo", "imala")).toBe("imalo");
    expect(pastHr("Albanija", "uvezla")).toBe("uvezla");
    expect(pastHr("Bosna i Hercegovina", "proizvela")).toBe("proizvela");
  });

  it("is used by the pages' sentences", () => {
    const hr = TRADE_COPY.hr;
    expect(hr.imported("Kosovo", "3 TWh", "struje")).toBe("Kosovo je uvezlo 3 TWh struje");
    expect(hr.exported("Kosovo", "1 TWh")).toBe("a izvezlo 1 TWh");
    expect(hr.questions.gas("Kosovo")).toBe("Koliko je plina uvezlo Kosovo, i odakle?");
    expect(hr.imported("Albanija", "3 TWh", "struje")).toBe("Albanija je uvezla 3 TWh struje");
  });
});
