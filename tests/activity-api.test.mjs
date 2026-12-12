import { test } from "node:test";
import assert from "node:assert/strict";
import { localDatabase } from "../scripts/local-db.mjs";
import worker from "../server/worker.mjs";
const env = () => ({
  DB: localDatabase(":memory:"),
  LOCAL_DEVELOPMENT: "loopback-only",
});
const get = (path) => new Request("http://127.0.0.1:8787" + path);
const post = (body, origin = "http://127.0.0.1:5173") =>
  new Request("http://127.0.0.1:8787/api/activity/actions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: origin,
      "x-activity-request": "1",
    },
    body: JSON.stringify(body),
  });
test("API Aktywności izoluje stan budżetu i odrzuca obce pochodzenie oraz konflikt", async () => {
  const e = env();
  try {
    const budgetBefore = await (
      await worker.fetch(get("/api/state"), e)
    ).json();
    const snapshot = await (
      await worker.fetch(get("/api/activity/state"), e)
    ).json();
    const body = {
      revision: snapshot.revision,
      operationId: crypto.randomUUID(),
      action: {
        type: "illness",
        from: "2026-12-13",
        to: "2026-12-13",
        skipped: true,
      },
    };
    assert.equal(
      (await worker.fetch(post(body, "https://attacker.example"), e)).status,
      403,
    );
    assert.equal((await worker.fetch(post(body), e)).status, 200);
    assert.equal((await worker.fetch(post(body), e)).status, 200);
    assert.equal(
      (
        await worker.fetch(
          post({ ...body, operationId: crypto.randomUUID() }),
          e,
        )
      ).status,
      409,
    );
    const budgetAfter = await (await worker.fetch(get("/api/state"), e)).json();
    assert.deepEqual(budgetAfter, budgetBefore);
  } finally {
    e.DB.close();
  }
});
test("kanał kalendarza jest oddzielony i chroniony losowym kluczem", async () => {
  const e = env();
  try {
    const request = new Request(
      "http://127.0.0.1:8787/api/activity/calendar-key",
      {
        method: "POST",
        headers: { origin: "http://127.0.0.1:5173", "x-activity-request": "1" },
      },
    );
    const response = await worker.fetch(request, e);
    assert.equal(response.status, 200);
    const { url } = await response.json();
    const path = new URL(url).pathname;
    const feed = await worker.fetch(get(path), e);
    assert.equal(feed.status, 200);
    assert.match(await feed.text(), /BEGIN:VCALENDAR/);
    assert.equal(
      (
        await worker.fetch(
          get("/api/activity/calendar/" + "a".repeat(64) + ".ics"),
          e,
        )
      ).status,
      404,
    );
    const rotate = new Request(
      "http://127.0.0.1:8787/api/activity/calendar-key",
      {
        method: "POST",
        headers: { origin: "http://127.0.0.1:5173", "x-activity-request": "1" },
      },
    );
    await worker.fetch(rotate, e);
    assert.equal((await worker.fetch(get(path), e)).status, 404);
  } finally {
    e.DB.close();
  }
});
test("osobny token kroków aktualizuje dzienną sumę zamiast dodawać", async () => {
  const e = env();
  try {
    const key = await worker.fetch(
      new Request("http://127.0.0.1:8787/api/activity/steps-key", {
        method: "POST",
        headers: { origin: "http://127.0.0.1:5173", "x-activity-request": "1" },
      }),
      e,
    );
    const path = new URL((await key.json()).url).pathname;
    const send = () =>
      worker.fetch(
        new Request("http://127.0.0.1:8787" + path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ date: "2026-12-13", count: 1234 }),
        }),
        e,
      );
    assert.equal((await send()).status, 200);
    assert.equal((await send()).status, 200);
    const state = await (
      await worker.fetch(get("/api/activity/state"), e)
    ).json();
    assert.equal(state.state.steps["2026-12-13"].count, 1234);
  } finally {
    e.DB.close();
  }
});
test("polityka obrazów i filmów nie zmienia zabezpieczeń widoku Budżetu", async () => {
  const e = { ...env(), ASSETS: { fetch: async () => new Response("html") } };
  try {
    const budget = await worker.fetch(get("/?view=budget"), e);
    const activity = await worker.fetch(get("/?module=activity"), e);
    assert.doesNotMatch(
      budget.headers.get("content-security-policy"),
      /youtube-nocookie|img-src[^;]*https:/,
    );
    assert.match(
      activity.headers.get("content-security-policy"),
      /frame-src https:\/\/www\.youtube-nocookie\.com/,
    );
  } finally {
    e.DB.close();
  }
});
