// node --test infra/trigger-worker
import assert from "node:assert/strict";
import { test } from "node:test";

import worker, { due } from "./src/index.js";

// 16 November 2026 is a Monday, 17 a Tuesday
const at = (hour, day = 17) => new Date(Date.UTC(2026, 10, day, hour, 12));

test("the live and air-now jobs are due every hour, the daily ones once, after their own minute", () => {
  const hourly = ["live-hourly.yml", "air-hourly.yml"];
  assert.deepEqual(due(at(0)), hourly);
  assert.deepEqual(due(at(5)), [...hourly, "air-update.yml"]);
  assert.deepEqual(due(at(6)), [...hourly, "energy-daily.yml"]);
  assert.deepEqual(due(at(7)), [...hourly, "hep-daily.yml"]);
  assert.deepEqual(due(at(8)), [...hourly, "gas-daily.yml"]);
  assert.deepEqual(due(at(13)), [...hourly, "prices-daily.yml"]);
  const daily = Array.from({ length: 24 }, (_, hour) =>
    due(at(hour)).slice(hourly.length),
  ).flat();
  assert.deepEqual(daily.sort(), [
    "air-update.yml",
    "energy-daily.yml",
    "gas-daily.yml",
    "hep-daily.yml",
    "prices-daily.yml",
  ]);
});

test("the weekly map build is due once a week, on Monday at 03:12 UTC", () => {
  const starts = Array.from({ length: 7 * 24 }, (_, hour) => at(hour, 16))
    .filter((date) => due(date).includes("osm-scheduled.yml"))
    .map((date) => date.toISOString());
  assert.deepEqual(starts, ["2026-11-16T03:12:00.000Z"]);
});

test("tells the air jobs and the map build that the worker starts them, so that their switch decides; others get no input", async () => {
  const bodies = new Map();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    bodies.set(
      url.split("/workflows/")[1].split("/")[0],
      JSON.parse(init.body),
    );
    return new Response(null, { status: 204 });
  };
  try {
    await worker.scheduled(
      { scheduledTime: at(5).getTime() },
      { GITHUB_TOKEN: "t" },
    );
    assert.deepEqual(bodies.get("live-hourly.yml"), { ref: "main" });
    assert.deepEqual(bodies.get("air-hourly.yml"), {
      ref: "main",
      inputs: { trigger: "worker" },
    });
    assert.deepEqual(bodies.get("air-update.yml"), {
      ref: "main",
      inputs: { trigger: "worker" },
    });
    await worker.scheduled(
      { scheduledTime: at(3, 16).getTime() },
      { GITHUB_TOKEN: "t" },
    );
    assert.deepEqual(bodies.get("osm-scheduled.yml"), {
      ref: "main",
      inputs: { trigger: "worker" },
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("asks GitHub to start each due workflow on main, and fails loudly when one is refused", async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, auth: init.headers.Authorization, body: init.body });
    return new Response(url.includes("energy-daily") ? "Not Found" : null, {
      status: url.includes("energy-daily") ? 404 : 204,
    });
  };
  try {
    await worker.scheduled(
      { scheduledTime: at(0).getTime() },
      { GITHUB_TOKEN: "t" },
    );
    assert.equal(calls.length, 2);
    assert.equal(
      calls[0].url,
      "https://api.github.com/repos/markoljubas1-afk/energetskakarta/actions/workflows/live-hourly.yml/dispatches",
    );
    assert.equal(calls[0].auth, "Bearer t");
    assert.equal(calls[0].body, '{"ref":"main"}');
    // the hourly job still starts when the daily one is refused, and the run says which one failed
    await assert.rejects(
      worker.scheduled(
        { scheduledTime: at(6).getTime() },
        { GITHUB_TOKEN: "t" },
      ),
      /energy-daily\.yml: GitHub answered HTTP 404/,
    );
    assert.equal(calls.length, 5);
    await assert.rejects(
      worker.scheduled({ scheduledTime: at(0).getTime() }, {}),
      /GITHUB_TOKEN is not set/,
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("has nothing to show a visitor", async () => {
  assert.equal(worker.fetch().status, 404);
});
