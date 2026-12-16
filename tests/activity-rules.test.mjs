import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestion, shoppingList } from "../server/activity-rules.mjs";
const target = {
  sets: 3,
  reps: 12,
  repsMax: 15,
  repsStep: 2,
  weight: 20,
  weightMax: 25,
  weightStep: 2.5,
};
test("reguły progresji respektują oceny i limity", () => {
  assert.equal(suggestion({ rating: 1 }, target).value, 17.5);
  assert.equal(suggestion({ rating: 2 }, target), null);
  assert.equal(suggestion({ rating: 3 }, target), null);
  assert.deepEqual(suggestion({ rating: 4 }, target), {
    kind: "sets",
    value: 4,
    reason: "Ocena 4. Dodaj jedną serię.",
  });
  assert.equal(
    suggestion({ rating: 4 }, { ...target, sets: 100 }).kind,
    "limit",
  );
  assert.equal(suggestion({ rating: 5 }, target).value, 22.5);
  assert.equal(
    suggestion({ rating: 5 }, { ...target, weight: 25 }).kind,
    "limit",
  );
  assert.deepEqual(
    suggestion({ rating: 5 }, { ...target, weightStep: undefined }),
    {
      kind: "weight",
      reason: "Ocena 5. Zwiększ ciężar.",
    },
  );
});
test("zakupy sumują wyłącznie identyczny składnik i jednostkę", () => {
  const meals = [
    {
      date: "2026-12-13",
      ingredients: [{ id: "mleko", name: "Mleko", unit: "ml", amount: 200 }],
    },
    {
      date: "2026-12-14",
      ingredients: [
        { id: "mleko", name: "Mleko", unit: "ml", amount: 150 },
        { id: "mleko", name: "Mleko", unit: "l", amount: 1 },
      ],
    },
  ];
  assert.deepEqual(
    shoppingList(meals, "2026-12-13", "2026-12-19").map((x) => x.amount),
    [350, 1],
  );
});
test("ilości dziesiętne nie tworzą błędów zaokrąglenia", () => {
  const meals = [
    {
      date: "2027-01-03",
      ingredients: [
        { id: "m", name: "Mleko", unit: "l", amount: 0.1 },
        { id: "m", name: "Mleko", unit: "l", amount: 0.2 },
      ],
    },
  ];
  assert.equal(shoppingList(meals, "2027-01-03", "2027-01-09")[0].amount, 0.3);
});
test("nowy plan nie przekracza własnych limitów przez starszą sugestię", async () => {
  const { effectiveExercise } = await import("../server/activity-rules.mjs");
  const exercise = {
    ...target,
    weight: 10,
    weightMax: 15,
    reps: 8,
    repsMax: 10,
  };
  assert.equal(
    effectiveExercise(exercise, { weight: 20, reps: 12 }).weight,
    10,
  );
  assert.equal(effectiveExercise(exercise, { weight: 20, reps: 12 }).reps, 8);
});
