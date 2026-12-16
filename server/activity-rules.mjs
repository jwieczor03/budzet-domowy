// Pure rules shared by the activity API and tests.
export function suggestion(result, target) {
  if (result.rating === 4) {
    if (target.sets >= 100)
      return {
        kind: "limit",
        value: target.sets,
        reason: "Osiągnięto limit serii.",
      };
    return {
      kind: "sets",
      value: target.sets + 1,
      reason: "Ocena 4. Dodaj jedną serię.",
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
  if (override?.sets !== undefined && override.sets <= 100)
    next.sets = override.sets;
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

/** @param {{ sessions?: { date: string, results: { exerciseId: string, sets: number, reps: number, weight: number | null, rating?: number, suggestionWeek?: string, decision?: string, suggestion?: { kind: string, value: number } | null }[] }[], exerciseTargets?: Record<string, { weight?: number, reps?: number, afterDate?: string }> }} state */
export function gymExerciseForDate(state, exercise, date) {
  const week = weekStart(date);
  const previousMonday = new Date(`${week}T00:00:00Z`);
  previousMonday.setUTCDate(previousMonday.getUTCDate() - 7);
  const previousWeek = previousMonday.toISOString().slice(0, 10);
  let latest;
  for (const session of state.sessions ?? []) {
    if (session.date >= week || (latest && session.date <= latest.date))
      continue;
    const result = session.results.find(
      (r) => r.exerciseId === exercise.id && r.rating !== undefined,
    );
    if (result) latest = { date: session.date, result };
  }
  const source = latest?.date >= previousWeek ? latest : undefined;

  const legacy = state.exerciseTargets?.[exercise.id];
  if (
    legacy &&
    (!legacy.afterDate || legacy.afterDate < week) &&
    (!latest || legacy.afterDate >= latest.date)
  ) {
    return {
      target: effectiveExercise(exercise, legacy),
      source,
      proposal: null,
    };
  }
  if (!latest) return { target: exercise, source, proposal: null };

  const result = latest.result;
  const base = effectiveExercise(exercise, {
    sets: result.sets,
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
  return {
    target: base,
    source,
    proposal: source ? suggestion(result, base) : null,
  };
}
