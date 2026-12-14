import { cardioResultSchema } from "./activity-backup.mjs";
import { z } from "zod";
import { planSchema } from "./activity-plan.mjs";
import { effectivePlanRanges } from "./activity-plan-revisions.mjs";
const date = z.iso.date();
const exerciseResult = z
  .object({
    exerciseId: z.string(),
    sets: z.number(),
    reps: z.number(),
    weight: z.number().nullable(),
    rating: z.number().optional(),
    savedAt: z.string(),
    suggestion: z.unknown().optional(),
    suggestionWeek: date.optional(),
    decision: z.string().optional(),
  })
  .strict();
const session = z
  .object({
    activityId: z.string(),
    date,
    status: z.enum(["started", "completed"]),
    results: z.array(exerciseResult),
    exerciseOutcomes: z.array(
      z
        .object({
          exerciseId: z.string(),
          status: z.enum(["recorded", "skipped", "not_recorded"]),
          planned: z
            .object({
              sets: z.number(),
              reps: z.number(),
              weight: z.number().nullable(),
            })
            .strict(),
          actual: z.unknown().nullable(),
        })
        .strict(),
    ),
    activity: z.unknown(),
    plan: z.unknown().optional(),
    distance: z.number().optional(),
    cardio: cardioResultSchema.optional(),
    completedAt: z.string().optional(),
  })
  .strict();
export const analysisSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    kind: z.literal("activity-analysis"),
    exportedAt: z.iso.datetime(),
    timezone: z.literal("Europe/Warsaw"),
    range: z.object({ from: date, to: date }).strict(),
    plans: z.array(planSchema),
    effectivePlanRanges: z
      .array(
        z
          .object({
            planId: z.string(),
            section: z.enum(["schedule", "workouts", "diet"]),
            from: date,
            to: date,
          })
          .strict(),
      )
      .optional(),
    lastExerciseResultsBeforeRange: z
      .array(
        z
          .object({
            date,
            activityId: z.string(),
            activityType: z.enum(["gym", "home"]).optional(),
            result: exerciseResult,
          })
          .strict(),
      )
      .optional(),
    plannedActivities: z.array(z.unknown()),
    actualSessions: z.array(session),
    illness: z.array(date),
    measurements: z.array(
      z
        .object({
          date,
          weight: z.number().nullable(),
          fat: z.number().nullable(),
        })
        .strict(),
    ),
    steps: z.record(
      z.string(),
      z
        .object({
          count: z.number(),
          receivedAt: z.string(),
          source: z.string(),
        })
        .strict(),
    ),
    nutritionNotes: z.record(z.string(), z.string()),
  })
  .strict();
function plansForExport(state, ranges, entries) {
  return (state.plans ?? []).flatMap((plan) => {
    const planRanges = ranges.filter((range) => range.planId === plan.id);
    const activities = entries
      .filter((entry) => entry.planId === plan.id)
      .map(({ planId, ...entry }) => entry);
    const activeDates = [
      ...planRanges.flatMap((range) => [range.from, range.to]),
      ...activities.map((entry) => entry.date),
    ].sort();
    if (!activeDates.length) return [];

    const isEffective = (section, date) =>
      planRanges.some(
        (range) =>
          range.section === section && range.from <= date && range.to >= date,
      );
    const meals = plan.meals.filter((meal) => isEffective("diet", meal.date));
    const recipeIds = new Set(meals.map((meal) => meal.recipeId));
    const workoutIds = new Set(activities.map((entry) => entry.workoutId));
    const hasWorkoutRange = planRanges.some(
      (range) => range.section === "workouts",
    );
    const scheduleRanges = planRanges.filter(
      (range) => range.section === "schedule",
    );
    const stages = plan.stages.flatMap((stage) => {
      const overlaps = scheduleRanges.filter(
        (range) => range.from <= stage.end && range.to >= stage.start,
      );
      if (!overlaps.length) return [];
      const start = overlaps[0].from;
      const end = overlaps.at(-1).to;
      return [
        {
          ...stage,
          start: stage.start < start ? start : stage.start,
          end: stage.end > end ? end : stage.end,
        },
      ];
    });
    return [
      {
        ...plan,
        start: activeDates[0],
        end: activeDates.at(-1),
        activities,
        workouts: hasWorkoutRange
          ? plan.workouts
          : plan.workouts.filter((workout) => workoutIds.has(workout.id)),
        recipes: plan.recipes.filter((recipe) => recipeIds.has(recipe.id)),
        meals,
        steps: plan.steps.filter((step) => isEffective("schedule", step.date)),
        stages,
      },
    ];
  });
}

