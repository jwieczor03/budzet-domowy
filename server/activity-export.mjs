import { z } from "zod";
import { planSchema } from "./activity-plan.mjs";
const date = z.iso.date();
const session = z
  .object({
    activityId: z.string(),
    date,
    status: z.enum(["started", "completed"]),
    results: z.array(
      z
        .object({
          exerciseId: z.string(),
          sets: z.number(),
          reps: z.number(),
          weight: z.number().nullable(),
          rating: z.number().optional(),
          savedAt: z.string(),
          suggestion: z.unknown().optional(),
          decision: z.string().optional(),
        })
        .strict(),
    ),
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
export function exportAnalysis(state, from, to) {
  if (!date.safeParse(from).success || !date.safeParse(to).success || from > to)
    throw new Error("Niepoprawny zakres dat.");
  const inRange = (value) => value >= from && value <= to;
  return analysisSchema.parse({
    schemaVersion: "1.0",
    kind: "activity-analysis",
    exportedAt: new Date().toISOString(),
    timezone: "Europe/Warsaw",
    range: { from, to },
    plans: (state.plans ?? []).filter((p) => p.end >= from && p.start <= to),
    plannedActivities: state.entries.filter((x) => inRange(x.date)),
    actualSessions: (state.sessions ?? [])
      .filter((x) => inRange(x.date))
      .map((session) => ({
        ...session,
        exerciseOutcomes: (session.plan?.exercises ?? []).map((exercise) => {
          const actual =
            session.results.find((r) => r.exerciseId === exercise.id) ?? null;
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
      })),
    illness: state.illness.filter(inRange),
    measurements: (state.measurements ?? []).filter((x) => inRange(x.date)),
    steps: Object.fromEntries(
      Object.entries(state.steps ?? {}).filter(([d]) => inRange(d)),
    ),
    nutritionNotes: Object.fromEntries(
      Object.entries(state.notes ?? {}).filter(([d]) => inRange(d)),
    ),
  });
}
