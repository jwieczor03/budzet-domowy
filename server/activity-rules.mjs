// Pure rules shared by the activity API and tests.
export function suggestion(result, previous, target) {
  if (!result || result.rating == null) return null;
  if (result.rating === 1) {
    if (previous?.rating !== 1 || target.weight == null) return null;
    return {
      kind: "weight",
      value: Math.max(0, target.weight - target.weightStep),
      reason: "Dwie kolejne oceny 1 dla tego ćwiczenia.",
    };
  }
  if (result.rating <= 3) {
    if (target.reps >= target.repsMax)
      return {
        kind: "limit",
        value: target.reps,
        reason: "Osiągnięto limit powtórzeń.",
      };
    return {
      kind: "reps",
      value: Math.min(target.repsMax, target.reps + target.repsStep),
      reason: "Ocena 2 lub 3: propozycja zwiększenia powtórzeń.",
    };
  }
  if (target.weight == null) return null;
  const value = Math.min(target.weightMax, target.weight + target.weightStep);
  return value === target.weight
    ? { kind: "limit", value, reason: "Osiągnięto limit ciężaru." }
    : {
        kind: "weight",
        value,
        reason: "Ocena 4 lub 5: propozycja zwiększenia ciężaru.",
      };
}
export function shoppingList(meals, start, end) {
  const totals = new Map();
  const names = new Map();
  for (const meal of meals) {
    if (meal.date < start || meal.date > end) continue;
    for (const ingredient of meal.ingredients) {
      if (
        names.has(ingredient.id) &&
        names.get(ingredient.id) !== ingredient.name
      )
        throw new Error("Niespójna nazwa składnika.");
      names.set(ingredient.id, ingredient.name);
      const key = JSON.stringify([ingredient.id, ingredient.unit]);
      const prior = totals.get(key);
      if (prior && prior.name !== ingredient.name)
        throw new Error("Niespójna nazwa składnika.");
      if (prior)
        prior.amount =
          (Math.round(prior.amount * 1000000) +
            Math.round(ingredient.amount * 1000000)) /
          1000000;
      else totals.set(key, { ...ingredient });
    }
  }
  return [...totals.values()];
}
export function effectiveExercise(exercise, override) {
  const next = { ...exercise };
  if (override?.reps !== undefined && override.reps <= exercise.repsMax)
    next.reps = override.reps;
  if (
    exercise.weight !== null &&
    override?.weight !== undefined &&
    override.weight <= exercise.weightMax
  )
    next.weight = override.weight;
  return next;
}
export function targetForDate(target, date) {
  return target?.afterDate && date <= target.afterDate ? undefined : target;
}
