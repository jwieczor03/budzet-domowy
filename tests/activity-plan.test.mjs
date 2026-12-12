import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planSchema } from "../server/activity-plan.mjs";
import { applyActivityAction, emptyActivity } from "../server/activity.mjs";
const plan = JSON.parse(
  readFileSync(
    new URL("../docs/aktywnosc/formaty/przyklad-planu.json", import.meta.url),
  ),
);
test("przykładowy pakiet jest poprawny i ponowny import jest idempotentny", () => {
  const parsed = planSchema.parse(plan);
  const first = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan: parsed },
    "2027-01-01",
  );
  const second = applyActivityAction(
    first,
    { type: "importPlan", plan: parsed },
    "2027-01-01",
  );
  assert.deepEqual(first, second);
});
test("walidacja odrzuca złą referencję i dwie aktywności na dzień", () => {
  const changed = structuredClone(plan);
  changed.activities[0].workoutId = "brak";
  assert.equal(planSchema.safeParse(changed).success, false);
  const duplicate = structuredClone(plan);
  duplicate.activities.push({ ...duplicate.activities[0], id: "nowy" });
  assert.equal(planSchema.safeParse(duplicate).success, false);
});
test("zapis sesji zachowuje plan, ocenę i historię po imporcie nowego planu", () => {
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 8,
      weight: 20,
      rating: 1,
    },
    "2027-01-01",
  );
  const newer = structuredClone(plan);
  newer.id = "plan-nowy";
  newer.workouts[0].exercises[0].reps = 12;
  state = applyActivityAction(
    state,
    { type: "importPlan", plan: newer },
    "2027-01-01",
  );
  assert.equal(state.sessions[0].plan.exercises[0].reps, 10);
  assert.equal(state.sessions[0].results[0].rating, 1);
  assert.equal(state.entries[0].id, "silownia-1");
  state = applyActivityAction(
    state,
    { type: "complete", activityId: "silownia-1" },
    "2027-01-01",
  );
  assert.equal(state.sessions[0].status, "completed");
});
test("sugestia wymaga zatwierdzenia i nie zmienia zapisanego wyniku", () => {
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 10,
      weight: 20,
      rating: 4,
    },
    "2027-01-01",
  );
  assert.equal(state.sessions[0].results[0].suggestion.value, 22.5);
  assert.equal(state.exerciseTargets, undefined);
  state = applyActivityAction(
    state,
    {
      type: "suggestionDecision",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      apply: true,
    },
    "2027-01-01",
  );
  assert.equal(state.exerciseTargets.przysiad.weight, 22.5);
  assert.equal(state.sessions[0].results[0].weight, 20);
  assert.throws(() =>
    applyActivityAction(
      state,
      {
        type: "suggestionDecision",
        activityId: "silownia-1",
        exerciseId: "przysiad",
        apply: true,
      },
      "2027-01-01",
    ),
  );
});
test("import odrzuca nieistniejącą i podwójną godzinę zmiany czasu", () => {
  for (const day of ["2027-03-28", "2027-10-31"]) {
    const changed = structuredClone(plan);
    changed.start = day;
    changed.end = day;
    changed.activities[0].date = day;
    changed.activities[0].time = "02:30";
    changed.meals = [];
    changed.steps = [];
    changed.stages = [];
    assert.equal(planSchema.safeParse(changed).success, false);
  }
});
test("zatwierdzony cel dotyczy kolejnej sesji i nie zmienia celu bieżącej", () => {
  const p = structuredClone(plan);
  p.activities.push({
    ...p.activities[0],
    id: "silownia-2",
    date: "2027-01-05",
  });
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan: p },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 10,
      weight: 20,
      rating: 4,
    },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "suggestionDecision",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      apply: true,
    },
    "2027-01-01",
  );
  assert.equal(state.sessions[0].plan.exercises[0].weight, 20);
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-2",
      exerciseId: "przysiad",
      sets: 3,
      reps: 10,
      weight: 22.5,
      rating: 3,
    },
    "2027-01-01",
  );
  assert.equal(state.sessions[1].plan.exercises[0].weight, 22.5);
  assert.equal(state.sessions[0].results[0].weight, 20);
});
test("zakończenie bez wyników zachowuje plan jako listę pominiętych ćwiczeń", () => {
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    { type: "complete", activityId: "silownia-1" },
    "2027-01-01",
  );
  assert.equal(state.sessions[0].plan.exercises[0].id, "przysiad");
  assert.deepEqual(state.sessions[0].results, []);
  assert.equal(state.sessions[0].status, "completed");
});
test("pełna kopia treningu z oceną przechodzi walidację i odtwarza historię", async () => {
  const { exportActivityBackup } =
    await import("../server/activity-backup.mjs");
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 10,
      weight: 20,
      rating: 3,
    },
    "2027-01-01",
  );
  const backup = exportActivityBackup(state);
  const restored = applyActivityAction(
    emptyActivity(),
    { type: "restoreBackup", backup },
    "2027-01-01",
  );
  assert.deepEqual(restored.sessions, state.sessions);
});
test("plan domowy nie wymaga parametrów progresji, a siłownia ich wymaga", () => {
  const p = structuredClone(plan);
  p.workouts[0].type = "home";
  p.activities[0].type = "home";
  const ex = p.workouts[0].exercises[0];
  delete ex.weight;
  delete ex.weightStep;
  delete ex.weightMax;
  delete ex.repsStep;
  delete ex.repsMax;
  assert.equal(planSchema.safeParse(p).success, true);
  p.workouts[0].type = "gym";
  p.activities[0].type = "gym";
  assert.equal(planSchema.safeParse(p).success, false);
});
test("zatwierdzona progresja siłowni nie zmienia celu treningu domowego", () => {
  const p = structuredClone(plan);
  const home = structuredClone(p.workouts[0]);
  home.id = "dom";
  home.type = "home";
  home.exercises[0].weight = null;
  p.workouts.push(home);
  p.activities.push({
    ...p.activities[0],
    id: "dom-1",
    date: "2027-01-05",
    type: "home",
    workoutId: "dom",
  });
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan: p },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 10,
      weight: 20,
      rating: 4,
    },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "suggestionDecision",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      apply: true,
    },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "dom-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 10,
      weight: null,
    },
    "2027-01-01",
  );
  assert.equal(state.sessions[1].plan.exercises[0].weight, null);
  assert.equal(state.sessions[1].results[0].rating, undefined);
});
test("ćwiczenie domowe bez oceny nie przerywa dwóch kolejnych ocen 1 na siłowni", () => {
  const p = structuredClone(plan);
  const home = structuredClone(p.workouts[0]);
  home.id = "dom";
  home.type = "home";
  home.exercises[0].weight = null;
  p.workouts.push(home);
  p.activities.push(
    {
      ...p.activities[0],
      id: "dom-1",
      date: "2027-01-05",
      type: "home",
      workoutId: "dom",
    },
    { ...p.activities[0], id: "silownia-2", date: "2027-01-06" },
  );
  let state = applyActivityAction(
    emptyActivity(),
    { type: "importPlan", plan: p },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 8,
      weight: 20,
      rating: 1,
    },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "dom-1",
      exerciseId: "przysiad",
      sets: 3,
      reps: 10,
      weight: null,
    },
    "2027-01-01",
  );
  state = applyActivityAction(
    state,
    {
      type: "exerciseResult",
      activityId: "silownia-2",
      exerciseId: "przysiad",
      sets: 3,
      reps: 8,
      weight: 20,
      rating: 1,
    },
    "2027-01-01",
  );
  assert.equal(state.sessions[2].results[0].suggestion.value, 17.5);
});
test("link filmu musi wskazywać konkretny film YouTube", () => {
  const p = structuredClone(plan);
  p.workouts[0].exercises[0].video =
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  assert.equal(planSchema.safeParse(p).success, true);
  p.workouts[0].exercises[0].video = "https://www.youtube.com/channel/example";
  assert.equal(planSchema.safeParse(p).success, false);
  p.workouts[0].exercises[0].video =
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ";
  assert.equal(planSchema.safeParse(p).success, false);
});

