import { test } from "node:test";
import assert from "node:assert/strict";
import { applyActivityAction, emptyActivity } from "../server/activity.mjs";
const entry = (id, date) => ({
  id,
  date,
  time: "18:00",
  duration: 60,
  title: id,
  type: "gym",
});
const apply = (state, action) =>
  applyActivityAction(state, action, "2026-12-12");
test("zamiana dni przenosi obie aktywności, zachowując identyfikatory", () => {
  const s = apply(emptyActivity(), {
    type: "importSchedule",
    entries: [entry("a", "2026-12-13"), entry("b", "2026-12-14")],
  });
  const moved = apply(s, {
    type: "swap",
    first: "2026-12-13",
    second: "2026-12-14",
  });
  assert.equal(moved.entries.find((e) => e.id === "a").date, "2026-12-14");
  assert.equal(moved.entries.find((e) => e.id === "b").date, "2026-12-13");
});
test("choroba nie przesuwa wpisów i można ją cofnąć", () => {
  const s = apply(emptyActivity(), {
    type: "importSchedule",
    entries: [entry("a", "2026-12-13")],
  });
  const sick = apply(s, {
    type: "illness",
    from: "2026-12-13",
    to: "2026-12-14",
    skipped: true,
  });
  assert.deepEqual(sick.entries, s.entries);
  assert.deepEqual(sick.illness, ["2026-12-13", "2026-12-14"]);
  assert.deepEqual(
    apply(sick, {
      type: "illness",
      from: "2026-12-13",
      to: "2026-12-14",
      skipped: false,
    }).illness,
    [],
  );
});
test("import odrzuca dwa wpisy na jeden dzień i zachowuje poprzedni plan", () => {
  const s = apply(emptyActivity(), {
    type: "importSchedule",
    entries: [entry("a", "2026-12-13")],
  });
  assert.throws(() =>
    apply(s, {
      type: "importSchedule",
      entries: [entry("b", "2026-12-14"), entry("c", "2026-12-14")],
    }),
  );
  const updated = apply(s, {
    type: "importSchedule",
    entries: [entry("b", "2026-12-14")],
  });
  assert.equal(updated.scheduleHistory.at(-1).entries[0].id, "a");
});
