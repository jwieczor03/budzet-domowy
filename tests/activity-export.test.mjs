import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyActivityAction, emptyActivity } from "../server/activity.mjs";
import { exportActivityBackup } from "../server/activity-backup.mjs";
import { planForDate } from "../server/activity-plan-revisions.mjs";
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

test("eksport i ponowny import planu zachowują historię, a dane dzienne mieszczą się w zakresie", () => {
  const plan = JSON.parse(
    readFileSync(
      new URL("../docs/aktywnosc/formaty/przyklad-planu.json", import.meta.url),
    ),
  );
  const start = "2027-01-04";
  const boundary = "2027-01-07";
  const future = "2027-01-08";
  const extra = "2027-01-09";
  const [activity] = plan.activities;
  const [recipe] = plan.recipes;
  const [meal] = plan.meals;
  const exercise = plan.workouts[0].exercises[0];
  const second = { ...activity, id: "drugi-trening", date: boundary };
  plan.activities.push(second);
  plan.meals.push({ ...meal, date: boundary }, { ...meal, date: future });
  plan.steps.push({ date: boundary, goal: 7000 }, { date: future, goal: 8000 });
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan },
    start,
  );
  const score = {
    type: "exerciseResult",
    exerciseId: exercise.id,
    sets: 3,
    reps: 8,
    weight: 20,
    rating: 1,
  };
  state = applyActivityAction(
    state,
    { ...score, activityId: activity.id },
    start,
  );
  state = applyActivityAction(
    state,
    { type: "complete", activityId: activity.id },
    start,
  );
  state = applyActivityAction(
    state,
    { ...score, activityId: second.id },
    boundary,
  );
  state = applyActivityAction(
    state,
    { type: "measurement", date: start, weight: 80, fat: null },
    start,
  );
  state = applyActivityAction(
    state,
    { type: "note", date: start, text: "Notatka z historii" },
    start,
  );

  const before = structuredClone(state);
  const analysis = exportAnalysis(state, boundary, boundary, {
    includePreviousResults: true,
  });
  assert.deepEqual(state, before);
  assert.deepEqual(
    analysis.actualSessions.map((item) => item.date),
    [boundary],
  );
  assert.equal(analysis.actualSessions[0].exerciseOutcomes[0].planned.reps, 10);
  assert.equal(analysis.actualSessions[0].exerciseOutcomes[0].actual.reps, 8);
  assert.deepEqual(
    analysis.plans[0].meals.map((item) => item.date),
    [boundary],
  );
  assert.deepEqual(
    analysis.plans[0].steps.map((item) => item.date),
    [boundary],
  );
  assert.deepEqual(
    analysis.plans[0].stages.map(({ start, end }) => [start, end]),
    [[boundary, boundary]],
  );
  assert.deepEqual(
    analysis.lastExerciseResultsBeforeRange.map(({ date, result }) => [
      date,
      result.exerciseId,
    ]),
    [[start, exercise.id]],
  );
  assert.equal(
    exportAnalysis(state, boundary, boundary).lastExerciseResultsBeforeRange,
    undefined,
  );

  const nextPlan = structuredClone(plan);
  nextPlan.id = "plan-po-analizie";
  nextPlan.activities = [
    { ...second, id: "propozycja-na-dzien-z-sesja", time: "16:00" },
    { ...activity, id: "przyszly-trening", date: future },
  ];
  nextPlan.workouts[0].exercises[0].reps = 12;
  nextPlan.recipes = [{ ...recipe, name: "Przepis po analizie" }];
  nextPlan.meals.push({ ...meal, date: extra });
  nextPlan.steps[0].goal = 9000;
  state = applyActivityAction(
    state,
    { type: "importPlan", plan: nextPlan },
    boundary,
  );
  assert.deepEqual(state.sessions, before.sessions);
  assert.deepEqual(state.measurements, before.measurements);
  assert.deepEqual(state.notes, before.notes);
  assert.deepEqual(
    state.entries.find((item) => item.date === start),
    before.entries.find((item) => item.date === start),
  );
  assert.deepEqual(
    state.entries.find((item) => item.date === boundary),
    before.entries.find((item) => item.date === boundary),
  );
  assert.equal(
    state.entries.find((item) => item.date === future).planId,
    nextPlan.id,
  );
  assert.equal(
    planForDate(state, start, "schedule").steps[0].goal,
    plan.steps[0].goal,
  );
  assert.equal(planForDate(state, start, "diet").recipes[0].name, recipe.name);
  assert.equal(
    planForDate(state, future, "diet").recipes[0].name,
    nextPlan.recipes[0].name,
  );

  const clipped = exportAnalysis(state, start, future);
  assert.equal(
    clipped.plans.find((item) => item.id === plan.id).meals.length,
    1,
  );
  assert.deepEqual(
    clipped.plans
      .find((item) => item.id === nextPlan.id)
      .meals.map((item) => item.date),
    [boundary, future],
  );
  assert.deepEqual(
    clipped.effectivePlanRanges.filter((item) => item.section === "diet"),
    [
      { section: "diet", planId: plan.id, from: start, to: "2027-01-06" },
      { section: "diet", planId: nextPlan.id, from: boundary, to: future },
    ],
  );
  assert.equal(
    clipped.plans.some((item) =>
      item.meals.some((entry) => entry.date === extra),
    ),
    false,
  );
  assert.deepEqual(
    exportActivityBackup(state).state.planRevisions,
    state.planRevisions,
  );
  const restored = applyActivityAction(
    emptyActivity(),
    { type: "restoreBackup", backup: exportActivityBackup(state) },
    boundary,
  );
  assert.equal(planForDate(restored, start, "diet").id, plan.id);
  assert.equal(planForDate(restored, future, "diet").id, nextPlan.id);
});
