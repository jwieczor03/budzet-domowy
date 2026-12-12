import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyActivity } from "../server/activity.mjs";
import { exportAnalysis, analysisSchema } from "../server/activity-export.mjs";
test("eksport odróżnia plan od wyniku i filtruje okres", () => {
  const s = emptyActivity();
  s.entries = [{ id: "one", date: "2027-01-05" }];
  s.illness = ["2027-01-04", "2027-02-01"];
  s.sessions = [
    {
      activityId: "one",
      date: "2027-01-05",
      status: "completed",
      activity: { id: "one" },
      results: [
        {
          exerciseId: "squat",
          sets: 3,
          reps: 8,
          weight: 20,
          rating: 1,
          savedAt: "2027-01-05T12:00:00Z",
        },
      ],
    },
  ];
  const output = exportAnalysis(s, "2027-01-01", "2027-01-31");
  assert.equal(analysisSchema.safeParse(output).success, true);
  assert.equal(output.plannedActivities[0].id, "one");
  assert.equal(output.actualSessions[0].results[0].rating, 1);
  assert.deepEqual(output.illness, ["2027-01-04"]);
  assert.equal(s.illness.length, 2);
});
test("eksport oznacza pominięte ćwiczenia i nie wylicza wyników za użytkownika", () => {
  const s = emptyActivity();
  s.sessions = [
    {
      activityId: "a",
      date: "2027-01-05",
      status: "completed",
      activity: { id: "a" },
      results: [],
      plan: { exercises: [{ id: "p", sets: 3, reps: 12, weight: 20 }] },
    },
  ];
  const result = exportAnalysis(s, "2027-01-01", "2027-01-31").actualSessions[0]
    .exerciseOutcomes[0];
  assert.equal(result.status, "skipped");
  assert.equal(result.actual, null);
  assert.equal(result.planned.reps, 12);
});
