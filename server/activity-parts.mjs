import { z } from "zod";
import { planForDate } from "./activity-plan-revisions.mjs";
import {
  activitySchema,
  workoutSchema,
  recipeSchema,
  planSchema,
} from "./activity-plan.mjs";
const id = z.string().regex(/^[A-Za-z0-9_-]{1,60}$/),
  refId = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
  date = z.iso.date();
const envelope = {
  schemaVersion: z.literal("1.0"),
  id,
  generatedAt: z.iso.datetime(),
  timezone: z.literal("Europe/Warsaw"),
  start: date,
  end: date,
};
export const partSchema = z.discriminatedUnion("kind", [
  z
    .object({
      ...envelope,
      kind: z.literal("activity-schedule"),
      activities: z.array(activitySchema).max(1000),
      steps: z
        .array(
          z
            .object({ date, goal: z.number().int().min(0).max(100000) })
            .strict(),
        )
        .max(1000),
      stages: z
        .array(
          z
            .object({
              id,
              name: z.string().min(1).max(200),
              start: date,
              end: date,
            })
            .strict(),
        )
        .max(100),
    })
    .strict(),
  z
    .object({
      ...envelope,
      kind: z.literal("activity-workouts"),
      workouts: z.array(workoutSchema).max(100),
    })
    .strict(),
  z
    .object({
      ...envelope,
      kind: z.literal("activity-diet"),
      recipes: z.array(recipeSchema).max(500),
      meals: z
        .array(
          z
            .object({ date, type: z.string().min(1).max(80), recipeId: refId })
            .strict(),
        )
        .max(3000),
    })
    .strict(),
]);
export function combinePart(state, part) {
  const input = partSchema.parse(part);
  if (input.start > input.end) throw new Error("Niepoprawny zakres pliku.");
  const source = {
    schemaVersion: "1.0",
    kind: "activity-plan",
    id: `part-${input.kind === "activity-schedule" ? "s" : input.kind === "activity-workouts" ? "w" : "d"}-${input.id}`,
    generatedAt: input.generatedAt,
    timezone: input.timezone,
    start: input.start,
    end: input.end,
    activities: [],
    workouts: [],
    recipes: [],
    meals: [],
    steps: [],
    stages: [],
  };
  if (input.kind === "activity-diet") {
    return planSchema.parse({
      ...source,
      recipes: input.recipes,
      meals: input.meals,
    });
  }
  if (input.kind === "activity-schedule") {
    const workouts = new Map();
    for (const entry of input.activities) {
      if (!entry.workoutId) continue;
      const workout = planForDate(state, entry.date, "workouts")?.workouts.find(
        (item) => item.id === entry.workoutId,
      );
      if (!workout) continue;
      const previous = workouts.get(workout.id);
      if (
        previous &&
        previous !== workout &&
        JSON.stringify(previous) !== JSON.stringify(workout)
      ) {
        throw new Error(
          `Trening ${workout.id} ma różne wersje w tym zakresie. Zaimportuj harmonogram w osobnych zakresach albo użyj pełnego pakietu.`,
        );
      }
      workouts.set(workout.id, workout);
    }
    return planSchema.parse({
      ...source,
      activities: input.activities,
      workouts: [...workouts.values()],
      steps: input.steps,
      stages: input.stages,
    });
  }
  return planSchema.parse({ ...source, workouts: input.workouts });
}
