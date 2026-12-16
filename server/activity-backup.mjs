import { partSchema } from "./activity-parts.mjs";
import { z } from "zod";
import {
  planSchema,
  workoutSnapshotSchema,
  activitySchema,
} from "./activity-plan.mjs";
const date = z.iso.date();
const entry = activitySchema.extend({ planId: z.string().optional() });
export const cardioResultSchema = z
  .object({
    minutes: z.number().positive().max(1440),
    distance: z.number().positive().max(500),
  })
  .strict();
const result = z
  .object({
    exerciseId: z.string(),
    sets: z.number().int().positive(),
    reps: z.number().int().positive(),
    weight: z.number().min(0).nullable(),
    rating: z.number().int().min(1).max(5).optional(),
    savedAt: z.iso.datetime(),
    suggestion: z
      .object({
        kind: z.enum(["weight", "reps", "limit", "sets"]),
        value: z.number(),
        reason: z.string(),
      })
      .strict()
      .nullable()
      .optional(),
    suggestionWeek: date.optional(),
    decision: z.enum(["applied", "kept"]).optional(),
  })
  .strict();
const session = z
  .object({
    activityId: z.string(),
    date,
    activity: entry,
    results: z.array(result),
    status: z.enum(["started", "completed"]),
    distance: z.number().positive().optional(),
    completedAt: z.iso.datetime().optional(),
    plan: workoutSnapshotSchema.optional(),
    cardio: cardioResultSchema.optional(),
  })
  .strict();
const state = z
  .object({
    entries: z.array(entry),
    illness: z.array(date),
    scheduleHistory: z.array(
      z
        .object({ archivedAt: z.iso.datetime(), entries: z.array(entry) })
        .strict(),
    ),
    plans: z.array(planSchema),
    planRevisions: z
      .record(
        z.string(),
        z
          .object({
            from: date,
            kind: z.enum([
              "activity-plan",
              "activity-schedule",
              "activity-workouts",
              "activity-diet",
            ]),
          })
          .strict(),
      )
      .optional(),
    parts: z.array(partSchema).optional(),
    sessions: z.array(session).optional(),
    measurements: z
      .array(
        z
          .object({
            date,
            weight: z.number().positive().nullable(),
            fat: z.number().min(0).max(100).nullable(),
          })
          .strict(),
      )
      .optional(),
    notes: z.record(date, z.string()).optional(),
    steps: z
      .record(
        date,
        z
          .object({
            count: z.number().int().min(0).max(200000),
            receivedAt: z.iso.datetime(),
            source: z.literal("Apple Health"),
          })
          .strict(),
      )
      .optional(),
    shopping: z.record(z.string(), z.boolean()).optional(),
    supplements: z
      .object({
        creatine: z
          .string()
          .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
          .nullable(),
        protein: z
          .string()
          .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
          .nullable(),
      })
      .strict()
      .optional(),
    exerciseTargets: z
      .record(
        z.string(),
        z
          .object({
            weight: z.number().min(0).optional(),
            reps: z.number().int().positive().optional(),
            afterDate: date.optional(),
          })
          .strict(),
      )
      .optional(),
    updatedAt: z.iso.datetime().optional(),
  })
  .strict()
  .superRefine((s, ctx) => {
    const unique = (arr, fn, path) => {
      const seen = new Set();
      for (const x of arr) {
        const k = fn(x);
        if (seen.has(k))
          ctx.addIssue({
            code: "custom",
            path: [path],
            message: "Powtórzony identyfikator lub data.",
          });
        seen.add(k);
      }
    };
    unique(s.entries, (x) => x.id, "entries");
    unique(s.entries, (x) => x.date, "entries");
    unique(s.sessions ?? [], (x) => x.activityId, "sessions");
    unique(s.plans, (x) => x.id, "plans");
    unique(s.measurements ?? [], (x) => x.date, "measurements");
    unique(s.parts ?? [], (x) => `${x.kind}:${x.id}`, "parts");
    unique(s.illness, (x) => x, "illness");
    const plansById = new Map(s.plans.map((p) => [p.id, p]));
    for (const [planId, revision] of Object.entries(s.planRevisions ?? {})) {
      const plan = plansById.get(planId);
      if (!plan || plan.start > revision.from) {
        ctx.addIssue({
          code: "custom",
          path: ["planRevisions", planId],
          message: "Brak planu lub niepoprawna data wejścia w życie.",
        });
      }
    }
    s.entries.forEach((entry, index) => {
      if (entry.planId) {
        const plan = plansById.get(entry.planId);
        if (
          !plan ||
          (["gym", "home"].includes(entry.type) &&
            !plan.workouts.some((w) => w.id === entry.workoutId))
        )
          ctx.addIssue({
            code: "custom",
            path: ["entries", index, "planId"],
            message: "Brak wersji planu lub treningu.",
          });
      }
    });
    (s.sessions ?? []).forEach((session, index) => {
      unique(session.results, (x) => x.exerciseId, `sessions.${index}.results`);
      if (
        session.activity.id !== session.activityId ||
        session.activity.date !== session.date
      )
        ctx.addIssue({
          code: "custom",
          path: ["sessions", index],
          message: "Sesja nie odpowiada zapisanej aktywności.",
        });
      if (
        session.results.some(
          (result) =>
            !session.plan?.exercises.some((ex) => ex.id === result.exerciseId),
        )
      )
        ctx.addIssue({
          code: "custom",
          path: ["sessions", index, "results"],
          message: "Wynik nie odpowiada ćwiczeniu w zapisanym planie.",
        });
      if (
        (session.activity.type === "gym" &&
          session.results.some((r) => r.rating === undefined)) ||
        (session.activity.type !== "gym" &&
          session.results.some((r) => r.rating !== undefined))
      )
        ctx.addIssue({
          code: "custom",
          path: ["sessions", index, "results"],
          message: "Niepoprawna ocena dla rodzaju aktywności.",
        });
    });
  });
export const backupSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    kind: z.literal("activity-backup"),
    exportedAt: z.iso.datetime(),
    state,
  })
  .strict();
export const exportActivityBackup = (state) =>
  backupSchema.parse({
    schemaVersion: "1.0",
    kind: "activity-backup",
    exportedAt: new Date().toISOString(),
    state,
  });
