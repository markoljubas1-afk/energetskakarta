/** Invented projects in every state the page tells apart, in the shape pipeline promises.py publishes. */
const page = (name: string): string => `https://example.org/${name}`;

export const SAMPLE_PROMISES = {
  version: 1,
  source: "Hand-kept list; each date names its page",
  license: "ODbL-1.0",
  checked: "2026-12-28",
  projects: [
    {
      id: "gem:L1:planned",
      promises: [
        { due: "2026", said: "2024-03-06", by: "investor", source: page("ahead"), until: "2026-12-31" },
      ],
      now: { state: "preparing", seen: "2025-12-16", source: page("ahead-now") },
      noteHr: "Općina je produljila rokove",
      noteEn: "The municipality extended the deadlines",
      noteSources: [page("note")],
      checked: "2026-12-28",
    },
    {
      id: "gem:L2:construction",
      promises: [
        { due: "2022", by: "authority", source: page("first"), until: "2022-12-31" },
        { due: "2024-05", said: "2023-05-22", by: "investor", source: page("later"), until: "2024-05-31" },
      ],
      now: { state: "building", seen: "2023-05-22", source: page("site") },
      noteSources: [],
      checked: "2026-12-28",
    },
    {
      id: "gem:L3:planned",
      promises: [
        { due: "2026-04", said: "2025-05-20", by: "media", source: page("media"), until: "2026-04-30" },
      ],
      now: { state: "unknown" },
      noteSources: [],
      checked: "2026-12-28",
    },
    {
      id: "gem:L4:operating",
      promises: [
        { due: "2025", said: "2023-06-19", by: "investor", source: page("runs"), until: "2025-12-31" },
      ],
      now: { state: "trial", seen: "2026-05-10", source: page("trial") },
      noteSources: [],
      checked: "2026-12-28",
    },
    {
      id: "gem:L5:planned",
      promises: [],
      now: { state: "preparing", seen: "2026-08-01", source: page("undated") },
      noteHr: "Javni rok početka rada nije nađen.",
      noteEn: "No public start date was found.",
      noteSources: [page("a"), page("b")],
      checked: "2026-12-28",
    },
  ],
};

export const SAMPLE_PLANNED_YEARS = {
  version: 1,
  since: "2026-12-28",
  plants: {
    "gem:L1:planned": {
      name: "Ahead solar farm",
      country: "HR",
      place: "L1",
      beside: [],
      years: [{ year: 2026, seen: "2026-12-28" }],
    },
    "gem:L9:planned": {
      name: "Old wind farm",
      country: "RS",
      place: "L9",
      beside: [],
      years: [{ year: 2027, seen: "2026-12-28" }],
      gone: "2027-02-01",
    },
  },
};