function previousExerciseResults(sessions, from, exerciseIds) {
  const results = new Map();
  for (const session of sessions) {
    if (session.date >= from) continue;
    for (const result of session.results) {
      if (!exerciseIds.has(result.exerciseId)) continue;
      const previous = results.get(result.exerciseId);
      if (
        previous &&
        (previous.date > session.date ||
          (previous.date === session.date &&
            previous.result.savedAt >= result.savedAt))
      )
        continue;
      const activityType = session.activity?.type;
      results.set(result.exerciseId, {
        date: session.date,
        activityId: session.activityId,
        ...(activityType === "gym" || activityType === "home"
          ? { activityType }
          : {}),
        result,
      });
    }
  }
  return [...results.values()].sort((a, b) =>
    a.result.exerciseId.localeCompare(b.result.exerciseId),
  );
}

export function exportAnalysis(
  state,
  from,
  to,
  { includePreviousResults = false } = {},
) {
  if (!date.safeParse(from).success || !date.safeParse(to).success || from > to)
    throw new Error("Niepoprawny zakres dat.");
  const inRange = (value) => value >= from && value <= to;
  const plannedActivities = state.entries.filter((entry) =>
    inRange(entry.date),
  );
  const ranges = effectivePlanRanges(state, from, to);
  const plans = plansForExport(state, ranges, plannedActivities);
  const sessions = state.sessions ?? [];
  const actualSessions = sessions
    .filter((session) => inRange(session.date))
    .map((session) => ({
      ...session,
      exerciseOutcomes: (session.plan?.exercises ?? []).map((exercise) => {
        const actual =
          session.results.find((result) => result.exerciseId === exercise.id) ??
          null;
        return {
          exerciseId: exercise.id,
          status: actual
            ? "recorded"
            : session.status === "completed"
              ? "skipped"
              : "not_recorded",
          planned: {
            sets: exercise.sets,
            reps: exercise.reps,
            weight: exercise.weight,
          },
          actual,
        };
      }),
    }));
  const exerciseIds = new Set([
    ...plans.flatMap((plan) =>
      plan.workouts.flatMap((workout) =>
        workout.exercises.map((exercise) => exercise.id),
      ),
    ),
    ...actualSessions.flatMap((session) => [
      ...session.exerciseOutcomes.map((item) => item.exerciseId),
      ...session.results.map((result) => result.exerciseId),
    ]),
  ]);
  return analysisSchema.parse({
    schemaVersion: "1.0",
    kind: "activity-analysis",
    exportedAt: new Date().toISOString(),
    timezone: "Europe/Warsaw",
    range: { from, to },
    plans,
    effectivePlanRanges: ranges,
    ...(includePreviousResults
      ? {
          lastExerciseResultsBeforeRange: previousExerciseResults(
            sessions,
            from,
            exerciseIds,
          ),
        }
      : {}),
    plannedActivities,
    actualSessions,
    illness: state.illness.filter(inRange),
    measurements: (state.measurements ?? []).filter((item) =>
      inRange(item.date),
    ),
    steps: Object.fromEntries(
      Object.entries(state.steps ?? {}).filter(([day]) => inRange(day)),
    ),
    nutritionNotes: Object.fromEntries(
      Object.entries(state.notes ?? {}).filter(([day]) => inRange(day)),
    ),
  });
}