test("zaakceptowanie starszej sugestii nie cofa nowszego celu", () => {
  const importedPlan = structuredClone(plan);
  const first = importedPlan.activities[0];
  const later = { ...first, id: "nowszy-trening", date: importedPlan.end };
  importedPlan.activities.push(later);
  const exercise = importedPlan.workouts[0].exercises[0];
  const apply = (state, action) =>
    applyActivityAction(state, action, importedPlan.start);
  let state = apply(emptyActivity(), {
    type: "importPlan",
    plan: importedPlan,
  });
  for (const [activityId, rating] of [
    [first.id, 3],
    [later.id, 4],
  ]) {
    state = apply(state, {
      type: "exerciseResult",
      activityId,
      exerciseId: exercise.id,
      sets: exercise.sets,
      reps: exercise.reps,
      weight: exercise.weight,
      rating,
    });
    state = apply(state, { type: "complete", activityId });
  }
  const decision = { type: "suggestionDecision", exerciseId: exercise.id };
  state = apply(state, { ...decision, activityId: later.id, apply: true });
  const targets = structuredClone(state.exerciseTargets);
  assert.throws(
    () => apply(state, { ...decision, activityId: first.id, apply: true }),
    /Nowsza sesja ma już zatwierdzony cel/,
  );
  const kept = apply(state, {
    ...decision,
    activityId: first.id,
    apply: false,
  });
  assert.deepEqual(kept.exerciseTargets, targets);
  assert.equal(kept.sessions[0].results[0].decision, "kept");
});
