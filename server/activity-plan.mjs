import { isUnambiguousWarsaw } from "./warsaw-time.mjs";
import { z } from "zod";
const id = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
const date = z.iso.date();
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const youtubeSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const u = new URL(value);
      if (u.protocol !== "https:" || u.username || u.password || u.port)
        return false;
      if (
        ![
          "youtube.com",
          "www.youtube.com",
          "youtu.be",
          "m.youtube.com",
        ].includes(u.hostname)
      )
        return false;
      const match =
        u.hostname === "youtu.be"
          ? u.pathname.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1]
          : u.pathname === "/watch"
            ? u.searchParams.get("v")
            : u.pathname.match(
                /^\/(?:shorts|embed)\/([A-Za-z0-9_-]{11})\/?$/,
              )?.[1];
      return typeof match === "string" && /^[A-Za-z0-9_-]{11}$/.test(match);
    } catch {
      return false;
    }
  }, "Podaj prawidłowy adres filmu YouTube HTTPS");
const ingredient = z
  .object({
    id,
    name: z.string().min(1).max(200),
    amount: z
      .number()
      .positive()
      .max(100000)
      .refine(
        (n) => Math.abs(n * 1000000 - Math.round(n * 1000000)) < 0.00001,
        "Maksymalnie 6 miejsc po przecinku",
      ),
    unit: z.string().min(1).max(20),
  })
  .strict();
const exercise = z
  .object({
    id,
    name: z.string().min(1).max(200),
    instruction: z.string().max(4000),
    video: youtubeSchema.optional(),
    image: z
      .string()
      .url()
      .refine((value) => {
        try {
          return new URL(value).protocol === "https:";
        } catch {
          return false;
        }
      }, "Obraz musi mieć adres HTTPS")
      .optional(),
    sets: z.number().int().min(1).max(100),
    reps: z.number().int().min(1).max(1000),
    weight: z.number().min(0).max(1000).nullable().default(null),
    weightStep: z.number().positive().max(100).optional(),
    weightMax: z.number().min(0).max(1000).optional(),
    repsStep: z.number().int().positive().max(100).optional(),
    repsMax: z.number().int().positive().max(1000).optional(),
    dumbbell: z.boolean().default(false),
  })
  .strict()
  .refine(
    (e) =>
      (e.repsMax === undefined || e.reps <= e.repsMax) &&
      (e.weight === null ||
        e.weightMax === undefined ||
        e.weight <= e.weightMax),
    "Cel przekracza limit",
  );
export const workoutSnapshotSchema = z
  .object({
    id,
    name: z.string().min(1).max(200),
    type: z.enum(["gym", "home"]),
    exercises: z.array(exercise).min(1).max(100),
  })
  .strict();
export const workoutSchema = workoutSnapshotSchema.superRefine(
  (workout, ctx) => {
    if (workout.type === "gym")
      workout.exercises.forEach((exercise, i) => {
        if (
          exercise.repsStep === undefined ||
          exercise.repsMax === undefined ||
          (exercise.weight !== null &&
            (exercise.weightStep === undefined ||
              exercise.weightMax === undefined))
        )
          ctx.addIssue({
            code: "custom",
            path: ["exercises", i],
            message:
              "Trening na siłowni wymaga parametrów progresji i limitów.",
          });
      });
  },
);
export const recipeSchema = z
  .object({
    id,
    name: z.string().min(1).max(200),
    ingredients: z.array(ingredient).min(1).max(100),
    instructions: z.string().min(1).max(10000),
    kcal: z.number().int().nonnegative().max(10000).optional(),
  })
  .strict();
export const activitySchema = z
  .object({
    id,
    date,
    time,
    duration: z.number().int().min(1).max(1440),
    title: z.string().min(1).max(200),
    type: z.enum(["gym", "home", "stretch", "walk"]),
    workoutId: id.optional(),
    video: youtubeSchema.optional(),
  })
  .strict();
export const planSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    kind: z.literal("activity-plan"),
    id,
    generatedAt: z.iso.datetime(),
    timezone: z.literal("Europe/Warsaw"),
    start: date,
    end: date,
    activities: z.array(activitySchema).max(1000),
    workouts: z.array(workoutSchema).max(100),
    recipes: z.array(recipeSchema).max(500),
    meals: z
      .array(
        z
          .object({ date, type: z.string().min(1).max(80), recipeId: id })
          .strict(),
      )
      .max(3000),
    steps: z
      .array(
        z.object({ date, goal: z.number().int().min(0).max(100000) }).strict(),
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
  .strict()
  .superRefine((p, ctx) => {
    const err = (path, message) =>
      ctx.addIssue({ code: "custom", path, message });
    if (p.end < p.start) err(["end"], "Koniec poprzedza początek");
    const unique = (arr, key, path) => {
      const seen = new Set();
      arr.forEach((v, i) => {
        const k = key(v);
        if (seen.has(k)) err([path, i], "Powtórzony identyfikator lub data");
        seen.add(k);
      });
    };
    unique(p.activities, (x) => x.id, "activities");
    unique(p.activities, (x) => x.date, "activities");
    unique(p.workouts, (x) => x.id, "workouts");
    unique(p.recipes, (x) => x.id, "recipes");
    unique(p.steps, (x) => x.date, "steps");
    unique(p.stages, (x) => x.id, "stages");
    const workouts = new Map(p.workouts.map((w) => [w.id, w])),
      recipes = new Set(p.recipes.map((r) => r.id));
    p.workouts.forEach((w, i) =>
      unique(w.exercises, (x) => x.id, `workouts.${i}.exercises`),
    );
    p.activities.forEach((a, i) => {
      if (!isUnambiguousWarsaw(a.date, a.time))
        err(
          ["activities", i, "time"],
          "Godzina jest niejednoznaczna lub nie istnieje przy zmianie czasu.",
        );
      if (a.date < p.start || a.date > p.end)
        err(["activities", i, "date"], "Data poza zakresem");
      if (a.type === "gym" || a.type === "home") {
        if (!a.workoutId || workouts.get(a.workoutId)?.type !== a.type)
          err(["activities", i, "workoutId"], "Brak pasującego treningu");
      }
    });
    const ingredientNames = new Map();
    p.recipes.forEach((recipe, i) =>
      recipe.ingredients.forEach((ingredient, j) => {
        const previous = ingredientNames.get(ingredient.id);
        if (previous && previous !== ingredient.name)
          err(
            ["recipes", i, "ingredients", j, "name"],
            "Ten sam identyfikator składnika ma różne nazwy.",
          );
        else ingredientNames.set(ingredient.id, ingredient.name);
      }),
    );
    p.meals.forEach((m, i) => {
      if (!recipes.has(m.recipeId))
        err(["meals", i, "recipeId"], "Nieznany przepis");
      if (m.date < p.start || m.date > p.end)
        err(["meals", i, "date"], "Data poza zakresem");
    });
    p.steps.forEach((s, i) => {
      if (s.date < p.start || s.date > p.end)
        err(["steps", i, "date"], "Data poza zakresem");
    });
    const sortedStages = [...p.stages].sort((a, b) =>
      a.start.localeCompare(b.start),
    );
    for (let i = 1; i < sortedStages.length; i++)
      if (sortedStages[i].start <= sortedStages[i - 1].end)
        err(["stages"], "Zakresy etapów nakładają się.");
    p.stages.forEach((s, i) => {
      if (s.start < p.start || s.end > p.end || s.start > s.end)
        err(["stages", i], "Niepoprawny zakres etapu");
    });
  });
