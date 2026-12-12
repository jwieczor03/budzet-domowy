import { z } from "zod";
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
  const base = [...(state.plans ?? [])]
    .reverse()
    .find((p) => p.start <= input.start && p.end >= input.end);
  const dates = (x) => x.date >= input.start && x.date <= input.end;
  // For an independent workout or diet import, retain the current schedule including user edits.
  const current = (state.entries ?? [])
    .filter(dates)
    .map(({ planId, ...entry }) => entry);
  const source = {
    schemaVersion: "1.0",
    kind: "activity-plan",
    id: `part-${input.kind === "activity-schedule" ? "s" : input.kind === "activity-workouts" ? "w" : "d"}-${input.id}`,
    generatedAt: input.generatedAt,
    timezone: input.timezone,
    start: input.start,
    end: input.end,
    activities: input.kind === "activity-schedule" ? input.activities : current,
    workouts:
      input.kind === "activity-workouts"
        ? input.workouts
        : (base?.workouts ?? []),
    recipes:
      input.kind === "activity-diet" ? input.recipes : (base?.recipes ?? []),
    meals:
      input.kind === "activity-diet"
        ? input.meals
        : (base?.meals ?? []).filter(dates),
    steps:
      input.kind === "activity-schedule"
        ? input.steps
        : (base?.steps ?? []).filter(dates),
    stages:
      input.kind === "activity-schedule"
        ? input.stages
        : (base?.stages ?? [])
            .filter((s) => s.end >= input.start && s.start <= input.end)
            .map((s) => ({
              ...s,
              start: s.start < input.start ? input.start : s.start,
              end: s.end > input.end ? input.end : s.end,
            })),
  };
  return planSchema.parse(source);
}
