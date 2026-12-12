import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyActivity, applyActivityAction } from "../server/activity.mjs";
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
  assert.equal(s.plans.at(-1).workouts.length, 1);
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
  const { partSchema, combinePart } =
    await import("../server/activity-parts.mjs");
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
  const merged = combinePart(state, part);
  assert.equal(merged.stages[0].start, "2027-01-05");
  assert.equal(merged.stages[0].end, "2027-01-06");
});
