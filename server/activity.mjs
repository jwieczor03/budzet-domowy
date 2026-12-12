import { partSchema, combinePart } from "./activity-parts.mjs";
import { planForDate, revisionForPlan } from "./activity-plan-revisions.mjs";
import { backupSchema } from "./activity-backup.mjs";
import { isUnambiguousWarsaw } from "./warsaw-time.mjs";
import {
  suggestion,
  effectiveExercise,
  targetForDate,
} from "./activity-rules.mjs";
import { planSchema, youtubeSchema } from "./activity-plan.mjs";
import { z } from "zod";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(parsed.valueOf()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Niepoprawna data");
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const id = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
const entry = z
  .object({
    id,
    date,
    time,
    duration: z.number().int().min(1).max(1440),
    title: z.string().min(1).max(200),
    type: z.enum(["gym", "home", "stretch", "walk"]),
    workoutId: id.optional(),
  })
  .strict();
const action = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("importSchedule"),
      entries: z.array(entry).max(1000),
    })
    .strict(),
  z.object({ type: z.literal("importPlan"), plan: planSchema }).strict(),
  z.object({ type: z.literal("importPart"), part: partSchema }).strict(),
  z.object({ type: z.literal("restoreBackup"), backup: backupSchema }).strict(),
  z
    .object({
      type: z.literal("swap"),
      first: date,
      second: date,
      firstTime: time.optional(),
      secondTime: time.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("illness"),
      from: date,
      to: date,
      skipped: z.boolean(),
    })
    .strict(),
  z.object({ type: z.literal("time"), id, time }).strict(),
  z
    .object({
      type: z.literal("stretchVideo"),
      id,
      video: youtubeSchema.nullable(),
    })
    .strict(),
  z
    .object({
      type: z.literal("supplements"),
      creatine: time.nullable(),
      protein: time.nullable(),
    })
    .strict(),
  z
    .object({
      type: z.literal("shopping"),
      week: date,
      ingredientId: id,
      unit: z.string().min(1).max(20),
      checked: z.boolean(),
    })
    .strict(),
  z
    .object({
      type: z.literal("suggestionDecision"),
      activityId: id,
      exerciseId: id,
      apply: z.boolean(),
    })
    .strict(),
  z
    .object({
      type: z.literal("measurement"),
      date,
      weight: z.number().positive().max(500).nullable(),
      fat: z.number().min(0).max(100).nullable(),
    })
    .strict()
    .refine(
      (v) => v.weight !== null || v.fat !== null,
      "Podaj przynajmniej jeden pomiar",
    ),
  z
    .object({ type: z.literal("note"), date, text: z.string().max(10000) })
    .strict(),
  z
    .object({
      type: z.literal("steps"),
      date,
      count: z.number().int().min(0).max(200000),
    })
    .strict(),
  z
    .object({
      type: z.literal("complete"),
      activityId: id,
      distance: z.number().positive().max(500).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("exerciseResult"),
      activityId: id,
      exerciseId: id,
      sets: z.number().int().positive().max(100),
      reps: z.number().int().positive().max(1000),
      weight: z.number().min(0).max(1000).nullable(),
      rating: z.number().int().min(1).max(5).optional(),
    })
    .strict(),
]);
export const emptyActivity = () => ({
  entries: [],
  illness: [],
  scheduleHistory: [],
  plans: [],
});
function storePlan(state, plan, today, kind) {
  state.plans ??= [];
  const prior = state.plans.find((item) => item.id === plan.id);
  if (prior) {
    if (
      revisionForPlan(state, prior).kind !== kind ||
      JSON.stringify(prior) !== JSON.stringify(plan)
    )
      throw new Error(
        "Identyfikator planu został już użyty dla innych danych.",
      );
    return false;
  }

  const from = plan.start > today ? plan.start : today;
  if (kind !== "activity-diet") {
    const protectedIds = new Set(
      (state.sessions ?? []).map((session) => session.activityId),
    );
    const canUpdate = (entry) =>
      entry.date >= from &&
      entry.date <= plan.end &&
      !protectedIds.has(entry.id);
    if (kind === "activity-workouts") {
      const workouts = new Map(
        plan.workouts.map((workout) => [workout.id, workout]),
      );
      state.entries = state.entries.map((entry) => {
        if (
          !canUpdate(entry) ||
          (entry.type !== "gym" && entry.type !== "home")
        )
          return entry;
        if (workouts.get(entry.workoutId)?.type !== entry.type)
          throw new Error(
            `Brak pasującego treningu ${entry.workoutId ?? ""} dla dnia ${entry.date}.`,
          );
        return { ...entry, planId: plan.id };
      });
    } else {
      const retained = state.entries.filter((entry) => !canUpdate(entry));
      const retainedDays = new Set(retained.map((entry) => entry.date));
      const retainedIds = new Set(retained.map((entry) => entry.id));
      const incoming = plan.activities.filter(
        (entry) => entry.date >= from && !retainedDays.has(entry.date),
      );
      if (incoming.some((entry) => retainedIds.has(entry.id)))
        throw new Error(
          "Identyfikator aktywności jest już używany w historii.",
        );
      const replaced = state.entries.filter(canUpdate);
      if (from <= plan.end) {
        state.scheduleHistory.push({
          archivedAt: new Date().toISOString(),
          entries: replaced,
        });
      }
      state.entries = [
        ...retained,
        ...incoming.map((entry) => ({ ...entry, planId: plan.id })),
      ];
    }
  }

  state.plans.push(plan);
  state.planRevisions = { ...state.planRevisions, [plan.id]: { from, kind } };
  return true;
}

