import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gymExerciseForDate } from "../server/activity-rules.mjs";
import { exportActivityBackup } from "../server/activity-backup.mjs";
import { exportAnalysis } from "../server/activity-export.mjs";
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
test("sugestia jest dostępna od poniedziałku i wymaga decyzji na nowym treningu", () => {
  const p = structuredClone(plan);
  const first = p.activities[0];
  const later = {
    ...first,
    id: "silownia-nastepny-tydzien",
    date: "2027-01-11",
  };
  const sameWeek = {
    ...first,
    id: "silownia-ten-sam-tydzien",
    date: "2027-01-10",
  };
  p.end = later.date;
  p.activities.push(sameWeek, later);
  const exercise = p.workouts[0].exercises[0];
  const apply = (state, action) =>
    applyActivityAction(state, action, first.date);
  let state = apply(emptyActivity(), { type: "importPlan", plan: p });
  const result = {
    type: "exerciseResult",
    exerciseId: exercise.id,
    sets: 4,
    reps: 11,
    weight: 25,
    rating: 4,
  };
  state = apply(state, { ...result, activityId: first.id });
  const decide = {
    type: "suggestionDecision",
    exerciseId: exercise.id,
    apply: true,
  };
  for (const activityId of [first.id, sameWeek.id]) {
    assert.throws(() => apply(state, { ...decide, activityId }));
  }
  assert.equal(
    gymExerciseForDate(state, exercise, sameWeek.date).proposal,
    null,
  );
  const upcoming = gymExerciseForDate(state, exercise, later.date);
  assert.equal(upcoming.target.sets, 4);
  assert.equal(upcoming.target.reps, 11);
  assert.equal(upcoming.target.weight, 25);
  assert.equal(upcoming.proposal.kind, "sets");
  assert.equal(upcoming.proposal.value, 5);
  const afterGap = gymExerciseForDate(state, exercise, "2027-01-18");
  assert.equal(afterGap.source, undefined);
  assert.equal(afterGap.proposal, null);
  assert.equal(afterGap.target.sets, 4);
  const kept = apply(state, { ...decide, activityId: later.id, apply: false });
  assert.equal(gymExerciseForDate(kept, exercise, later.date).target.sets, 4);
  assert.equal(gymExerciseForDate(kept, exercise, later.date).proposal, null);

  state = apply(state, { ...decide, activityId: later.id });
  assert.throws(() => apply(state, { ...decide, activityId: later.id }));
  state = apply(state, {
    ...result,
    activityId: later.id,
    sets: 5,
    rating: 3,
  });
  assert.equal(state.sessions[1].plan.exercises[0].sets, 5);
  assert.equal(state.sessions[1].plan.exercises[0].reps, 11);
  assert.equal(state.sessions[0].plan.exercises[0].reps, 10);
  assert.equal(state.sessions[0].results[0].reps, 11);
  assert.equal(
    gymExerciseForDate(state, exercise, "2027-01-18").proposal,
    null,
  );
  assert.equal(
    gymExerciseForDate(state, exercise, "2027-01-18").target.sets,
    5,
  );
  const restored = apply(emptyActivity(), {
    type: "restoreBackup",
    backup: exportActivityBackup(state),
  });
  assert.deepEqual(restored.sessions, state.sessions);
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
test("trening domowy z tym samym ćwiczeniem nie zmienia podstawy progresji siłowni", () => {
  const p = structuredClone(plan);
  const first = p.activities[0];
  const gym = p.workouts[0];
  const exercise = gym.exercises[0];
  const home = structuredClone(gym);
  home.id = "dom";
  home.type = "home";
  home.exercises[0].weight = null;
  p.workouts.push(home);
  p.activities.push({
    ...first,
    id: "dom-1",
    date: "2027-01-05",
    type: "home",
    workoutId: home.id,
  });
  const apply = (state, action) =>
    applyActivityAction(state, action, first.date);
  let state = apply(emptyActivity(), { type: "importPlan", plan: p });
  const result = {
    type: "exerciseResult",
    exerciseId: exercise.id,
    sets: 3,
    reps: 10,
  };
  state = apply(state, {
    ...result,
    activityId: first.id,
    rating: 1,
    weight: 25,
  });
  state = apply(state, { ...result, activityId: "dom-1", weight: null });
  assert.equal(state.sessions[1].plan.exercises[0].weight, null);
  assert.equal(
    gymExerciseForDate(state, exercise, "2027-01-11").proposal.value,
    22.5,
  );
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

test("ciężar i cardio można uzupełnić po zakończeniu treningu z pustym celem ciężaru", () => {
  const p = structuredClone(plan);
  const first = p.activities[0];
  const later = {
    ...first,
    id: "silownia-nastepny-tydzien",
    date: "2027-01-11",
  };
  p.end = later.date;
  p.activities.push(later);
  const exercise = p.workouts[0].exercises[0];
  exercise.weight = null;
  delete exercise.weightStep;
  delete exercise.weightMax;
  const apply = (state, action) =>
    applyActivityAction(state, action, first.date);
  let state = apply(emptyActivity(), { type: "importPlan", plan: p });
  const result = {
    type: "exerciseResult",
    activityId: first.id,
    exerciseId: exercise.id,
    sets: 3,
    reps: 12,
    weight: null,
    rating: 5,
  };
  state = apply(state, result);
  state = apply(state, { type: "complete", activityId: first.id });
  state = apply(state, { ...result, weight: 17.5 });
  const cardio = { minutes: 12, distance: 0.8 };
  state = apply(state, { type: "cardioResult", activityId: first.id, cardio });
  assert.equal(state.sessions[0].status, "completed");
  assert.equal(state.sessions[0].results[0].weight, 17.5);
  assert.deepEqual(state.sessions[0].cardio, cardio);

  const upcoming = gymExerciseForDate(state, exercise, later.date);
  assert.equal(upcoming.target.weight, 17.5);
  assert.equal(upcoming.proposal.kind, "weight");
  assert.equal(upcoming.proposal.value, undefined);
  const nextCardio = { minutes: 15, distance: 1.1 };
  state = apply(state, {
    type: "complete",
    activityId: later.id,
    cardio: nextCardio,
  });
  assert.deepEqual(state.sessions[1].cardio, nextCardio);
  assert.equal(state.sessions[1].plan.exercises[0].weight, 17.5);
  assert.deepEqual(
    exportActivityBackup(state).state.sessions[0].cardio,
    cardio,
  );
  assert.deepEqual(
    exportAnalysis(state, first.date, p.end).actualSessions[1].cardio,
    nextCardio,
  );
});
