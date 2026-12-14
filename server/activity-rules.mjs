// Pure rules shared by the activity API and tests.
export function suggestion(result, target) {
  if (result.rating === 4) {
    if (target.reps >= target.repsMax)
      return {
        kind: "limit",
        value: target.reps,
        reason: "Osiągnięto limit powtórzeń.",
      };
    return {
      kind: "reps",
      value: Math.min(target.repsMax, target.reps + target.repsStep),
      reason: "Ocena 4. Zwiększ liczbę powtórzeń.",
    };
  }
  if (result.rating !== 1 && result.rating !== 5) return null;
  const increase = result.rating === 5;
  if (!increase && target.weight === 0) return null;
  const reason = increase
    ? "Ocena 5. Zwiększ ciężar."
    : "Ocena 1. Zmniejsz ciężar.";
  if (target.weight === null || target.weightStep === undefined)
    return { kind: "weight", reason };
  const max = target.weightMax ?? 1000;
  if (increase && target.weight >= max)
    return {
      kind: "limit",
      value: target.weight,
      reason: "Osiągnięto limit ciężaru.",
    };
  const weight =
    target.weight + (increase ? target.weightStep : -target.weightStep);
  return {
    kind: "weight",
    value: Math.min(max, Math.max(0, Number(weight.toFixed(8)))),
    reason,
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
  if (
    override?.reps !== undefined &&
    override.reps <= (exercise.repsMax ?? 1000)
  )
    next.reps = override.reps;
  if (
    override?.weight !== undefined &&
    override.weight <= (exercise.weightMax ?? 1000)
  )
    next.weight = override.weight;
  return next;
}

export function weekStart(date) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** @param {{ sessions?: { date: string, results: { exerciseId: string, reps: number, weight: number | null, rating?: number, suggestionWeek?: string, decision?: string, suggestion?: { kind: string, value: number } | null }[] }[], exerciseTargets?: Record<string, { weight?: number, reps?: number, afterDate?: string }> }} state */
export function gymExerciseForDate(state, exercise, date) {
  const week = weekStart(date);
  let source;
  for (const session of state.sessions ?? []) {
    if (session.date >= week || (source && session.date <= source.date))
      continue;
    const result = session.results.find(
      (r) => r.exerciseId === exercise.id && r.rating !== undefined,
    );
    if (result) source = { date: session.date, result };
  }

  const legacy = state.exerciseTargets?.[exercise.id];
  if (
    legacy &&
    (!legacy.afterDate || legacy.afterDate < week) &&
    (!source || legacy.afterDate >= source.date)
  ) {
    return {
      target: effectiveExercise(exercise, legacy),
      source,
      proposal: null,
    };
  }
  if (!source) return { target: exercise, source, proposal: null };

  const result = source.result;
  const base = effectiveExercise(exercise, {
    reps: result.reps,
    weight: result.weight ?? undefined,
  });
  if (result.suggestionWeek && result.suggestionWeek <= week) {
    const approved = result.suggestion;
    const target =
      result.decision === "applied" && approved?.value !== undefined
        ? effectiveExercise(base, { [approved.kind]: approved.value })
        : base;
    return { target, source, proposal: null };
  }
  return { target: base, source, proposal: suggestion(result, base) };
}