function workoutForEntry(state, entry) {
  const plan = entry.planId
    ? state.plans?.find((item) => item.id === entry.planId)
    : planForDate(state, entry.date, "workouts");
  return plan?.workouts.find((workout) => workout.id === entry.workoutId);
}

export function applyActivityAction(state, value, today) {
  const input = action.parse(value);
  const next = structuredClone(state);
  if (input.type === "importPart") {
    const part = input.part;
    const existing = (next.parts ?? []).find(
      (item) => item.kind === part.kind && item.id === part.id,
    );
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(part))
        throw new Error(
          "Identyfikator pliku został już użyty dla innych danych.",
        );
      return next;
    }
    const plan = combinePart(state, part);
    if (storePlan(next, plan, today, part.kind)) {
      next.parts ??= [];
      next.parts.push(part);
    } else {
      throw new Error("Identyfikator planu jest już zajęty przez inny import.");
    }
  } else if (input.type === "restoreBackup") {
    const restored = structuredClone(input.backup.state);
    restored.updatedAt = new Date().toISOString();
    return restored;
  } else if (input.type === "importPlan") {
    if (!storePlan(next, input.plan, today, "activity-plan")) return next;
  } else if (input.type === "importSchedule") {
    const dates = new Set(),
      ids = new Set();
    for (const e of input.entries) {
      if (dates.has(e.date) || ids.has(e.id))
        throw new Error("Powtórzona data lub identyfikator aktywności.");
      dates.add(e.date);
      ids.add(e.id);
    }
    const protectedIds = new Set(
      (next.sessions ?? []).map((s) => s.activityId),
    );
    const previous = next.entries.filter(
      (e) => e.date >= today && !protectedIds.has(e.id),
    );
    next.scheduleHistory.push({
      archivedAt: new Date().toISOString(),
      entries: previous,
    });
    const retained = next.entries.filter(
      (e) => e.date < today || protectedIds.has(e.id),
    );
    const used = new Set(retained.map((e) => e.id));
    const usedDates = new Set(retained.map((e) => e.date));
    const incoming = input.entries.filter(
      (e) => e.date >= today && !usedDates.has(e.date),
    );
    if (incoming.some((e) => used.has(e.id)))
      throw new Error("Identyfikator jest już używany w historii.");
    next.entries = [...retained, ...incoming];
  } else if (input.type === "swap") {
    if (input.first === input.second) throw new Error("Wybierz dwa różne dni.");
    if (
      !next.entries.some(
        (e) => e.date === input.first || e.date === input.second,
      )
    )
      throw new Error("W wybranych dniach nie ma aktywności do zamiany.");
    const locked = new Set((next.sessions ?? []).map((s) => s.activityId));
    if (
      next.entries.some(
        (e) => [input.first, input.second].includes(e.date) && locked.has(e.id),
      )
    )
      throw new Error("Nie można zamienić rozpoczętej aktywności.");
    for (const e of next.entries) {
      if (e.date === input.first) {
        e.date = input.second;
        if (input.firstTime) e.time = input.firstTime;
      } else if (e.date === input.second) {
        e.date = input.first;
        if (input.secondTime) e.time = input.secondTime;
      }
    }
  } else if (input.type === "illness") {
    if (input.from > input.to)
      throw new Error("Koniec zakresu poprzedza początek.");
    const days = new Set(next.illness);
    const cursor = new Date(`${input.from}T00:00:00Z`);
    let count = 0;
    while (cursor.toISOString().slice(0, 10) <= input.to) {
      if (++count > 366) throw new Error("Zakres choroby jest za długi.");
      const day = cursor.toISOString().slice(0, 10);
      if (input.skipped) days.add(day);
      else days.delete(day);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    next.illness = [...days].sort();
  } else if (input.type === "stretchVideo") {
    const found = next.entries.find((e) => e.id === input.id);
    if (!found || found.type !== "stretch")
      throw new Error("Nie znaleziono rozciągania.");
    if (input.video === null) delete found.video;
    else found.video = input.video;
  } else if (input.type === "supplements") {
    if ([input.creatine, input.protein].some((t) => t?.startsWith("02:")))
      throw new Error(
        "Codzienna godzina 02:00–02:59 jest niejednoznaczna podczas zmiany czasu; wybierz inną.",
      );
    next.supplements = { creatine: input.creatine, protein: input.protein };
  } else if (input.type === "shopping") {
    next.shopping ??= {};
    next.shopping[
      JSON.stringify([input.week, input.ingredientId, input.unit])
    ] = input.checked;
  } else if (input.type === "suggestionDecision") {
    const session = (next.sessions ?? []).find(
      (s) => s.activityId === input.activityId,
    );
    const result = session?.results.find(
      (r) => r.exerciseId === input.exerciseId,
    );
    if (
      !result?.suggestion ||
      result.suggestion.kind === "limit" ||
      result.decision
    )
      throw new Error("Brak oczekującej sugestii.");
    if (
      input.apply &&
      (next.exerciseTargets?.[input.exerciseId]?.afterDate ?? "") > session.date
    ) {
      throw new Error(
        "Nowsza sesja ma już zatwierdzony cel dla tego ćwiczenia.",
      );
    }
    result.decision = input.apply ? "applied" : "kept";
    if (input.apply) {
      next.exerciseTargets ??= {};
      const current = session.plan?.exercises.find(
        (e) => e.id === input.exerciseId,
      );
      if (!current) throw new Error("Brak zapisanego celu ćwiczenia.");
      next.exerciseTargets[input.exerciseId] = {
        reps: current.reps,
        ...(current.weight === null ? {} : { weight: current.weight }),
        [result.suggestion.kind]: result.suggestion.value,
        afterDate: session.date,
      };
    }
  } else if (input.type === "measurement") {
    next.measurements ??= [];
    const previous = next.measurements.find((m) => m.date === input.date);
    next.measurements = next.measurements.filter((m) => m.date !== input.date);
    next.measurements.push({
      date: input.date,
      weight: input.weight ?? previous?.weight ?? null,
      fat: input.fat ?? previous?.fat ?? null,
    });
  } else if (input.type === "note") {
    next.notes ??= {};
    next.notes[input.date] = input.text;
  } else if (input.type === "steps") {
    next.steps ??= {};
    next.steps[input.date] = {
      count: input.count,
      receivedAt: new Date().toISOString(),
      source: "Apple Health",
    };
  } else if (input.type === "complete" || input.type === "exerciseResult") {
    next.sessions ??= [];
    const activity = next.entries.find((e) => e.id === input.activityId);
    if (!activity || next.illness.includes(activity.date))
      throw new Error("Nie znaleziono aktywnej aktywności.");
    let session = next.sessions.find((s) => s.activityId === input.activityId);
    if (!session) {
      session = {
        activityId: activity.id,
        date: activity.date,
        activity: structuredClone(activity),
        results: [],
        status: "started",
      };
      next.sessions.push(session);
    }
    if (session.status === "completed")
      throw new Error("Trening został już zakończony.");
    if (input.type === "complete") {
      if (
        !session.plan &&
        (activity.type === "gym" || activity.type === "home")
      ) {
        const workout = workoutForEntry(next, activity);
        if (!workout) throw new Error("Nie znaleziono planu treningu.");
        session.plan = {
          ...structuredClone(workout),
          exercises: workout.exercises.map((e) =>
            effectiveExercise(
              structuredClone(e),
              activity.type === "gym"
                ? targetForDate(next.exerciseTargets?.[e.id], activity.date)
                : undefined,
            ),
          ),
        };
      }
      if (activity.type === "walk" && input.distance === undefined)
        throw new Error("Podaj dystans spaceru.");
      if (activity.type !== "walk" && input.distance !== undefined)
        throw new Error("Dystans dotyczy spaceru.");
      session.distance = input.distance;
      session.status = "completed";
      session.completedAt = new Date().toISOString();
    } else {
      const workout = session.plan ?? workoutForEntry(next, activity);
      if (!workout?.exercises.some((e) => e.id === input.exerciseId))
        throw new Error("Nie znaleziono ćwiczenia w planie.");
      if (activity.type === "gym" && input.rating === undefined)
        throw new Error("Podaj ocenę ćwiczenia.");
      if (activity.type !== "gym" && input.rating !== undefined)
        throw new Error("Ocena dotyczy tylko siłowni.");
      session.plan ??= {
        ...structuredClone(workout),
        exercises: workout.exercises.map((e) => ({
          ...effectiveExercise(
            structuredClone(e),
            activity.type === "gym"
              ? targetForDate(next.exerciseTargets?.[e.id], activity.date)
              : undefined,
          ),
        })),
      };
      session.results = session.results.filter(
        (r) => r.exerciseId !== input.exerciseId,
      );
      const exercise = session.plan.exercises.find(
        (e) => e.id === input.exerciseId,
      );
      const previous = [...(next.sessions ?? [])]
        .filter(
          (s) => s.activityId !== input.activityId && s.date < activity.date,
        )
        .sort((a, b) => b.date.localeCompare(a.date))
        .flatMap((s) =>
          s.results.filter(
            (r) => r.exerciseId === input.exerciseId && r.rating !== undefined,
          ),
        )[0];
      const target = exercise;
      session.results.push({
        ...(activity.type === "gym"
          ? { suggestion: suggestion(input, previous, target) }
          : {}),
        exerciseId: input.exerciseId,
        sets: input.sets,
        reps: input.reps,
        weight: input.weight,
        rating: input.rating,
        savedAt: new Date().toISOString(),
      });
    }
  } else {
    const found = next.entries.find((e) => e.id === input.id);
    if (!found) throw new Error("Nie znaleziono aktywności.");
    if ((next.sessions ?? []).some((s) => s.activityId === found.id))
      throw new Error("Nie można zmienić rozpoczętej aktywności.");
    found.time = input.time;
  }
  if (next.entries.some((e) => !isUnambiguousWarsaw(e.date, e.time)))
    throw new Error(
      "Godzina jest niejednoznaczna lub nie istnieje przy zmianie czasu.",
    );
  next.updatedAt = new Date().toISOString();
  return next;
}
