import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyActivity, applyActivityAction } from "../server/activity.mjs";
import { planForDate } from "../server/activity-plan-revisions.mjs";
const plan = JSON.parse(
  readFileSync(
    new URL("../docs/aktywnosc/formaty/przyklad-planu.json", import.meta.url),
  ),
);
const base = {
  schemaVersion: "1.0",
  generatedAt: plan.generatedAt,
  timezone: plan.timezone,
  start: plan.start,
  end: plan.end,
};
test("osobne pliki treningów, harmonogramu i diety tworzą spójny plan", () => {
  let s = emptyActivity();
  s = applyActivityAction(
    s,
    {
      type: "importPart",
      part: {
        ...base,
        kind: "activity-workouts",
        id: "w",
        workouts: plan.workouts,
      },
    },
    "2027-01-01",
  );
  s = applyActivityAction(
    s,
    {
      type: "importPart",
      part: {
        ...base,
        kind: "activity-schedule",
        id: "s",
        activities: plan.activities,
        steps: plan.steps,
        stages: plan.stages,
      },
    },
    "2027-01-01",
  );
  s = applyActivityAction(
    s,
    {
      type: "importPart",
      part: {
        ...base,
        kind: "activity-diet",
        id: "d",
        recipes: plan.recipes,
        meals: plan.meals,
      },
    },
    "2027-01-01",
  );
  assert.equal(s.entries.length, 1);
  assert.equal(s.plans.at(-1).meals.length, 1);
  assert.equal(planForDate(s, plan.start, "workouts").workouts.length, 1);
  assert.equal(planForDate(s, plan.start, "schedule").stages.length, 1);
  assert.equal(planForDate(s, plan.start, "diet").recipes.length, 1);
  assert.equal(s.entries[0].planId, "part-s-s");
});
test("ponowny import części po innych częściach nie zmienia danych", () => {
  let s = emptyActivity();
  const w = {
    ...base,
    kind: "activity-workouts",
    id: "w",
    workouts: plan.workouts,
  };
  s = applyActivityAction(s, { type: "importPart", part: w }, "2027-01-01");
  s = applyActivityAction(
    s,
    {
      type: "importPart",
      part: {
        ...base,
        kind: "activity-schedule",
        id: "s",
        activities: plan.activities,
        steps: plan.steps,
        stages: plan.stages,
      },
    },
    "2027-01-01",
  );
  assert.deepEqual(
    applyActivityAction(s, { type: "importPart", part: w }, "2027-01-01"),
    s,
  );
});
test("osobne pliki przykładów są poprawne i etap zachowany przy węższym zakresie", async () => {
  const { partSchema } = await import("../server/activity-parts.mjs");
  for (const name of ["harmonogram", "treningi", "dieta"]) {
    const part = JSON.parse(
      readFileSync(
        new URL(
          `../docs/aktywnosc/formaty/przyklad-${name}.json`,
          import.meta.url,
        ),
      ),
    );
    assert.equal(partSchema.safeParse(part).success, true);
  }
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan },
    "2027-01-01",
  );
  const part = {
    ...base,
    kind: "activity-diet",
    id: "narrow",
    start: "2027-01-05",
    end: "2027-01-06",
    recipes: plan.recipes,
    meals: [],
  };
  const imported = applyActivityAction(
    state,
    { type: "importPart", part },
    "2027-01-01",
  );
  assert.deepEqual(
    planForDate(imported, part.start, "schedule").stages,
    plan.stages,
  );
  assert.deepEqual(imported.entries, state.entries);
  assert.deepEqual(planForDate(imported, part.start, "diet").meals, []);
});

test("szerszy import diety działa niezależnie od treningów i zachowuje wcześniejszy jadłospis", () => {
  const previous = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan },
    "2027-01-01",
  );
  const part = {
    ...base,
    kind: "activity-diet",
    id: "wide",
    end: "2027-02-01",
    recipes: [{ ...plan.recipes[0], name: "Zmieniony przepis" }],
    meals: [...plan.meals, { ...plan.meals[0], date: "2027-01-08" }],
  };
  const imported = applyActivityAction(
    previous,
    { type: "importPart", part },
    "2027-01-06",
  );
  assert.deepEqual(imported.entries, previous.entries);
  assert.deepEqual(imported.scheduleHistory, previous.scheduleHistory);
  assert.deepEqual(
    planForDate(imported, plan.start, "diet"),
    planForDate(previous, plan.start, "diet"),
  );
  assert.equal(
    planForDate(imported, "2027-01-08", "diet").recipes[0].name,
    "Zmieniony przepis",
  );
  assert.equal(planForDate(imported, "2027-01-08", "schedule").id, plan.id);
  assert.equal(planForDate(imported, "2027-01-08", "workouts").id, plan.id);
  assert.deepEqual(
    applyActivityAction(imported, { type: "importPart", part }, "2027-01-10"),
    imported,
  );
});

test("osobny harmonogram i treningi zachowują niezależnie zaimportowaną dietę", () => {
  const diet = {
    ...base,
    kind: "activity-diet",
    id: "independent",
    recipes: plan.recipes,
    meals: plan.meals,
  };
  const workouts = {
    ...base,
    kind: "activity-workouts",
    id: "independent",
    workouts: plan.workouts,
  };
  const schedule = {
    ...base,
    kind: "activity-schedule",
    id: "independent",
    activities: plan.activities,
    steps: plan.steps,
    stages: plan.stages,
  };
  let state = emptyActivity();
  for (const part of [diet, workouts, schedule]) {
    state = applyActivityAction(
      state,
      { type: "importPart", part },
      "2027-01-01",
    );
  }
  assert.equal(planForDate(state, plan.start, "diet").id, "part-d-independent");
  assert.deepEqual(
    state.entries.map(({ planId, ...entry }) => entry),
    plan.activities,
  );

  const changed = structuredClone(workouts);
  changed.id = "new-workout";
  changed.workouts[0].exercises[0].reps++;
  const withUpdatedWorkouts = applyActivityAction(
    state,
    { type: "importPart", part: changed },
    "2027-01-01",
  );
  assert.deepEqual(
    withUpdatedWorkouts.entries.map(({ planId, ...entry }) => entry),
    plan.activities,
  );
  assert.equal(withUpdatedWorkouts.entries[0].planId, "part-w-new-workout");
  assert.equal(
    planForDate(withUpdatedWorkouts, plan.start, "schedule").id,
    "part-s-independent",
  );
  assert.deepEqual(
    planForDate(withUpdatedWorkouts, plan.start, "diet").meals,
    plan.meals,
  );
});
