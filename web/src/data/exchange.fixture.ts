import type { Exchange } from "./exchange";

/** 2024-01 to 2025-12, invented: Slovenia→Croatia 300 GWh a month and 100 back, Hungary→Croatia 200 and 50
 * back, Hungary-Slovenia only from 2025 (a new line); December 2025 is in progress (30 % of its hours). */
const MONTHS = Array.from({ length: 24 }, (_, index) => {
  const year = 2024 + Math.floor(index / 12);
  return `${String(year)}-${String((index % 12) + 1).padStart(2, "0")}`;
});
const side = (gwh: number, from = 0) => ({
  gwh: MONTHS.map((_, index) => (index < from ? null : gwh)),
  coverage: MONTHS.map((_, index) => (index < from ? 0 : index === MONTHS.length - 1 ? 0.3 : 1)),
});

export const SAMPLE_EXCHANGE: Exchange = {
  version: 1,
  generatedAt: "2025-12-10T06:30:00+00:00",
  source: "ENTSO-E Transparency Platform",
  sourceUrl: "https://transparency.entsoe.eu/",
  license: "ENTSO-E Transparency Platform terms of use",
  unit: "GWh",
  months: MONTHS,
  borders: [
    { id: "HU-HR", a: "HU", b: "HR", forward: side(200), backward: side(50) },
    { id: "HU-SI", a: "HU", b: "SI", forward: side(40, 12), backward: side(30, 12) },
    { id: "SI-HR", a: "SI", b: "HR", forward: side(300), backward: side(100) },
    // a border that never answered: no month of it counts
    { id: "RS-XX", a: "RS", b: "XX", forward: side(0, 24), backward: side(0, 24) },
  ],
};
