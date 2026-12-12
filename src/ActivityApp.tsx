import { useEffect, useState, useRef } from "react";
import {
  Activity,
  CalendarDays,
  Dumbbell,
  Utensils,
  ChartNoAxesColumn,
  Settings,
  ArrowLeft,
} from "lucide-react";
import "./activity.css";
import { planSchema } from "../server/activity-plan.mjs";
import { partSchema, combinePart } from "../server/activity-parts.mjs";
import { effectiveExercise, targetForDate } from "../server/activity-rules.mjs";
import { applyActivityAction } from "../server/activity.mjs";
import { exportAnalysis } from "../server/activity-export.mjs";
import {
  backupSchema,
  exportActivityBackup,
} from "../server/activity-backup.mjs";

type Entry = {
  id: string;
  date: string;
  time: string;
  title: string;
  type: "gym" | "home" | "walk" | "stretch";
  duration: number;
  workoutId?: string;
  planId?: string;
  video?: string;
};
type Exercise = {
  id: string;
  name: string;
  instruction: string;
  sets: number;
  reps: number;
  weight: number | null;
  dumbbell: boolean;
  repsMax?: number;
  weightMax?: number;
  video?: string;
  image?: string;
};
type Recipe = {
  id: string;
  name: string;
  instructions: string;
  ingredients: { id: string; name: string; amount: number; unit: string }[];
};
type Plan = {
  id: string;
  start: string;
  end: string;
  activities: Entry[];
  workouts: { id: string; name: string; exercises: Exercise[] }[];
  recipes: Recipe[];
  meals: { date: string; type: string; recipeId: string }[];
  steps: { date: string; goal: number }[];
  stages: { start: string; end: string; name: string }[];
};
type Result = {
  exerciseId: string;
  sets: number;
  reps: number;
  weight: number | null;
  rating?: number;
  savedAt: string;
  suggestion?: { kind: string; value: number; reason: string } | null;
  decision?: string;
};
type Session = {
  activityId: string;
  date: string;
  status: string;
  results: Result[];
  plan?: { exercises: Exercise[] };
  distance?: number;
};
type Data = {
  entries: Entry[];
  illness: string[];
  plans: Plan[];
  sessions?: Session[];
  measurements?: { date: string; weight: number | null; fat: number | null }[];
  notes?: Record<string, string>;
  shopping?: Record<string, boolean>;
  supplements?: { creatine: string | null; protein: string | null };
  exerciseTargets?: Record<
    string,
    { weight?: number; reps?: number; afterDate?: string }
  >;
  steps?: Record<string, { count: number; receivedAt: string }>;
};
type Snapshot = { revision: number; state: Data };
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const sections = [
  ["today", "Dzisiaj", Activity],
  ["plan", "Plan", CalendarDays],
  ["training", "Treningi", Dumbbell],
  ["diet", "Dieta", Utensils],
  ["progress", "Postępy", ChartNoAxesColumn],
] as const;
function planFor(state: Data, date: string) {
  return [...state.plans]
    .reverse()
    .find((p) => p.start <= date && p.end >= date);
}
function shiftDate(value: string, days: number) {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function monthsAgo(n: number) {
  const d = new Date(`${today()}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}
function summarizeChanges(state: Data, plan: Plan) {
  const locked = new Set((state.sessions ?? []).map((s) => s.activityId));
  const old = state.entries.filter(
    (e) =>
      e.date >= today() &&
      e.date >= plan.start &&
      e.date <= plan.end &&
      !locked.has(e.id),
  );
  const lockedDays = new Set(
    state.entries.filter((e) => locked.has(e.id)).map((e) => e.date),
  );
  const incoming = plan.activities.filter(
    (e) => e.date >= today() && !lockedDays.has(e.date),
  );
  const before = new Map(old.map((e) => [e.id, e])),
    after = new Map(incoming.map((e) => [e.id, e]));
  const added = incoming.filter((e) => !before.has(e.id)).length;
  const removed = old.filter((e) => !after.has(e.id)).length;
  const changed = incoming.filter((e) => {
    const original = before.get(e.id);
    return (
      original &&
      ["date", "time", "title", "type", "duration", "workoutId", "video"].some(
        (key) => original[key as keyof Entry] !== e[key as keyof Entry],
      )
    );
  }).length;
  return { added, removed, changed };
}
function number(value: FormDataEntryValue | null) {
  const text = String(value ?? "")
    .trim()
    .replace(",", ".");
  return text === "" ? null : Number(text);
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="act-modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button onClick={onClose}>Zamknij</button>
      </header>
      {children}
    </dialog>
  );
}
function youtubeId(link: string) {
  try {
    const u = new URL(link);
    const id =
      u.hostname === "youtu.be"
        ? u.pathname.split("/").filter(Boolean)[0]
        : (u.searchParams.get("v") ??
          u.pathname.split("/").filter(Boolean).at(-1));
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function MeasureChart({
  items,
  metric,
  label,
  unit,
  from,
}: {
  items: { date: string; weight: number | null; fat: number | null }[];
  metric: "weight" | "fat";
  label: string;
  unit: string;
  from: string;
}) {
  const all = items
    .filter((m) => m[metric] !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
  const points = all.filter((m) => m.date >= from);
  if (!points.length)
    return (
      <section className="act-card">
        <h2>{label}</h2>
        <p>Brak pomiarów w tym zakresie.</p>
      </section>
    );
  const vals = points.map((p) => p[metric] as number),
    min = Math.min(...vals),
    max = Math.max(...vals);
  const times = points.map((p) => Date.parse(`${p.date}T00:00:00Z`));
  const coords = vals
    .map(
      (v, i) =>
        `${points.length === 1 ? 150 : 20 + (260 * (times[i] - times[0])) / (times.at(-1)! - times[0])},${90 - ((v - min) / (max - min || 1)) * 70}`,
    )
    .join(" ");
  const last = vals.at(-1)!;
  const lastIndex = all.findIndex((m) => m.date === points.at(-1)?.date);
  const firstValue = all[0][metric] as number;
  const previousValue =
    lastIndex > 0 ? (all[lastIndex - 1][metric] as number) : null;
  return (
    <section className="act-card">
      <h2>{label}</h2>
      <p>
        {last} {metric === "fat" ? "%" : unit} · zmiana od pierwszego{" "}
        {(last - firstValue).toFixed(1)} {unit}
        {previousValue !== null
          ? ` · od poprzedniego ${(last - previousValue).toFixed(1)} ${unit}`
          : ""}
      </p>
      <svg
        viewBox="0 0 300 110"
        role="img"
        aria-label={`${label}, ${points.length} pomiarów`}
      >
        <polyline
          fill="none"
          stroke="#fb923c"
          strokeWidth="3"
          points={coords}
        />
        {coords.split(" ").map((point, i) => {
          const [cx, cy] = point.split(",");
          return <circle key={i} cx={cx} cy={cy} r="4" fill="#fb923c" />;
        })}
      </svg>
      <p>
        {points[0].date} — {points.at(-1)?.date}
      </p>
    </section>
  );
}
export default function ActivityApp() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [section, setSection] = useState(() => {
    const value = new URLSearchParams(location.search).get("activityView");
    return [...sections.map((s) => s[0]), "settings"].includes(value as never)
      ? value!
      : "today";
  });
  function navigateSection(value: string) {
    setSection(value);
    const url = new URL(location.href);
    url.searchParams.set("activityView", value);
    history.pushState(null, "", url);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const handle = () => {
      const value = new URLSearchParams(location.search).get("activityView");
      setSection(
        [...sections.map((s) => s[0]), "settings"].includes(value as never)
          ? value!
          : "today",
      );
    };
    window.addEventListener("popstate", handle);
    return () => window.removeEventListener("popstate", handle);
  }, []);
  const [selected, setSelected] = useState(today());
  const [swapDate, setSwapDate] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<React.ReactNode>(null);
  const [preview, setPreview] = useState<unknown>();
  const [previewPlan, setPreviewPlan] = useState<Plan>();
  const [mealDate, setMealDate] = useState(today());
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(
        localStorage.getItem("activity-note-drafts-v1") ?? "{}",
      );
    } catch {
      return {};
    }
  });
  const [calendarUrl, setCalendarUrl] = useState("");
  const [stepsUrl, setStepsUrl] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncBlocked, setSyncBlocked] = useState(false);
  const [onlineTick, setOnlineTick] = useState(0);
  const [range, setRange] = useState("all");
  const [exportPreset, setExportPreset] = useState("1");
  async function refresh() {
    const r = await fetch("/api/activity/state");
    const data = await r.json();
    if (!r.ok) throw Error(data.error || "Błąd odczytu");
    setSnapshot(data);
  }
  useEffect(() => {
    const queue = JSON.parse(
      localStorage.getItem("activity-pending-v1") ?? "[]",
    );
    const cached = localStorage.getItem("activity-snapshot-v1");
    if (queue.length && cached) {
      setSnapshot(JSON.parse(cached));
      setPendingCount(queue.length);
    } else refresh().catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (
      !snapshot ||
      !pendingCount ||
      syncing ||
      syncBlocked ||
      !navigator.onLine
    )
      return;
    async function sync() {
      setSyncing(true);
      try {
        const queue = JSON.parse(
          localStorage.getItem("activity-pending-v1") ?? "[]",
        );
        let last: Snapshot | undefined;
        while (queue.length) {
          const r = await fetch("/api/activity/actions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Activity-Request": "1",
            },
            body: JSON.stringify(queue[0]),
          });
          const data = await r.json();
          if (!r.ok) {
            if (r.status === 409) setSyncBlocked(true);
            throw Error(data.error || "Konflikt synchronizacji");
          }
          last = data;
          queue.shift();
          localStorage.setItem("activity-pending-v1", JSON.stringify(queue));
        }
        if (last) {
          setPendingCount(0);
          setSnapshot(last);
          localStorage.removeItem("activity-snapshot-v1");
          setError("");
          setStatus("Zsynchronizowano zapisane wyniki.");
        }
      } catch (e) {
        setError(
          `Oczekuje na synchronizację: ${(e as Error).message}. Dane lokalne zachowano.`,
        );
      } finally {
        setSyncing(false);
      }
    }
    void sync();
  }, [pendingCount, onlineTick, syncBlocked]);
  useEffect(() => {
    const onOnline = () => setOnlineTick((n) => n + 1);
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(onOnline, 30000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
    };
  }, []);
  async function save(action: Record<string, unknown>) {
    if (!snapshot || busy) return false;
    if (syncing) {
      setError("Trwa synchronizacja. Poczekaj na jej zakończenie.");
      return false;
    }
    setBusy(true);
    setError("");
    setStatus("");
    const body = {
      revision: snapshot.revision,
      operationId: crypto.randomUUID(),
      action,
    };
    const queue = JSON.parse(
      localStorage.getItem("activity-pending-v1") ?? "[]",
    );
    try {
      if (queue.length || !navigator.onLine)
        throw new TypeError("Brak połączenia");
      const r = await fetch("/api/activity/actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Activity-Request": "1",
        },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Błąd zapisu");
      setSnapshot(data);
      setStatus("Zapisano.");
      return true;
    } catch (e) {
      if (e instanceof TypeError && action.type === "exerciseResult") {
        try {
          const local = {
            revision: snapshot.revision + 1,
            state: applyActivityAction(snapshot.state, action, today()),
          };
          queue.push(body);
          localStorage.setItem("activity-snapshot-v1", JSON.stringify(local));
          localStorage.setItem("activity-pending-v1", JSON.stringify(queue));
          setSnapshot(local);
          setPendingCount(queue.length);
          setStatus("Zapisano lokalnie. Wynik oczekuje na synchronizację.");
          return true;
        } catch (localError) {
          setError((localError as Error).message);
          return false;
        }
      }
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const state = snapshot?.state;
  const entry = state?.entries.find((e) => e.date === selected);
  const plan = state && planFor(state, selected);
  const session = state?.sessions?.find((s) => s.activityId === entry?.id);
  const workout =
    session?.plan ??
    (entry?.planId
      ? state?.plans.find((p) => p.id === entry.planId)
      : plan
    )?.workouts.find((w) => w.id === entry?.workoutId);
  const sick = state?.illness.includes(selected);
  const currentPlan = state && planFor(state, mealDate);
  const dayObj = new Date(`${mealDate}T00:00:00Z`);
  dayObj.setUTCDate(dayObj.getUTCDate() - dayObj.getUTCDay());
  const weekStart = dayObj.toISOString().slice(0, 10);
  let shoppingError = "";
  const ingredientNames = new Map<string, string>();
  const shopping = new Map<
    string,
    { id: string; unit: string; name: string; amount: number }
  >();
  for (let i = 0; i < 7; i++) {
    const day = new Date(dayObj);
    day.setUTCDate(day.getUTCDate() + i);
    const date = day.toISOString().slice(0, 10);
    const p = planFor(state ?? { entries: [], illness: [], plans: [] }, date);
    for (const meal of p?.meals.filter((m) => m.date === date) ?? []) {
      const recipe = p?.recipes.find((r) => r.id === meal.recipeId);
      for (const ingredient of recipe?.ingredients ?? []) {
        const key = JSON.stringify([ingredient.id, ingredient.unit]);
        const item = shopping.get(key);
        if (
          ingredientNames.has(ingredient.id) &&
          ingredientNames.get(ingredient.id) !== ingredient.name
        )
          shoppingError =
            "Niespójne nazwy składnika o tym samym identyfikatorze w różnych planach.";
        ingredientNames.set(ingredient.id, ingredient.name);
        if (item)
          item.amount =
            (Math.round(item.amount * 1000000) +
              Math.round(ingredient.amount * 1000000)) /
            1000000;
        else shopping.set(key, { ...ingredient });
      }
    }
  }
  const videoModal = (link: string) => {
    const id = youtubeId(link);
    setModal(
      <Modal title="Instrukcja wideo" onClose={() => setModal(null)}>
        {id && (
          <iframe
            title="Film instruktażowy YouTube"
            src={`https://www.youtube-nocookie.com/embed/${id}`}
            allowFullScreen
          />
        )}
        <p>
          <a href={link} target="_blank" rel="noreferrer">
            Otwórz w YouTube
          </a>
        </p>
      </Modal>,
    );
  };
  const recipeModal = (recipe: Recipe) =>
    setModal(
      <Modal title={recipe.name} onClose={() => setModal(null)}>
        <h3>Składniki</h3>
        <ul>
          {recipe.ingredients.map((i, n) => (
            <li key={n}>
              {i.name} · {i.amount} {i.unit}
            </li>
          ))}
        </ul>
        <h3>Przygotowanie</h3>
        <p>{recipe.instructions}</p>
      </Modal>,
    );
  function exerciseForm(ex: Exercise) {
    const draftKey = `activity-exercise-draft-v1:${entry?.id}:${ex.id}`;
    let draft: Record<string, string> = {};
    try {
      draft = JSON.parse(localStorage.getItem(draftKey) ?? "{}");
    } catch {
      draft = {};
    }
    const prior = session?.results.find((r) => r.exerciseId === ex.id);
    const target = session?.plan
      ? ex
      : effectiveExercise(
          ex,
          entry?.type === "gym"
            ? targetForDate(state?.exerciseTargets?.[ex.id], selected)
            : undefined,
        );
    const last = [...(state?.sessions ?? [])]
      .filter((s) => s.activityId !== entry?.id && s.date < selected)
      .sort((a, b) => b.date.localeCompare(a.date))
      .flatMap((s) => s.results)
      .find((r) => r.exerciseId === ex.id);
    return (
      <form
        className="act-card"
        key={`${entry?.id}-${ex.id}`}
        onChange={(e) => {
          try {
            localStorage.setItem(
              draftKey,
              JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
            );
          } catch {
            setError("Nie udało się zapisać szkicu na urządzeniu.");
          }
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await save({
              type: "exerciseResult",
              activityId: entry!.id,
              exerciseId: ex.id,
              sets: number(f.get("sets")),
              reps: number(f.get("reps")),
              weight: number(f.get("weight")),
              ...(entry?.type === "gym"
                ? { rating: number(f.get("rating")) }
                : {}),
            })
          )
            localStorage.removeItem(draftKey);
        }}
      >
        <h3>{ex.name}</h3>
        {ex.image && (
          <img
            className="act-exercise-image"
            src={ex.image}
            alt={`Ilustracja: ${ex.name}`}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        )}
        <p>{ex.instruction}</p>
        <p>
          Cel: {target.sets} × {target.reps}
          {target.weight !== null ? ` × ${target.weight} kg` : ""}
        </p>
        {last && (
          <p>
            Poprzedni wynik: {last.sets} × {last.reps}
            {last.weight !== null ? ` × ${last.weight} kg` : ""}
          </p>
        )}
        {prior && (
          <p>
            Ten trening: {prior.sets} × {prior.reps}
            {prior.weight !== null ? ` × ${prior.weight} kg` : ""}
          </p>
        )}
        {ex.video && (
          <p>
            <button type="button" onClick={() => videoModal(ex.video!)}>
              Obejrzyj instrukcję
            </button>
          </p>
        )}
        <div className="act-fields">
          <label>
            Serie
            <input
              name="sets"
              inputMode="numeric"
              required
              defaultValue={draft.sets ?? prior?.sets ?? ex.sets}
            />
          </label>
          <label>
            Powtórzenia
            <input
              name="reps"
              inputMode="numeric"
              required
              defaultValue={draft.reps ?? prior?.reps ?? target.reps}
            />
          </label>
          {ex.weight !== null && (
            <label>
              Ciężar · kg{ex.dumbbell ? " jednej sztuki" : ""}
              <input
                name="weight"
                inputMode="decimal"
                required
                defaultValue={
                  draft.weight ?? prior?.weight ?? target.weight ?? ""
                }
              />
            </label>
          )}
        </div>
        {entry?.type === "gym" && (
          <fieldset className="act-rating">
            <legend>Ocena trudności</legend>
            <div>
              {[
                "Nie dałem rady",
                "Ciężko",
                "W sam raz",
                "Łatwo",
                "Bardzo łatwo",
              ].map((x, i) => (
                <label key={x}>
                  <input
                    type="radio"
                    name="rating"
                    value={i + 1}
                    required
                    defaultChecked={
                      draft.rating
                        ? Number(draft.rating) === i + 1
                        : prior?.rating === i + 1
                    }
                  />
                  <span>
                    <strong>{i + 1}</strong>
                    <small>{x}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <p>Wpisy robocze zapisują się na tym urządzeniu.</p>
        <button disabled={busy}>Zapisz wynik</button>
        {prior?.suggestion && (
          <div>
            <p>
              {prior.suggestion.reason} Cel: {prior.suggestion.value}{" "}
              {prior.suggestion.kind === "weight" ? "kg" : "powtórzeń"}
            </p>
            {!prior.decision && prior.suggestion.kind !== "limit" && (
              <div>
                <button
                  type="button"
                  onClick={() =>
                    save({
                      type: "suggestionDecision",
                      activityId: entry!.id,
                      exerciseId: ex.id,
                      apply: true,
                    })
                  }
                >
                  Zastosuj
                </button>{" "}
                <button
                  type="button"
                  onClick={() =>
                    save({
                      type: "suggestionDecision",
                      activityId: entry!.id,
                      exerciseId: ex.id,
                      apply: false,
                    })
                  }
                >
                  Zostaw
                </button>
              </div>
            )}
          </div>
        )}
      </form>
    );
  }
  return (
    <div className="act-root">
      <aside className="act-sidebar">
        <strong>AKTYWNOŚĆ</strong>
        {sections.map(([id, label, Icon]) => (
          <button
            key={id}
            aria-current={section === id ? "page" : undefined}
            onClick={() => navigateSection(id)}
          >
            <Icon aria-hidden="true" />
            {label}
          </button>
        ))}
        <button onClick={() => navigateSection("settings")}>
          <Settings /> Ustawienia
        </button>
        <a href="/">
          <ArrowLeft /> Wybór modułu
        </a>
      </aside>
      <main className="act-main">
        <header className="act-header">
          <div>
            <small>TWÓJ PLAN, TWOJE TEMPO</small>
            <h1>
              {sections.find((s) => s[0] === section)?.[1] ?? "Ustawienia"}
            </h1>
          </div>
          <button
            aria-label="Ustawienia"
            onClick={() => navigateSection("settings")}
          >
            <Settings />
          </button>
        </header>
        {status && <p role="status">{status}</p>}
        {error && (
          <p className="act-error" role="alert">
            {error}
          </p>
        )}
        {pendingCount > 0 && (
          <section className="act-card">
            <p>
              {syncing
                ? "Synchronizacja…"
                : `Oczekuje na synchronizację: ${pendingCount} zapisów.`}
            </p>
            {syncBlocked && (
              <button
                onClick={async () => {
                  try {
                    const response = await fetch("/api/activity/state");
                    const server: Snapshot = await response.json();
                    if (!response.ok)
                      throw Error("Nie udało się odczytać danych serwera.");
                    const queue: {
                      revision: number;
                      operationId: string;
                      action: Record<string, unknown>;
                    }[] = JSON.parse(
                      localStorage.getItem("activity-pending-v1") ?? "[]",
                    );
                    const description = queue
                      .map((q) => {
                        const current = server.state.sessions
                          ?.find((s) => s.activityId === q.action.activityId)
                          ?.results.find(
                            (r) => r.exerciseId === q.action.exerciseId,
                          );
                        return `${q.action.exerciseId}: lokalnie ${q.action.sets} × ${q.action.reps}, ${q.action.weight ?? "bez ciężaru"}; serwer ${current ? `${current.sets} × ${current.reps}, ${current.weight ?? "bez ciężaru"}` : "brak wyniku"}`;
                      })
                      .join("\n");
                    if (
                      !window.confirm(
                        `Dane na serwerze zmieniły się. Lokalne wyniki poniżej mogą zastąpić wynik tego samego ćwiczenia. Zastosować je do aktualnej wersji?\n${description}`,
                      )
                    )
                      return;
                    let candidate = server;
                    const rebased = queue.map((q) => {
                      const operation = {
                        revision: candidate.revision,
                        operationId: crypto.randomUUID(),
                        action: q.action,
                      };
                      candidate = {
                        revision: candidate.revision + 1,
                        state: applyActivityAction(
                          candidate.state,
                          q.action,
                          today(),
                        ),
                      };
                      return operation;
                    });
                    localStorage.setItem(
                      "activity-pending-v1",
                      JSON.stringify(rebased),
                    );
                    localStorage.setItem(
                      "activity-snapshot-v1",
                      JSON.stringify(candidate),
                    );
                    setSnapshot(candidate);
                    setPendingCount(rebased.length);
                    setSyncBlocked(false);
                    setOnlineTick((n) => n + 1);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Porównaj i rozwiąż konflikt
              </button>
            )}
          </section>
        )}
        {!state ? (
          <p>Ładowanie danych…</p>
        ) : (
          <>
            {(section === "today" ||
              section === "plan" ||
              section === "training") && (
              <label>
                Wybrany dzień
                <input
                  type="date"
                  value={selected}
                  onChange={(e) => {
                    if (e.target.value) setSelected(e.target.value);
                  }}
                />
              </label>
            )}
            {section === "today" && (
              <>
                <p>
                  {plan?.stages.find(
                    (s) => s.start <= selected && s.end >= selected,
                  )?.name ?? "Brak etapu planu"}
                </p>
                <section className="act-card act-highlight">
                  <small>AKTYWNOŚĆ DNIA</small>
                  <h2>
                    {sick
                      ? "Dzień choroby"
                      : (entry?.title ??
                        (plan ? "Dzień odpoczynku" : "Brak planu"))}
                  </h2>
                  {!entry && !plan && (
                    <button onClick={() => navigateSection("settings")}>
                      Zaimportuj plan
                    </button>
                  )}
                  {entry && !sick && (
                    <>
                      <p>
                        {entry.time} · {entry.duration} min
                      </p>
                      <button onClick={() => navigateSection("training")}>
                        Otwórz aktywność
                      </button>
                    </>
                  )}
                </section>
                <section className="act-card">
                  <h2>Kroki</h2>
                  <p>
                    {state.steps?.[selected]?.count ?? "Brak danych"} /{" "}
                    {plan?.steps.find((s) => s.date === selected)?.goal ?? "—"}
                  </p>
                  {state.steps?.[selected] &&
                    (plan?.steps.find((s) => s.date === selected)?.goal ?? 0) >
                      0 && (
                      <progress
                        aria-label="Postęp dziennego celu kroków"
                        value={Math.min(
                          state.steps[selected].count,
                          plan!.steps.find((s) => s.date === selected)!.goal,
                        )}
                        max={plan!.steps.find((s) => s.date === selected)!.goal}
                      />
                    )}
                  <small>
                    {state.steps?.[selected]?.receivedAt
                      ? `Ostatnia synchronizacja: ${state.steps[selected].receivedAt}`
                      : "Dane ze Zdrowia Apple nie zostały odebrane."}
                  </small>
                  <p>
                    {localStorage.getItem("activity-shortcut-name") && (
                      <a
                        href={`shortcuts://run-shortcut?name=${encodeURIComponent(localStorage.getItem("activity-shortcut-name") ?? "")}`}
                      >
                        Synchronizuj kroki
                      </a>
                    )}
                  </p>
                </section>
                <section className="act-card">
                  <h2>Jadłospis</h2>
                  {[
                    selected,
                    (() => {
                      const d = new Date(`${selected}T00:00:00Z`);
                      d.setUTCDate(d.getUTCDate() + 1);
                      return d.toISOString().slice(0, 10);
                    })(),
                  ].map((date, index) => {
                    const p = planFor(state, date);
                    return (
                      <div key={date}>
                        <h3>
                          {index === 0
                            ? selected === today()
                              ? "Dzisiaj"
                              : "Wybrany dzień"
                            : selected === today()
                              ? "Jutro"
                              : "Następny dzień"}{" "}
                          · {date}
                        </h3>
                        {p?.meals
                          .filter((m) => m.date === date)
                          .map((m, i) => {
                            const recipe = p.recipes.find(
                              (r) => r.id === m.recipeId,
                            );
                            return recipe ? (
                              <button
                                className="act-row"
                                key={i}
                                onClick={() => recipeModal(recipe)}
                              >
                                <span>{m.type}</span>
                                <strong>{recipe.name}</strong>
                              </button>
                            ) : null;
                          })}
                      </div>
                    );
                  })}
                  <button
                    onClick={() => {
                      setMealDate(selected);
                      navigateSection("diet");
                    }}
                  >
                    Otwórz dietę
                  </button>
                </section>
                <section className="act-card">
                  <h2>Przypomnienia</h2>
                  <p>
                    Kreatyna: {state.supplements?.creatine ?? "nie ustawiono"} ·
                    Białko: {state.supplements?.protein ?? "nie ustawiono"}
                  </p>
                  <small>
                    Przypomnienia wysyła Kalendarz Apple po skonfigurowaniu
                    subskrypcji.
                  </small>
                </section>
              </>
            )}
            {section === "plan" && (
              <>
                <section className="act-card">
                  <h2>Tydzień</h2>
                  <div className="act-week">
                    {Array.from({ length: 7 }, (_, i) => {
                      const d = new Date(`${selected}T00:00:00Z`);
                      d.setUTCDate(
                        d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + i,
                      );
                      const date = d.toISOString().slice(0, 10);
                      const item = state.entries.find((e) => e.date === date);
                      return (
                        <button
                          key={date}
                          aria-current={date === selected ? "date" : undefined}
                          onClick={() => setSelected(date)}
                        >
                          {date.slice(5)}
                          <small>
                            {state.illness.includes(date)
                              ? "Choroba"
                              : item
                                ? `${item.title} · ${item.time}`
                                : planFor(state, date)
                                  ? "Odpoczynek"
                                  : "Brak planu"}
                          </small>
                        </button>
                      );
                    })}
                  </div>
                </section>
                <section className="act-card">
                  <h2>
                    {entry?.title ?? (plan ? "Odpoczynek" : "Brak planu")}
                  </h2>
                  <p>
                    {sick
                      ? "Pominięto z powodu choroby"
                      : entry
                        ? `${entry.time} · ${entry.duration} min`
                        : ""}
                  </p>
                  {entry && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        await save({
                          type: "time",
                          id: entry.id,
                          time: f.get("time"),
                        });
                      }}
                    >
                      <label>
                        Godzina
                        <input
                          name="time"
                          type="time"
                          defaultValue={entry.time}
                          required
                        />
                      </label>
                      <button disabled={busy}>Zapisz godzinę</button>
                    </form>
                  )}
                </section>
                <form
                  className="act-card"
                  key={`${selected}-${swapDate}`}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    await save({
                      type: "swap",
                      first: selected,
                      second: swapDate,
                      ...(entry ? { firstTime: f.get("firstTime") } : {}),
                      ...(state.entries.find((x) => x.date === swapDate)
                        ? { secondTime: f.get("secondTime") }
                        : {}),
                    });
                  }}
                >
                  <h2>Zamień dni</h2>
                  <label>
                    Drugi dzień
                    <input
                      type="date"
                      value={swapDate}
                      onChange={(e) => setSwapDate(e.target.value)}
                      required
                    />
                  </label>
                  {swapDate && (
                    <>
                      <p>
                        {selected} → {swapDate}: {entry?.title ?? "Odpoczynek"}
                      </p>
                      {entry && (
                        <label>
                          Nowa godzina pierwszej aktywności
                          <input
                            type="time"
                            name="firstTime"
                            defaultValue={entry.time}
                            required
                          />
                        </label>
                      )}
                      <p>
                        {swapDate} → {selected}:{" "}
                        {state.entries.find((x) => x.date === swapDate)
                          ?.title ?? "Odpoczynek"}
                      </p>
                      {state.entries.find((x) => x.date === swapDate) && (
                        <label>
                          Nowa godzina drugiej aktywności
                          <input
                            type="time"
                            name="secondTime"
                            defaultValue={
                              state.entries.find((x) => x.date === swapDate)
                                ?.time
                            }
                            required
                          />
                        </label>
                      )}
                      <p>
                        Zmiany w Kalendarzu Apple mogą pojawić się z
                        opóźnieniem.
                      </p>
                      <button
                        disabled={
                          busy ||
                          (!entry &&
                            !state.entries.some((e) => e.date === swapDate))
                        }
                      >
                        Zatwierdź zamianę
                      </button>
                    </>
                  )}
                </form>
                <form
                  className="act-card"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    await save({
                      type: "illness",
                      from: f.get("from"),
                      to: f.get("to"),
                      skipped: f.get("skipped") === "yes",
                    });
                  }}
                >
                  <h2>Choroba</h2>
                  <p>
                    Aktywności zostaną pominięte bez przesuwania dalszego planu.
                  </p>
                  <div className="act-fields">
                    <label>
                      Od
                      <input type="date" name="from" defaultValue={selected} />
                    </label>
                    <label>
                      Do
                      <input type="date" name="to" defaultValue={selected} />
                    </label>
                  </div>
                  <label>
                    Zmiana
                    <select name="skipped">
                      <option value="yes">Oznacz chorobę</option>
                      <option value="no">Cofnij chorobę</option>
                    </select>
                  </label>
                  <button disabled={busy}>Zapisz</button>
                </form>
              </>
            )}
            {section === "training" && (
              <>
                {!entry || sick ? (
                  <p>Brak aktywnego treningu w tym dniu.</p>
                ) : (
                  <>
                    <section className="act-card">
                      <h2>{entry.title}</h2>
                      <p>
                        {entry.time} · {entry.duration} min ·{" "}
                        {session?.status === "completed"
                          ? "Wykonano"
                          : "Do wykonania"}
                      </p>
                      {entry.video && (
                        <button onClick={() => videoModal(entry.video!)}>
                          Obejrzyj film
                        </button>
                      )}
                      {entry.type === "stretch" && (
                        <form
                          key={entry.id}
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const link = String(
                              new FormData(e.currentTarget).get("video") ?? "",
                            ).trim();
                            await save({
                              type: "stretchVideo",
                              id: entry.id,
                              video: link || null,
                            });
                          }}
                        >
                          <label>
                            Link YouTube
                            <input
                              name="video"
                              type="url"
                              defaultValue={entry.video ?? ""}
                            />
                          </label>
                          <button disabled={busy}>Zapisz link</button>
                        </form>
                      )}
                    </section>
                    {session?.status !== "completed" &&
                      workout?.exercises.map(exerciseForm)}
                    {session?.status !== "completed" && (
                      <form
                        className="act-card"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          const distance = number(f.get("distance"));
                          if (
                            await save({
                              type: "complete",
                              activityId: entry.id,
                              ...(distance !== null ? { distance } : {}),
                            })
                          )
                            setModal(
                              <Modal
                                title="Zapisano"
                                onClose={() => setModal(null)}
                              >
                                <p>Aktywność została zakończona.</p>
                              </Modal>,
                            );
                        }}
                      >
                        {entry.type === "walk" && (
                          <label>
                            Dystans spaceru · km
                            <input
                              name="distance"
                              inputMode="decimal"
                              required
                            />
                          </label>
                        )}
                        <button disabled={busy}>Zakończ aktywność</button>
                      </form>
                    )}
                  </>
                )}
                <section className="act-card">
                  <h2>Historia treningów</h2>
                  {[...(state.sessions ?? [])]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((s) => (
                      <details key={s.activityId}>
                        <summary>
                          {s.date} ·{" "}
                          {s.status === "completed"
                            ? "Zakończono"
                            : "Rozpoczęto"}
                        </summary>
                        {s.plan?.exercises.map((ex) => {
                          const r = s.results.find(
                            (x) => x.exerciseId === ex.id,
                          );
                          return (
                            <p key={ex.id}>
                              {ex.name}:{" "}
                              {r
                                ? `${r.sets} × ${r.reps}${r.weight === null ? "" : ` × ${r.weight} kg`}${r.rating ? ` · ocena ${r.rating}` : ""}`
                                : "Pominięto"}
                            </p>
                          );
                        })}
                        {s.distance !== undefined && (
                          <p>Dystans: {s.distance} km</p>
                        )}
                        {s.results
                          .filter(
                            (r) =>
                              r.suggestion &&
                              !r.decision &&
                              r.suggestion.kind !== "limit",
                          )
                          .map((r) => (
                            <div key={r.exerciseId}>
                              <p>
                                {r.suggestion?.reason} Propozycja:{" "}
                                {r.suggestion?.value}
                              </p>
                              <button
                                onClick={() =>
                                  save({
                                    type: "suggestionDecision",
                                    activityId: s.activityId,
                                    exerciseId: r.exerciseId,
                                    apply: true,
                                  })
                                }
                              >
                                Zastosuj
                              </button>{" "}
                              <button
                                onClick={() =>
                                  save({
                                    type: "suggestionDecision",
                                    activityId: s.activityId,
                                    exerciseId: r.exerciseId,
                                    apply: false,
                                  })
                                }
                              >
                                Zostaw
                              </button>
                            </div>
                          ))}
                      </details>
                    ))}
                </section>
              </>
            )}
            {section === "diet" && (
              <>
                <label>
                  Data jadłospisu
                  <input
                    type="date"
                    value={mealDate}
                    onChange={(e) => {
                      if (e.target.value) setMealDate(e.target.value);
                    }}
                  />
                </label>
                <div>
                  <button onClick={() => setMealDate(today())}>Dzisiaj</button>{" "}
                  <button onClick={() => setMealDate(shiftDate(today(), 1))}>
                    Jutro
                  </button>
                </div>
                <section className="act-card">
                  <h2>Posiłki</h2>
                  {!currentPlan?.meals.some((m) => m.date === mealDate) && (
                    <p>Brak jadłospisu na ten dzień.</p>
                  )}
                  {currentPlan?.meals
                    .filter((m) => m.date === mealDate)
                    .map((m, i) => {
                      const recipe = currentPlan.recipes.find(
                        (r) => r.id === m.recipeId,
                      );
                      return recipe ? (
                        <button
                          className="act-row"
                          key={i}
                          onClick={() => recipeModal(recipe)}
                        >
                          <span>{m.type}</span>
                          <strong>{recipe.name}</strong>
                        </button>
                      ) : null;
                    }) ?? null}
                </section>
                <section className="act-card">
                  <h2>
                    Zakupy · {weekStart} – {shiftDate(weekStart, 6)}
                  </h2>
                  <p>Od niedzieli do soboty</p>
                  <div>
                    <button
                      onClick={() => setMealDate(shiftDate(mealDate, -7))}
                    >
                      Poprzedni tydzień
                    </button>{" "}
                    <button onClick={() => setMealDate(shiftDate(mealDate, 7))}>
                      Następny tydzień
                    </button>
                  </div>
                  {shoppingError && <p role="alert">{shoppingError}</p>}
                  {!shoppingError &&
                    [...shopping.values()].map((item) => (
                      <label key={JSON.stringify([item.id, item.unit])}>
                        <input
                          type="checkbox"
                          checked={
                            !!state.shopping?.[
                              JSON.stringify([weekStart, item.id, item.unit])
                            ]
                          }
                          onChange={(e) =>
                            save({
                              type: "shopping",
                              week: weekStart,
                              ingredientId: item.id,
                              unit: item.unit,
                              checked: e.target.checked,
                            })
                          }
                        />
                        {item.name} · {item.amount} {item.unit}
                      </label>
                    ))}
                </section>
                <form
                  className="act-card"
                  key={mealDate}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      await save({
                        type: "note",
                        date: mealDate,
                        text:
                          noteDrafts[mealDate] ?? state.notes?.[mealDate] ?? "",
                      })
                    ) {
                      const next = { ...noteDrafts };
                      delete next[mealDate];
                      setNoteDrafts(next);
                      localStorage.setItem(
                        "activity-note-drafts-v1",
                        JSON.stringify(next),
                      );
                    }
                  }}
                >
                  <label>
                    Notatka
                    <textarea
                      name="note"
                      value={
                        noteDrafts[mealDate] ?? state.notes?.[mealDate] ?? ""
                      }
                      onChange={(e) => {
                        const next = {
                          ...noteDrafts,
                          [mealDate]: e.target.value,
                        };
                        setNoteDrafts(next);
                        localStorage.setItem(
                          "activity-note-drafts-v1",
                          JSON.stringify(next),
                        );
                      }}
                    />
                  </label>
                  <p>
                    Notatka nie zmienia jadłospisu ani zakupów.{" "}
                    {noteDrafts[mealDate] !== undefined
                      ? "Zapisano roboczo na urządzeniu."
                      : ""}
                  </p>
                  <button disabled={busy}>Zapisz notatkę</button>
                </form>
              </>
            )}
            {section === "progress" && (
              <>
                <label>
                  Zakres
                  <select
                    value={range}
                    onChange={(e) => setRange(e.target.value)}
                  >
                    <option value="1">Miesiąc</option>
                    <option value="3">3 miesiące</option>
                    <option value="all">Cała historia</option>
                  </select>
                </label>
                {(["weight", "fat"] as const).map((metric) => {
                  const start =
                    range === "all" ? "0000-01-01" : monthsAgo(Number(range));
                  return (
                    <MeasureChart
                      key={metric}
                      items={state.measurements ?? []}
                      from={start}
                      metric={metric}
                      label={metric === "weight" ? "Waga" : "Tkanka tłuszczowa"}
                      unit={metric === "weight" ? "kg" : "p.p."}
                    />
                  );
                })}
                <form
                  className="act-card"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    await save({
                      type: "measurement",
                      date: f.get("date"),
                      weight: number(f.get("weight")),
                      fat: number(f.get("fat")),
                    });
                  }}
                >
                  <h2>Dodaj pomiar</h2>
                  <label>
                    Data
                    <input
                      type="date"
                      name="date"
                      defaultValue={today()}
                      required
                    />
                  </label>
                  <div className="act-fields">
                    <label>
                      Waga · kg
                      <input name="weight" inputMode="decimal" />
                    </label>
                    <label>
                      Tkanka tłuszczowa · %
                      <input name="fat" inputMode="decimal" />
                    </label>
                  </div>
                  <button disabled={busy}>Zapisz pomiar</button>
                </form>
                <section className="act-card">
                  <h2>Historia pomiarów</h2>
                  {[...(state.measurements ?? [])]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((m) => (
                      <p key={m.date}>
                        {m.date}: {m.weight !== null ? `${m.weight} kg` : ""}{" "}
                        {m.fat !== null ? `${m.fat}%` : ""}
                      </p>
                    ))}
                </section>
              </>
            )}
            {section === "settings" && (
              <>
                <section className="act-card">
                  <h2>Import planu</h2>
                  <input
                    aria-label="Plik planu JSON"
                    type="file"
                    accept="application/json,.json"
                    onChange={async (e) => {
                      try {
                        const file = e.target.files?.[0];
                        if (file) {
                          const raw = JSON.parse(await file.text());
                          const parsed =
                            raw?.kind === "activity-plan"
                              ? planSchema.safeParse(raw)
                              : partSchema.safeParse(raw);
                          if (!parsed.success) {
                            setPreview(undefined);
                            setPreviewPlan(undefined);
                            setError(
                              parsed.error.issues
                                .map((i) => `${i.path.join(".")}: ${i.message}`)
                                .join("; "),
                            );
                          } else {
                            const effective =
                              raw.kind === "activity-plan"
                                ? parsed.data
                                : combinePart(state, parsed.data);
                            setError("");
                            setPreview(parsed.data);
                            setPreviewPlan(effective as Plan);
                          }
                        }
                      } catch (e) {
                        setPreview(undefined);
                        setPreviewPlan(undefined);
                        setError(
                          e instanceof SyntaxError
                            ? "Niepoprawny plik JSON."
                            : (e as Error).message,
                        );
                      }
                    }}
                  />
                  {preview !== undefined && previewPlan && (
                    <>
                      <p>
                        Zakres: {previewPlan.start} – {previewPlan.end}.
                        Aktywności: {previewPlan.activities.length}; treningi:{" "}
                        {previewPlan.workouts.length}; przepisy:{" "}
                        {previewPlan.recipes.length}; posiłki:{" "}
                        {previewPlan.meals.length}.
                      </p>
                      <p>
                        Zmiany przyszłych aktywności: dodane{" "}
                        {summarizeChanges(state, previewPlan).added}, zmienione{" "}
                        {summarizeChanges(state, previewPlan).changed}, usunięte{" "}
                        {summarizeChanges(state, previewPlan).removed}.
                      </p>
                      <p>
                        Historia i rozpoczęte sesje zostaną zachowane.{" "}
                        {
                          previewPlan.activities.filter((a) =>
                            (state.sessions ?? []).some(
                              (s) => s.date === a.date,
                            ),
                          ).length
                        }{" "}
                        dni koliduje z rozpoczętymi sesjami i pozostanie bez
                        zmiany.
                      </p>
                      <details>
                        <summary>Pokaż zawartość pliku</summary>
                        <pre>{JSON.stringify(preview, null, 2)}</pre>
                      </details>
                      <button
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await save(
                              (preview as { kind: string }).kind ===
                                "activity-plan"
                                ? { type: "importPlan", plan: preview }
                                : { type: "importPart", part: preview },
                            )
                          ) {
                            setPreview(undefined);
                            setPreviewPlan(undefined);
                          }
                        }}
                      >
                        Zatwierdź import
                      </button>
                    </>
                  )}
                </section>
                <section className="act-card">
                  <h2>Kopia Aktywności</h2>
                  <p>
                    Kopia obejmuje wyłącznie Aktywność. Przywrócenie zastąpi jej
                    aktualne dane.
                  </p>
                  <button
                    onClick={() => {
                      const backup = exportActivityBackup(state);
                      const url = URL.createObjectURL(
                        new Blob([JSON.stringify(backup, null, 2)], {
                          type: "application/json",
                        }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "aktywnosc-kopia.json";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    Pobierz kopię
                  </button>
                  <label>
                    Przywróć kopię
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={async (e) => {
                        try {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const parsed = backupSchema.safeParse(
                            JSON.parse(await file.text()),
                          );
                          if (!parsed.success)
                            throw Error("Niepoprawna kopia Aktywności.");
                          if (
                            window.confirm(
                              "Przywrócić kopię i zastąpić obecne dane Aktywności? Budżet pozostanie bez zmian.",
                            )
                          )
                            await save({
                              type: "restoreBackup",
                              backup: parsed.data,
                            });
                        } catch (err) {
                          setError((err as Error).message);
                        } finally {
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </section>
                <section className="act-card">
                  <h2>Eksport do analizy</h2>
                  <p>
                    Eksport JSON rozdziela plan, zapisane wyniki, dni choroby,
                    kroki, notatki i pomiary. Jadłospis jest planem, a nie
                    rejestrem spożycia.
                  </p>
                  <details>
                    <summary>Prompty dla LLM</summary>
                    <h3>Przygotowanie planu</h3>
                    <p>
                      Przygotuj pakiet JSON zgodny ze schematem planu 1.0. Użyj
                      Europe/Warsaw, rzeczywistych dat, stabilnych
                      identyfikatorów i najwyżej jednej aktywności dziennie.
                      Składniki podaj dla jednej osoby z jednostkami. Nie
                      wymyślaj brakujących informacji.
                    </p>
                    <h3>Analiza okresu</h3>
                    <p>
                      Przeanalizuj eksport, oddziel plan od zapisanych wyników.
                      Nie zakładaj wykonania każdej serii, zwłaszcza przy ocenie
                      1. Uwzględnij chorobę, pominięcia, kroki, spacery, pomiary
                      i notatki. Jadłospis nie jest rejestrem spożycia.
                    </p>
                    <h3>Kolejny plan</h3>
                    <p>
                      Na podstawie analizy i obowiązującego planu przygotuj
                      kolejny pakiet zgodny ze schematem. Zachowaj
                      identyfikatory ćwiczeń i składników, uwzględnij limity i
                      nie traktuj choroby jak zaległości. Nie wymyślaj wyników.
                    </p>
                  </details>
                  <label>
                    Zakres
                    <select
                      value={exportPreset}
                      onChange={(e) => setExportPreset(e.target.value)}
                    >
                      <option value="1">Miesiąc</option>
                      <option value="3">3 miesiące</option>
                      <option value="all">Cała historia</option>
                      <option value="custom">Własny zakres</option>
                    </select>
                  </label>
                  <form
                    key={exportPreset}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const from = String(f.get("from"));
                      const to = String(f.get("to"));
                      if (from > to) {
                        setError("Koniec zakresu poprzedza początek.");
                        return;
                      }
                      const result = exportAnalysis(state, from, to);
                      const url = URL.createObjectURL(
                        new Blob([JSON.stringify(result, null, 2)], {
                          type: "application/json",
                        }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "aktywnosc-analiza.json";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <label>
                      Od
                      <input
                        type="date"
                        name="from"
                        defaultValue={
                          exportPreset === "all"
                            ? [
                                today(),
                                ...state.entries.map((x) => x.date),
                                ...state.plans.map((p) => p.start),
                                ...(state.sessions ?? []).map((x) => x.date),
                                ...(state.measurements ?? []).map(
                                  (x) => x.date,
                                ),
                                ...state.illness,
                                ...Object.keys(state.steps ?? {}),
                                ...Object.keys(state.notes ?? {}),
                              ].sort()[0]
                            : exportPreset === "3"
                              ? monthsAgo(3)
                              : monthsAgo(1)
                        }
                        required
                      />
                    </label>
                    <label>
                      Do
                      <input
                        type="date"
                        name="to"
                        defaultValue={today()}
                        required
                      />
                    </label>
                    <button>Pobierz dane</button>
                  </form>
                </section>
                <section className="act-card">
                  <h2>Kroki ze Zdrowia</h2>
                  <p>
                    Skrót powinien przesłać dzienną sumę jako JSON: date i
                    count. Uruchomienie Skrótu samo nie zmienia wyniku.
                  </p>
                  <label>
                    Nazwa Skrótu na iPhonie
                    <input
                      defaultValue={
                        localStorage.getItem("activity-shortcut-name") ?? ""
                      }
                      onBlur={(e) =>
                        localStorage.setItem(
                          "activity-shortcut-name",
                          e.target.value,
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (
                          !window.confirm(
                            "Nowy adres unieważni poprzedni adres Skrótu. Utworzyć nowy?",
                          )
                        )
                          return;
                        const r = await fetch("/api/activity/steps-key", {
                          method: "POST",
                          headers: { "X-Activity-Request": "1" },
                        });
                        const data = await r.json();
                        if (!r.ok) throw Error(data.error);
                        setStepsUrl(data.url);
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    Utwórz adres dla Skrótu
                  </button>
                  {stepsUrl && (
                    <label>
                      Prywatny adres API
                      <input readOnly value={stepsUrl} />
                    </label>
                  )}
                </section>
                <section className="act-card">
                  <h2>Apple Calendar</h2>
                  <p>
                    Próba przypomnień i odświeżania wymaga sprawdzenia na
                    iPhonie. Udostępnienie planu nie potwierdza przypomnień.
                    Apple może odświeżać kalendarz z opóźnieniem.
                  </p>
                  <form
                    key={JSON.stringify(state.supplements)}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      await save({
                        type: "supplements",
                        creatine: f.get("creatine") || null,
                        protein: f.get("protein") || null,
                      });
                    }}
                  >
                    <label>
                      Kreatyna · codziennie
                      <input
                        type="time"
                        name="creatine"
                        defaultValue={state.supplements?.creatine ?? ""}
                      />
                    </label>
                    <label>
                      Białko · codziennie
                      <input
                        type="time"
                        name="protein"
                        defaultValue={state.supplements?.protein ?? ""}
                      />
                    </label>
                    <button disabled={busy}>Zapisz godziny</button>
                  </form>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (
                          !window.confirm(
                            "Nowy adres unieważni poprzednią subskrypcję. Utworzyć nowy?",
                          )
                        )
                          return;
                        const r = await fetch("/api/activity/calendar-key", {
                          method: "POST",
                          headers: { "X-Activity-Request": "1" },
                        });
                        const data = await r.json();
                        if (!r.ok) throw Error(data.error);
                        setCalendarUrl(data.url);
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    Utwórz prywatny adres kalendarza
                  </button>
                  {calendarUrl && (
                    <>
                      <p>
                        Nowy adres unieważnił poprzedni. Zachowaj go w
                        tajemnicy; każdy posiadacz może odczytać kalendarz.
                      </p>
                      <label>
                        Adres subskrypcji
                        <input readOnly value={calendarUrl} />
                      </label>
                      <a href={calendarUrl.replace(/^https:/, "webcal:")}>
                        Otwórz subskrypcję
                      </a>
                    </>
                  )}
                </section>
                <a href="/">Wróć do wyboru modułu</a>
              </>
            )}
          </>
        )}
        <nav className="act-bottom" aria-label="Nawigacja Aktywności">
          {sections.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-current={section === id ? "page" : undefined}
              onClick={() => navigateSection(id)}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </main>
      {modal}
    </div>
  );
}
