import { createContext, useContext, useEffect, useState, useRef } from "react";
import {
  Activity,
  CalendarDays,
  Dumbbell,
  Utensils,
  ChartNoAxesColumn,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Footprints,
  Info,
  Moon,
  Plus,
  Star,
  X,
} from "lucide-react";
import "./activity.css";
import { ModuleShell } from "./ModuleShell";
import {
  displayDate,
  displayShortDate,
  today,
  warsawZone,
} from "./activity-display";
import { planSchema } from "../server/activity-plan.mjs";
import { partSchema } from "../server/activity-parts.mjs";
import { planForDate } from "../server/activity-plan-revisions.mjs";
import { gymExerciseForDate, shoppingList } from "../server/activity-rules.mjs";
import {
  readShoppingQueue,
  shoppingDepartments,
  shoppingKey,
  shoppingStoragePrefix,
  syncShoppingOperation,
  type ShoppingAction,
} from "./activity-shopping";
import { applyActivityAction } from "../server/activity.mjs";
import { calendarForEntries } from "../server/activity-calendar.mjs";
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
  kcal?: number;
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
  suggestionWeek?: string;
};
type Session = {
  activityId: string;
  date: string;
  status: string;
  results: Result[];
  plan?: { exercises: Exercise[] };
  distance?: number;
  cardio?: { minutes: number; distance: number };
};
type Data = {
  entries: Entry[];
  illness: string[];
  plans: Plan[];
  planRevisions?: Record<string, { from: string; kind: string }>;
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
const sections = [
  ["today", "Dzisiaj", Activity],
  ["plan", "Plan", CalendarDays],
  ["training", "Treningi", Dumbbell],
  ["diet", "Dieta", Utensils],
  ["progress", "Postępy", ChartNoAxesColumn],
] as const;
function shiftDate(value: string, days: number) {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function activityLocation() {
  const params = new URLSearchParams(location.search);
  const view = params.get("activityView");
  const section =
    view === "settings" || sections.some(([id]) => id === view)
      ? view!
      : "today";
  const date = params.get("activityDate");
  const validDate =
    date &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;
  return { section, date: validDate ? date : today() };
}

function entryIcon(entry?: Entry, sick?: boolean) {
  if (sick || !entry) return Moon;
  if (entry.type === "walk") return Footprints;
  if (entry.type === "stretch") return Activity;
  return Dumbbell;
}

function dayStatus(state: Data, date: string, entry?: Entry) {
  if (state.illness.includes(date)) return "Choroba";
  const session = state.sessions?.find((item) => item.activityId === entry?.id);
  if (session?.status === "completed") return "Ukończono";
  if (session) return "Rozpoczęto";
  if (entry) return "Zaplanowano";
  return planForDate(state, date, "schedule") ? "Odpoczynek" : "Brak planu";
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
const ActivityModalFeedback = createContext({ error: "", busy: false });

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
  const { busy, error } = useContext(ActivityModalFeedback);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="module-dialog act-modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          className="module-quiet"
          aria-label="Zamknij"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      {error && (
        <p className="act-error" role="alert">
          {error}
        </p>
      )}
      <fieldset className="act-modal-body" disabled={busy}>
        {children}
      </fieldset>
    </dialog>
  );
}
function SwapForm({
  selected,
  entry,
  entries,
  onSave,
}: {
  selected: string;
  entry?: Entry;
  entries: Entry[];
  onSave: (action: Record<string, unknown>) => Promise<void>;
}) {
  const [date, setDate] = useState("");
  const other = entries.find((item) => item.date === date);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void onSave({
          type: "swap",
          first: selected,
          second: date,
          ...(entry ? { firstTime: fields.get("firstTime") } : {}),
          ...(other ? { secondTime: fields.get("secondTime") } : {}),
        });
      }}
    >
      <label>
        Drugi dzień
        <input
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
        />
      </label>
      {date && (
        <div className="act-fields" key={date}>
          {entry && (
            <label>
              {entry.title} · nowa godzina
              <input
                type="time"
                name="firstTime"
                defaultValue={entry.time}
                required
              />
            </label>
          )}
          {other && (
            <label>
              {other.title} · nowa godzina
              <input
                type="time"
                name="secondTime"
                defaultValue={other.time}
                required
              />
            </label>
          )}
        </div>
      )}
      <p className="act-minor">
        Jeśli dodano wydarzenie do kalendarza, zaktualizuj w nim termin ręcznie.
      </p>
      <button
        className="act-primary"
        disabled={!date || date === selected || (!entry && !other)}
      >
        Zatwierdź zamianę
      </button>
    </form>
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

function ExerciseRating({
  exerciseName,
  initialRating,
}: {
  exerciseName: string;
  initialRating: number;
}) {
  const [rating, setRating] = useState(initialRating);
  return (
    <fieldset
      className="act-rating"
      aria-label={`Ocena trudności: ${exerciseName}`}
    >
      <legend>Ocena trudności</legend>
      <div className="act-rating-stars">
        {["Nie dałem rady", "Ciężko", "W sam raz", "Łatwo", "Bardzo łatwo"].map(
          (description, index) => {
            const value = index + 1;
            const label = `${value}/5 – ${description}`;
            return (
              <label className="act-rating-star" key={value} title={label}>
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  aria-label={label}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  required
                />
                <Star
                  className={value <= rating ? "act-rating-filled" : undefined}
                  size={23}
                  aria-hidden="true"
                />
              </label>
            );
          },
        )}
      </div>
    </fieldset>
  );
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
  const vals = points.map((point) => point[metric] as number);
  const low = Math.floor(Math.min(...vals)) - 1;
  const high = Math.ceil(Math.max(...vals)) + 1;
  const times = points.map((point) => Date.parse(point.date));
  const span = times.at(-1)! - times[0];
  const coords = vals.map((value, index) => [
    span ? 50 + (244 * (times[index] - times[0])) / span : 172,
    112 - (94 * (value - low)) / (high - low),
  ]);
  const last = vals.at(-1)!;
  const lastIndex = all.findIndex((m) => m.date === points.at(-1)?.date);
  const firstValue = all[0][metric] as number;
  const previousValue =
    lastIndex > 0 ? (all[lastIndex - 1][metric] as number) : null;
  return (
    <section className="act-card">
      <h2>{label}</h2>
      <p className="act-metric">
        {last.toLocaleString("pl-PL")} {metric === "fat" ? "%" : unit}
      </p>
      <p className="act-minor">
        Od pierwszego pomiaru:{" "}
        {(last - firstValue).toLocaleString("pl-PL", {
          maximumFractionDigits: 1,
        })}{" "}
        {unit}
        {previousValue !== null
          ? ` · od poprzedniego ${(last - previousValue).toFixed(1)} ${unit}`
          : ""}
      </p>
      <svg
        viewBox="0 0 310 142"
        role="img"
        aria-label={`${label}, ${points.length} pomiarów`}
      >
        {[high, (high + low) / 2, low].map((value, index) => {
          const y = 18 + index * 47;
          return (
            <g key={value}>
              <line x1="46" y1={y} x2="300" y2={y} className="act-chart-line" />
              <text x="0" y={y + 4}>
                {value.toLocaleString("pl-PL")}
              </text>
            </g>
          );
        })}
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          points={coords.map((point) => point.join(",")).join(" ")}
        />
        {coords.map(([x, y], index) => (
          <circle
            key={points[index].date}
            cx={x}
            cy={y}
            r="3.5"
            fill="currentColor"
          />
        ))}
        <text x="50" y="135">
          {displayShortDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text x="294" y="135" textAnchor="end">
            {displayShortDate(points.at(-1)!.date)}
          </text>
        )}
      </svg>
    </section>
  );
}
export default function ActivityApp() {
  const [snapshot, renderSnapshot] = useState<Snapshot>();
  const latestSnapshot = useRef<Snapshot>(undefined);
  function setSnapshot(value: Snapshot) {
    latestSnapshot.current = value;
    renderSnapshot(value);
  }
  const saveQueue = useRef(Promise.resolve<unknown>(undefined));
  const writing = useRef(false);
  const syncingRef = useRef(false);
  const [section, setSection] = useState(() => activityLocation().section);
  const [selected, setSelected] = useState(() => activityLocation().date);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  function navigateSection(value: string) {
    if (value === section) return;
    focusHeading.current = true;
    const url = new URL(location.href);
    url.searchParams.set("activityView", value);
    if (["plan", "training"].includes(value) && selected !== today())
      url.searchParams.set("activityDate", selected);
    else url.searchParams.delete("activityDate");
    if (value === "today") setSelected(today());
    history.pushState(null, "", url);
    setStatus("");
    setSection(value);
  }
  function selectDate(date: string) {
    const url = new URL(location.href);
    if (date === today()) url.searchParams.delete("activityDate");
    else url.searchParams.set("activityDate", date);
    history.replaceState(null, "", url);
    setSelected(date);
  }
  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [section]);
  useEffect(() => {
    const handle = () => {
      const current = activityLocation();
      setSection(current.section);
      setSelected(current.date);
      setStatus("");
    };
    window.addEventListener("popstate", handle);
    return () => window.removeEventListener("popstate", handle);
  }, []);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<React.ReactNode>(null);
  const [preview, setPreview] = useState<unknown>();
  const [previewPlan, setPreviewPlan] = useState<Plan>();
  const [previewUnchanged, setPreviewUnchanged] = useState(false);
  const previewKind = (preview as { kind?: string } | undefined)?.kind;
  const previewFrom =
    previewPlan && (previewPlan.start > today() ? previewPlan.start : today());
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
  const [stepsUrl, setStepsUrl] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncBlocked, setSyncBlocked] = useState(false);
  const [onlineTick, setOnlineTick] = useState(0);
  const [shoppingPending, setShoppingPending] = useState(() =>
    readShoppingQueue(localStorage),
  );
  const [shoppingSaveError, setShoppingSaveError] = useState("");
  const shoppingSyncing = useRef(false);
  const [range, setRange] = useState("all");
  const [exportPreset, setExportPreset] = useState("1");
  const [includePreviousResults, setIncludePreviousResults] = useState(false);
  async function refresh(signal?: AbortSignal): Promise<Snapshot> {
    const r = await fetch("/api/activity/state", { signal });
    const data = await r.json();
    if (!r.ok) throw Error(data.error || "Błąd odczytu");
    setSnapshot(data);
    return data;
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
      syncingRef.current ||
      writing.current ||
      syncBlocked ||
      !navigator.onLine
    )
      return;
    async function sync() {
      syncingRef.current = true;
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
        syncingRef.current = false;
        setSyncing(false);
      }
    }
    void sync();
  }, [pendingCount, onlineTick, syncBlocked, busy]);
  useEffect(() => {
    const onOnline = () => setOnlineTick((n) => n + 1);
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(onOnline, 30000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
    };
  }, []);
  const hasSnapshot = !!snapshot;
  useEffect(() => {
    if (
      !hasSnapshot ||
      !shoppingPending.size ||
      shoppingSyncing.current ||
      pendingCount ||
      syncing ||
      busy ||
      !navigator.onLine
    )
      return;

    shoppingSyncing.current = true;
    const queued = saveQueue.current
      .then(async () => {
        const current = latestSnapshot.current;
        if (!current || syncingRef.current || !navigator.onLine) return;
        // A training write queued before this one may have just gone offline.
        if (
          JSON.parse(localStorage.getItem("activity-pending-v1") ?? "[]").length
        )
          return;

        const next = readShoppingQueue(localStorage).entries().next().value;
        if (!next) {
          setShoppingPending(new Map());
          return;
        }
        const [key, operation] = next;
        const storageKey = shoppingStoragePrefix + key;
        const isCurrent = () =>
          JSON.parse(localStorage.getItem(storageKey) ?? "null")
            ?.operationId === operation.operationId;

        writing.current = true;
        try {
          const saved = await syncShoppingOperation(
            operation,
            current.revision,
            isCurrent,
            () => refresh(AbortSignal.timeout(7000)),
          );
          if (saved) {
            setSnapshot(saved);
            if (isCurrent()) localStorage.removeItem(storageKey);
          }
          setShoppingPending(readShoppingQueue(localStorage));
        } finally {
          writing.current = false;
        }
      })
      .finally(() => {
        shoppingSyncing.current = false;
      });
    // The local selection stays visible and the reconnect listener or timer retries.
    saveQueue.current = queued.catch(() => {});
  }, [hasSnapshot, shoppingPending, onlineTick, pendingCount, syncing, busy]);

  function checkShoppingItem(action: ShoppingAction) {
    const key = shoppingKey(action.week, action.ingredientId, action.unit);
    try {
      localStorage.setItem(
        shoppingStoragePrefix + key,
        JSON.stringify({ operationId: crypto.randomUUID(), action }),
      );
      setShoppingPending(readShoppingQueue(localStorage));
      setShoppingSaveError("");
    } catch {
      setShoppingSaveError(
        "Nie udało się zapisać odhaczenia na tym urządzeniu.",
      );
    }
  }

  function save(action: Record<string, unknown>) {
    // Blur events from successive rows must use the revision of the last write.
    const queued = saveQueue.current.then(() => write(action));
    saveQueue.current = queued.catch(() => {});
    return queued;
  }
  async function write(action: Record<string, unknown>) {
    const snapshot = latestSnapshot.current;
    if (!snapshot) return false;
    if (action.type === "exerciseResult") {
      const current = snapshot.state.sessions
        ?.find((item) => item.activityId === action.activityId)
        ?.results.find((item) => item.exerciseId === action.exerciseId);
      if (
        current &&
        current.sets === action.sets &&
        current.reps === action.reps &&
        current.weight === action.weight &&
        current.rating === action.rating
      )
        return true;
    }
    if (syncingRef.current) {
      setError(
        action.type === "exerciseResult"
          ? "Trwa synchronizacja. Szkic wyniku pozostał na urządzeniu."
          : "Trwa synchronizacja. Spróbuj ponownie po jej zakończeniu.",
      );
      return false;
    }
    writing.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    const body = {
      revision: snapshot.revision,
      operationId: crypto.randomUUID(),
      action,
    };
    let queue: (typeof body)[] = [];
    try {
      queue = JSON.parse(localStorage.getItem("activity-pending-v1") ?? "[]");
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
      writing.current = false;
      setBusy(false);
    }
  }
  const state = snapshot?.state;
  const previewChanges =
    state &&
    previewPlan &&
    (previewKind === "activity-plan" || previewKind === "activity-schedule")
      ? summarizeChanges(state, previewPlan)
      : undefined;
  const entry = state?.entries.find((e) => e.date === selected);
  const plan = state && planForDate(state, selected, "schedule");
  const session = state?.sessions?.find((s) => s.activityId === entry?.id);
  const plannedWorkout = (
    entry?.planId
      ? state?.plans.find((p) => p.id === entry.planId)
      : state && planForDate(state, selected, "workouts")
  )?.workouts.find((w) => w.id === entry?.workoutId);
  const workout = session?.plan ?? plannedWorkout;
  const cardioInstruction = workout?.exercises
    .at(-1)
    ?.instruction.match(/(?:^|\s)(Po treningu\s+\d+\s+min\b[^\n]*)/i)?.[1];
  const sick = state?.illness.includes(selected);
  const selectedMonday = shiftDate(
    selected,
    -((new Date(`${selected}T00:00:00Z`).getUTCDay() + 6) % 7),
  );
  const previousMonday = shiftDate(selectedMonday, -7);
  const previousCardioSession =
    entry?.type === "gym"
      ? state?.sessions
          ?.filter(
            (item) =>
              item.cardio &&
              item.date >= previousMonday &&
              item.date < selectedMonday,
          )
          .sort((a, b) => b.date.localeCompare(a.date))[0]
      : undefined;
  const previousCardio = previousCardioSession?.cardio;
  const previousCardioMinutes =
    previousCardio && String(previousCardio.minutes).replace(".", ",");
  const previousCardioDistance =
    previousCardio && String(previousCardio.distance).replace(".", ",");
  const planWeek = Array.from({ length: 7 }, (_, index) =>
    shiftDate(selectedMonday, index),
  );
  const stepCount = state?.steps?.[selected];
  const stepGoal = plan?.steps.find((item) => item.date === selected)?.goal;
  const TodayIcon = entryIcon(entry, sick);
  const dayTitle = sick
    ? "Dzień choroby"
    : (entry?.title ?? (plan ? "Dzień odpoczynku" : "Brak planu"));
  const currentDate = today();
  const planCalendarEntries =
    section === "plan" && state
      ? state.entries.filter(
          (item) =>
            item.date >= currentDate && !state.illness.includes(item.date),
        )
      : [];
  function downloadCalendar(
    entries: Entry[],
    filename: string,
    message: string,
  ) {
    try {
      const calendar = calendarForEntries(
        entries,
        new Date().toISOString(),
        snapshot?.revision ?? 0,
      );
      const url = URL.createObjectURL(
        new Blob([calendar], { type: "text/calendar;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setError("");
      setStatus(message);
    } catch (error) {
      setError((error as Error).message);
    }
  }
  const addToCalendar = entry && !sick && (
    <button
      type="button"
      className="act-secondary"
      onClick={() =>
        downloadCalendar(
          [entry],
          `aktywnosc-${entry.date}.ics`,
          "Otwórz plik .ics, aby dodać wydarzenie do kalendarza.",
        )
      }
    >
      <CalendarDays size={17} aria-hidden="true" /> Dodaj do kalendarza
    </button>
  );
  const navigation = sections.map(([id, label, Icon]) => (
    <button
      className="module-nav-link"
      type="button"
      key={id}
      aria-current={section === id ? "page" : undefined}
      onClick={() => navigateSection(id)}
    >
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
    </button>
  ));
  const currentPlan = state && planForDate(state, mealDate, "diet");
  const dietMeals = (currentPlan?.meals ?? [])
    .filter((meal) => meal.date === mealDate)
    .map((meal) => ({
      ...meal,
      recipe: currentPlan?.recipes.find(
        (recipe) => recipe.id === meal.recipeId,
      ),
    }));
  const mealsWithCalories = dietMeals.filter(
    ({ recipe }) => recipe?.kcal !== undefined,
  );
  const dayCalories = mealsWithCalories.reduce(
    (sum, { recipe }) => sum + (recipe?.kcal ?? 0),
    0,
  );
  const dayObj = new Date(`${mealDate}T00:00:00Z`);
  dayObj.setUTCDate(dayObj.getUTCDate() - dayObj.getUTCDay());
  const weekStart = dayObj.toISOString().slice(0, 10);
  let shoppingError = "";
  let shopping: ReturnType<typeof shoppingDepartments> = [];
  if (section === "diet") {
    const shoppingMeals = Array.from({ length: 7 }, (_, i) => {
      const date = shiftDate(weekStart, i);
      const plan = state && planForDate(state, date, "diet");
      return (plan?.meals.filter((meal) => meal.date === date) ?? []).map(
        (meal) => ({
          date,
          ingredients:
            plan?.recipes.find((recipe) => recipe.id === meal.recipeId)
              ?.ingredients ?? [],
        }),
      );
    }).flat();
    try {
      shopping = shoppingDepartments(
        shoppingList(shoppingMeals, weekStart, shiftDate(weekStart, 6)),
      );
    } catch {
      shoppingError =
        "Niespójne nazwy składnika o tym samym identyfikatorze w różnych planach.";
    }
  }
  function openMeasurement() {
    setModal(
      <Modal title="Dodaj pomiar" onClose={() => setModal(null)}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            if (
              await save({
                type: "measurement",
                date: fields.get("date"),
                weight: number(fields.get("weight")),
                fat: number(fields.get("fat")),
              })
            )
              setModal(null);
          }}
        >
          <label>
            Data
            <input type="date" name="date" defaultValue={today()} required />
          </label>
          <div className="act-fields">
            <label>
              Masa ciała (kg)
              <input
                name="weight"
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]+)?"
              />
            </label>
            <label>
              Tkanka tłuszczowa (%)
              <input
                name="fat"
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]+)?"
              />
            </label>
          </div>
          <button className="act-primary">Zapisz pomiar</button>
        </form>
      </Modal>,
    );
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
        <h3>Potrzebne produkty</h3>
        <table className="act-data-table">
          <thead>
            <tr>
              <th scope="col">Produkt</th>
              <th scope="col">Ilość</th>
            </tr>
          </thead>
          <tbody>
            {recipe.ingredients.map((item, index) => (
              <tr key={index}>
                <th scope="row">{item.name}</th>
                <td>
                  {item.amount} {item.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="act-recipe-steps">
          <h3>Przygotowanie</h3>
          <ol>
            {recipe.instructions
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line, index) => (
                <li key={index}>{line.replace(/^\d+[.)]\s+/, "")}</li>
              ))}
          </ol>
        </div>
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
    const gym = entry?.type === "gym";
    const plannedExercise = plannedWorkout?.exercises.find(
      (e) => e.id === ex.id,
    );
    const progression =
      gym && state
        ? gymExerciseForDate(state, plannedExercise ?? ex, selected)
        : null;
    const target = session?.plan ? ex : (progression?.target ?? ex);
    const proposal =
      !prior && session?.status !== "completed" ? progression?.proposal : null;
    const last = gym
      ? progression?.source?.result
      : [...(state?.sessions ?? [])]
          .filter((s) => s.date < selected)
          .sort((a, b) => b.date.localeCompare(a.date))
          .flatMap((s) => s.results)
          .find((r) => r.exerciseId === ex.id);
    async function saveResult(form: HTMLFormElement) {
      if (!form.checkValidity()) return;
      const fields = new FormData(form);
      const values = {
        sets: number(fields.get("sets")),
        reps: number(fields.get("reps")),
        weight: number(fields.get("weight")),
        ...(gym ? { rating: number(fields.get("rating")) } : {}),
      };
      if (
        prior &&
        values.sets === prior.sets &&
        values.reps === prior.reps &&
        values.weight === prior.weight &&
        values.rating === prior.rating
      )
        return;
      const submitted = JSON.stringify(Object.fromEntries(fields));
      if (
        await save({
          type: "exerciseResult",
          activityId: entry!.id,
          exerciseId: ex.id,
          ...values,
        })
      ) {
        if (localStorage.getItem(draftKey) === submitted)
          localStorage.removeItem(draftKey);
      }
    }
    return (
      <form
        className="act-exercise"
        key={`${entry?.id}-${ex.id}`}
        onChange={(event) => {
          const form = event.currentTarget;
          try {
            localStorage.setItem(
              draftKey,
              JSON.stringify(Object.fromEntries(new FormData(form))),
            );
          } catch {
            setError("Nie udało się zapisać szkicu na urządzeniu.");
          }
          if (
            event.target instanceof HTMLInputElement &&
            event.target.name === "rating"
          )
            void saveResult(form);
        }}
        onBlur={(event) => {
          if (
            event.target instanceof HTMLInputElement &&
            event.target.name !== "rating" &&
            localStorage.getItem(draftKey)
          )
            void saveResult(event.currentTarget);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          void saveResult(event.currentTarget);
        }}
      >
        <div className="act-exercise-main">
          <div className="act-exercise-name">
            <h3>{ex.name}</h3>
            {(ex.video || ex.image || ex.instruction) && (
              <button
                type="button"
                className="module-quiet"
                aria-label={`Pokaż technikę: ${ex.name}`}
                aria-haspopup="dialog"
                onClick={() => {
                  const link = ex.video;
                  const id = link && youtubeId(link);
                  setModal(
                    <Modal title={ex.name} onClose={() => setModal(null)}>
                      {id && (
                        <iframe
                          title="Film instruktażowy YouTube"
                          src={`https://www.youtube-nocookie.com/embed/${id}`}
                          allowFullScreen
                        />
                      )}
                      {ex.image && (
                        <img
                          className="act-exercise-image"
                          src={ex.image}
                          alt={`Ilustracja: ${ex.name}`}
                          referrerPolicy="no-referrer"
                        />
                      )}
                      {ex.instruction && <p>{ex.instruction}</p>}
                      {link && (
                        <a href={link} target="_blank" rel="noreferrer">
                          Otwórz w YouTube
                        </a>
                      )}
                    </Modal>,
                  );
                }}
              >
                <Info size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <p>
            Cel: {target.sets} × {target.reps}
            {target.weight !== null
              ? ` · ${target.weight} kg${ex.dumbbell ? " jednej sztuki" : ""}`
              : ""}
          </p>
          {last && (
            <p>
              Poprzednio: {last.sets} × {last.reps}
              {last.weight !== null ? ` · ${last.weight} kg` : ""}
            </p>
          )}
        </div>
        <div className="act-exercise-fields">
          <label>
            Serie
            <input
              name="sets"
              aria-label={`Serie: ${ex.name}`}
              inputMode="numeric"
              pattern="[1-9][0-9]{0,2}"
              required
              placeholder={gym && last ? String(last.sets) : "–"}
              defaultValue={draft.sets ?? prior?.sets ?? ""}
            />
          </label>
          <label>
            <span className="act-label-full">Powtórzenia</span>
            <span className="act-label-compact" aria-hidden="true">
              Powt.
            </span>
            <input
              name="reps"
              aria-label={`Powtórzenia: ${ex.name}`}
              inputMode="numeric"
              pattern="[1-9][0-9]{0,3}"
              required
              placeholder={gym && last ? String(last.reps) : "–"}
              defaultValue={draft.reps ?? prior?.reps ?? ""}
            />
          </label>
          {(gym || ex.weight !== null) && (
            <label>
              <span className="act-label-full">
                {ex.dumbbell ? "Hantel (kg/szt.)" : "Ciężar (kg)"}
              </span>
              <span className="act-label-compact" aria-hidden="true">
                {ex.dumbbell ? "kg/szt." : "kg"}
              </span>
              <input
                name="weight"
                aria-label={`Ciężar w kg${ex.dumbbell ? " na jedną sztukę" : ""}: ${ex.name}`}
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]+)?"
                required={ex.weight !== null && !gym}
                placeholder={
                  gym && last?.weight != null
                    ? String(last.weight).replace(".", ",")
                    : "–"
                }
                defaultValue={draft.weight ?? prior?.weight ?? ""}
              />
            </label>
          )}
          {gym && (
            <ExerciseRating
              exerciseName={ex.name}
              initialRating={Number(draft.rating ?? prior?.rating ?? 0)}
            />
          )}
        </div>
        {prior && (
          <small className="act-exercise-saved">
            Zapisano: {prior.sets} × {prior.reps}
            {prior.weight !== null ? ` · ${prior.weight} kg` : ""}
            {prior.rating ? ` · ${prior.rating}/5` : ""}
          </small>
        )}
        {progression && proposal && (
          <div className="act-suggestion">
            <small>
              Sugestia na ten tydzień · wynik z {progression.source?.date}
            </small>
            {proposal.kind !== "limit" && proposal.value !== undefined && (
              <strong>
                {proposal.kind === "weight"
                  ? `Ciężar ${progression.target.weight} → ${proposal.value} kg`
                  : `Serie ${progression.target.sets} → ${proposal.value}`}
              </strong>
            )}
            <p>{proposal.reason}</p>
            {proposal.kind === "weight" && proposal.value === undefined && (
              <p>Wybierz najbliższy dostępny ciężar i wpisz go w polu kg.</p>
            )}
            {proposal.kind !== "limit" && proposal.value !== undefined && (
              <div>
                {[true, false].map((apply) => (
                  <button
                    key={String(apply)}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      save({
                        type: "suggestionDecision",
                        activityId: entry!.id,
                        exerciseId: ex.id,
                        apply,
                      })
                    }
                  >
                    {apply ? "Zastosuj" : "Zostaw"}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    );
  }
  return (
    <ModuleShell
      module="activity"
      navigation={navigation}
      onSettings={() => navigateSection("settings")}
      settingsCurrent={section === "settings"}
    >
      <header className="act-heading">
        <div>
          {(section === "training" || section === "settings") && (
            <button
              type="button"
              className="module-quiet act-back"
              onClick={() =>
                navigateSection(section === "training" ? "plan" : "today")
              }
            >
              <ArrowLeft size={17} aria-hidden="true" />{" "}
              {section === "training" ? "Plan" : "Dzisiaj"}
            </button>
          )}
          <p className="act-eyebrow">Aktywność</p>
          <h1 tabIndex={-1} ref={headingRef}>
            {sections.find(([id]) => id === section)?.[1] ?? "Ustawienia"}
          </h1>
          {["today", "training", "diet"].includes(section) && (
            <p className="act-date-text">
              {displayDate(section === "diet" ? mealDate : selected)}
              {section === "training" && entry ? ` · ${entry.title}` : ""}
            </p>
          )}
        </div>
        {section === "training" && entry && !sick && (
          <span className="act-chip">
            {entry.time} · {entry.duration} min ·{" "}
            {state && dayStatus(state, selected, entry)}
          </span>
        )}
        {state && section === "progress" && (
          <button
            type="button"
            className="act-primary"
            onClick={() => openMeasurement()}
          >
            <Plus size={18} aria-hidden="true" /> Dodaj pomiar
          </button>
        )}
      </header>
      {status && (
        <p className="act-notice" role="status">
          {status}
        </p>
      )}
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
        error ? (
          <button
            type="button"
            onClick={() => {
              setError("");
              refresh().catch((e) => setError(e.message));
            }}
          >
            Ponów odczyt
          </button>
        ) : (
          <div className="act-card">
            <p className="loading-indicator" role="status">
              Ładowanie danych…
            </p>
          </div>
        )
      ) : (
        <>
          {section === "today" && (
            <div className="act-split">
              <section className="act-card act-feature">
                <span className="module-icon">
                  <TodayIcon size={23} aria-hidden="true" />
                </span>
                <span className="act-chip">
                  {entry && !sick
                    ? `${entry.time} · ${entry.duration} min`
                    : dayStatus(state, selected, entry)}
                </span>
                <h2>{dayTitle}</h2>
                <p>
                  {entry && !sick
                    ? dayStatus(state, selected, entry)
                    : plan?.stages.find(
                        (stage) =>
                          stage.start <= selected && stage.end >= selected,
                      )?.name}
                </p>
                <button
                  className="act-primary"
                  onClick={() =>
                    navigateSection(
                      entry && !sick
                        ? "training"
                        : !plan && !sick
                          ? "settings"
                          : "plan",
                    )
                  }
                >
                  {entry && !sick
                    ? session?.status === "completed"
                      ? "Zobacz trening"
                      : entry.type === "gym" || entry.type === "home"
                        ? "Otwórz trening"
                        : "Otwórz aktywność"
                    : !plan && !sick
                      ? "Zaimportuj plan"
                      : "Otwórz plan"}
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                {addToCalendar}
              </section>
              <div className="act-stack">
                <section className="act-card">
                  <div className="act-panel-title">
                    <h2>Kroki</h2>
                    <span className="act-chip">
                      {selected === today()
                        ? "Dzisiaj"
                        : displayShortDate(selected)}
                    </span>
                  </div>
                  <p className="act-metric">
                    {stepCount ? stepCount.count.toLocaleString("pl-PL") : "—"}
                  </p>
                  {stepCount && stepGoal !== undefined && stepGoal > 0 && (
                    <progress
                      aria-label="Postęp dziennego celu kroków"
                      value={Math.min(stepCount.count, stepGoal)}
                      max={stepGoal}
                    />
                  )}
                  <p className="act-minor">
                    {stepGoal !== undefined &&
                      `Cel ${stepGoal.toLocaleString("pl-PL")} · `}
                    {stepCount
                      ? `Odczyt: ${new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short", timeZone: warsawZone }).format(new Date(stepCount.receivedAt))}`
                      : "Brak odczytu ze Zdrowia Apple"}
                  </p>
                  {localStorage.getItem("activity-shortcut-name") && (
                    <a
                      className="act-text-link"
                      href={`shortcuts://run-shortcut?name=${encodeURIComponent(localStorage.getItem("activity-shortcut-name") ?? "")}`}
                    >
                      Synchronizuj kroki
                    </a>
                  )}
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
                    const p = planForDate(state, date, "diet");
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
                                <Utensils size={18} aria-hidden="true" />
                                <span>
                                  <strong>{recipe.name}</strong>
                                  <small>{m.type}</small>
                                </span>
                                <ChevronRight size={17} aria-hidden="true" />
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
                  <h2>Godziny suplementów</h2>
                  <p>
                    Kreatyna: {state.supplements?.creatine ?? "nie ustawiono"} ·
                    Białko: {state.supplements?.protein ?? "nie ustawiono"}
                  </p>
                </section>
              </div>
            </div>
          )}
          {section === "plan" && (
            <>
              <div className="act-actions act-plan-summary">
                <span className="act-chip">
                  Zaplanowane:{" "}
                  {
                    state.entries.filter(
                      (item) =>
                        planWeek.includes(item.date) &&
                        !state.illness.includes(item.date),
                    ).length
                  }
                </span>
                <span className="act-chip">
                  Ukończone:{" "}
                  {state.sessions?.filter(
                    (item) =>
                      planWeek.includes(item.date) &&
                      item.status === "completed",
                  ).length ?? 0}
                </span>
                {planCalendarEntries.length > 0 && (
                  <button
                    type="button"
                    className="act-secondary"
                    onClick={() =>
                      downloadCalendar(
                        planCalendarEntries,
                        `plan-aktywnosci-od-${currentDate}.ics`,
                        "Otwórz plik .ics i wybierz „Dodaj wszystkie”, aby zaimportować plan.",
                      )
                    }
                  >
                    <CalendarDays size={17} aria-hidden="true" /> Dodaj plan od
                    dziś do kalendarza ({planCalendarEntries.length})
                  </button>
                )}
              </div>
              <div className="act-split">
                <section className="act-card">
                  <div className="act-week-controls">
                    <button
                      type="button"
                      className="module-quiet"
                      aria-label="Poprzedni tydzień"
                      onClick={() => selectDate(shiftDate(selected, -7))}
                    >
                      <ChevronLeft size={20} aria-hidden="true" />
                    </button>
                    <strong>
                      {displayShortDate(planWeek[0])} –{" "}
                      {displayShortDate(planWeek[6])}
                    </strong>
                    <button
                      type="button"
                      className="module-quiet"
                      aria-label="Następny tydzień"
                      onClick={() => selectDate(shiftDate(selected, 7))}
                    >
                      <ChevronRight size={20} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="act-week">
                    {planWeek.map((date) => {
                      const item = state.entries.find(
                        (activity) => activity.date === date,
                      );
                      const isSick = state.illness.includes(date);
                      const Icon = entryIcon(item, isSick);
                      return (
                        <button
                          type="button"
                          className="act-row"
                          key={date}
                          aria-pressed={date === selected}
                          onClick={() => selectDate(date)}
                        >
                          <span className="act-week-date">
                            {displayShortDate(date)}
                          </span>
                          <Icon size={19} aria-hidden="true" />
                          <span>
                            <strong>
                              {isSick
                                ? "Dzień choroby"
                                : (item?.title ??
                                  (planForDate(state, date, "schedule")
                                    ? "Odpoczynek"
                                    : "Brak planu"))}
                            </strong>
                            <small>
                              {item && !isSick ? `${item.time} · ` : ""}
                              {dayStatus(state, date, item)}
                            </small>
                          </span>
                          <ChevronRight size={17} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                  <label className="act-date-control">
                    Przejdź do dnia
                    <input
                      type="date"
                      value={selected}
                      onChange={(event) => {
                        if (event.target.value) selectDate(event.target.value);
                      }}
                    />
                  </label>
                </section>
                <section className="act-card act-feature" key={selected}>
                  <p className="act-date-text">{displayDate(selected)}</p>
                  <h2>{dayTitle}</h2>
                  <dl className="act-detail">
                    <div>
                      <dt>Status</dt>
                      <dd>{dayStatus(state, selected, entry)}</dd>
                    </div>
                    {entry && !sick && (
                      <>
                        <div>
                          <dt>Godzina</dt>
                          <dd>{entry.time}</dd>
                        </div>
                        <div>
                          <dt>Czas</dt>
                          <dd>{entry.duration} min</dd>
                        </div>
                      </>
                    )}
                    <div>
                      <dt>Cel kroków</dt>
                      <dd>{stepGoal?.toLocaleString("pl-PL") ?? "—"}</dd>
                    </div>
                  </dl>
                  <div className="act-actions">
                    {entry && !sick && (
                      <button
                        type="button"
                        className="act-primary"
                        onClick={() => navigateSection("training")}
                      >
                        <TodayIcon size={17} aria-hidden="true" />{" "}
                        {entry.type === "gym" || entry.type === "home"
                          ? "Otwórz trening"
                          : "Otwórz aktywność"}
                      </button>
                    )}
                    {addToCalendar}
                    {entry && !session && !sick && (
                      <button
                        type="button"
                        className="act-secondary"
                        onClick={() =>
                          setModal(
                            <Modal
                              title="Zmień godzinę"
                              onClose={() => setModal(null)}
                            >
                              <form
                                onSubmit={async (event) => {
                                  event.preventDefault();
                                  const fields = new FormData(
                                    event.currentTarget,
                                  );
                                  if (
                                    await save({
                                      type: "time",
                                      id: entry.id,
                                      time: fields.get("time"),
                                    })
                                  )
                                    setModal(null);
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
                                <button className="act-primary">
                                  Zapisz godzinę
                                </button>
                              </form>
                            </Modal>,
                          )
                        }
                      >
                        <Clock size={17} aria-hidden="true" /> Zmień godzinę
                      </button>
                    )}
                    {!session && !sick && (
                      <button
                        type="button"
                        className="act-secondary"
                        onClick={() => {
                          setModal(
                            <Modal
                              title="Zamień dzień"
                              onClose={() => setModal(null)}
                            >
                              <SwapForm
                                selected={selected}
                                entry={entry}
                                entries={state.entries}
                                onSave={async (action) => {
                                  if (await save(action)) setModal(null);
                                }}
                              />
                            </Modal>,
                          );
                        }}
                      >
                        <CalendarDays size={17} aria-hidden="true" /> Zamień
                        dzień
                      </button>
                    )}
                    {session?.status !== "completed" && (
                      <button
                        type="button"
                        className="act-secondary"
                        onClick={() =>
                          setModal(
                            <Modal
                              title={sick ? "Cofnij chorobę" : "Oznacz chorobę"}
                              onClose={() => setModal(null)}
                            >
                              <p>Wybierz zakres zmiany w planie.</p>
                              <form
                                onSubmit={async (event) => {
                                  event.preventDefault();
                                  const fields = new FormData(
                                    event.currentTarget,
                                  );
                                  if (
                                    await save({
                                      type: "illness",
                                      from: fields.get("from"),
                                      to: fields.get("to"),
                                      skipped: !sick,
                                    })
                                  )
                                    setModal(null);
                                }}
                              >
                                <div className="act-fields">
                                  <label>
                                    Od
                                    <input
                                      type="date"
                                      name="from"
                                      defaultValue={selected}
                                      required
                                    />
                                  </label>
                                  <label>
                                    Do
                                    <input
                                      type="date"
                                      name="to"
                                      defaultValue={selected}
                                      required
                                    />
                                  </label>
                                </div>
                                <button className="act-primary">
                                  {sick ? "Cofnij chorobę" : "Oznacz chorobę"}
                                </button>
                              </form>
                            </Modal>,
                          )
                        }
                      >
                        {sick ? "Cofnij chorobę" : "Oznacz chorobę"}
                      </button>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
          {section === "training" && (
            <>
              {!entry || sick ? (
                <section className="act-card">
                  <h2>Brak aktywnego treningu w tym dniu</h2>
                  <button
                    className="act-primary"
                    onClick={() => navigateSection("plan")}
                  >
                    <CalendarDays size={17} aria-hidden="true" /> Otwórz plan
                  </button>
                </section>
              ) : (
                <>
                  {(entry.video || entry.type === "stretch") && (
                    <section className="act-card">
                      <h2>Instrukcja treningu</h2>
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
                  )}
                  {workout && session?.status !== "completed" && (
                    <section className="act-card act-training">
                      <h2>Ćwiczenia</h2>
                      <p className="act-minor">
                        {entry.type === "gym"
                          ? "Podaj serie, powtórzenia i ciężar, a potem wybierz od 1 do 5 gwiazdek."
                          : "Wynik zapisuje się po opuszczeniu wypełnionego pola."}
                      </p>
                      {workout.exercises.map(exerciseForm)}
                    </section>
                  )}
                  {session?.status === "completed" &&
                    entry.type === "gym" &&
                    session.results.some((r) => !r.suggestionWeek) && (
                      <details className="act-card act-training" key={entry.id}>
                        <summary>Uzupełnij zapisane ćwiczenia</summary>
                        {workout?.exercises
                          .filter((ex) =>
                            session.results.some(
                              (r) =>
                                r.exerciseId === ex.id && !r.suggestionWeek,
                            ),
                          )
                          .map(exerciseForm)}
                      </details>
                    )}
                  {entry.type === "gym" &&
                    (workout || session?.status === "completed") && (
                      <form
                        className="act-card act-cardio"
                        key={entry.id}
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const form = event.currentTarget;
                          const fields = new FormData(form);
                          const minutes = number(fields.get("minutes"));
                          const distance = number(fields.get("cardioDistance"));
                          const submitter = (event.nativeEvent as SubmitEvent)
                            .submitter;
                          const finish =
                            submitter?.getAttribute("value") === "complete";
                          const cardio =
                            minutes !== null && distance !== null
                              ? { minutes, distance }
                              : undefined;
                          if (
                            !cardio &&
                            (!finish || minutes !== null || distance !== null)
                          ) {
                            setError("Podaj czas i dystans cardio.");
                            return;
                          }
                          if (
                            (await save({
                              type: finish ? "complete" : "cardioResult",
                              activityId: entry.id,
                              ...(cardio ? { cardio } : {}),
                            })) &&
                            finish
                          ) {
                            setStatus("Trening został ukończony.");
                          }
                        }}
                      >
                        <h2>Cardio na koniec</h2>
                        {cardioInstruction && <p>{cardioInstruction}</p>}
                        {previousCardioSession && previousCardio && (
                          <p className="act-minor">
                            Poprzedni tydzień (
                            {displayShortDate(previousCardioSession.date)}):{" "}
                            {previousCardioMinutes} min ·{" "}
                            {previousCardioDistance} km
                          </p>
                        )}
                        <div className="act-fields">
                          <label>
                            Czas (min)
                            <input
                              name="minutes"
                              inputMode="decimal"
                              pattern="[0-9]+([.,][0-9]+)?"
                              placeholder={previousCardioMinutes}
                              defaultValue={session?.cardio?.minutes}
                            />
                          </label>
                          <label>
                            Dystans (km)
                            <input
                              name="cardioDistance"
                              inputMode="decimal"
                              pattern="[0-9]+([.,][0-9]+)?"
                              placeholder={previousCardioDistance}
                              defaultValue={session?.cardio?.distance}
                            />
                          </label>
                        </div>
                        <div className="act-training-actions">
                          <button type="submit" disabled={busy}>
                            Zapisz cardio
                          </button>
                          {session?.status !== "completed" && (
                            <button
                              className="act-primary"
                              type="submit"
                              value="complete"
                              disabled={busy}
                            >
                              <Check size={18} aria-hidden="true" /> Zakończ
                              trening
                            </button>
                          )}
                        </div>
                      </form>
                    )}
                  {entry.type !== "gym" && session?.status !== "completed" && (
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
                          setStatus("Aktywność została ukończona.");
                      }}
                    >
                      {entry.type === "walk" && (
                        <label>
                          Dystans spaceru · km
                          <input name="distance" inputMode="decimal" required />
                        </label>
                      )}
                      <button className="act-primary" disabled={busy}>
                        <Check size={18} aria-hidden="true" /> Oznacz jako
                        ukończoną
                      </button>
                    </form>
                  )}
                </>
              )}
              <section className="act-card">
                <h2>Historia treningów</h2>
                <label className="act-date-control">
                  Data treningu
                  <input
                    type="date"
                    value={selected}
                    onChange={(event) => {
                      if (event.target.value) selectDate(event.target.value);
                    }}
                  />
                </label>
                {[...(state.sessions ?? [])]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((s) => (
                    <details key={s.activityId}>
                      <summary>
                        {s.date} ·{" "}
                        {s.status === "completed" ? "Zakończono" : "Rozpoczęto"}
                      </summary>
                      {s.plan?.exercises.map((ex) => {
                        const r = s.results.find((x) => x.exerciseId === ex.id);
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
                      {s.cardio && (
                        <p>
                          Cardio: {s.cardio.minutes} min · {s.cardio.distance}{" "}
                          km
                        </p>
                      )}
                    </details>
                  ))}
              </section>
            </>
          )}
          {section === "diet" && (
            <>
              <div className="act-toolbar">
                <label className="act-date-control">
                  Data jadłospisu
                  <input
                    type="date"
                    value={mealDate}
                    onChange={(e) => {
                      if (e.target.value) setMealDate(e.target.value);
                    }}
                  />
                </label>
                <div className="act-segments" aria-label="Dzień jadłospisu">
                  <button
                    type="button"
                    aria-pressed={mealDate === today()}
                    onClick={() => setMealDate(today())}
                  >
                    Dzisiaj
                  </button>
                  <button
                    type="button"
                    aria-pressed={mealDate === shiftDate(today(), 1)}
                    onClick={() => setMealDate(shiftDate(today(), 1))}
                  >
                    Jutro
                  </button>
                </div>
              </div>
              <div className="act-split">
                <div className="act-stack">
                  <section className="act-card">
                    <h2>Posiłki</h2>
                    {mealsWithCalories.length > 0 && (
                      <p className="act-diet-energy">
                        {mealsWithCalories.length === dietMeals.length
                          ? "Suma dnia"
                          : `Suma dla ${mealsWithCalories.length} z ${dietMeals.length} posiłków`}
                        <strong>
                          ≈ {dayCalories.toLocaleString("pl-PL")} kcal
                        </strong>
                      </p>
                    )}
                    {dietMeals.length === 0 && (
                      <p>Brak jadłospisu na ten dzień.</p>
                    )}
                    {dietMeals.map(({ recipe, type }, i) => {
                      return recipe ? (
                        <button
                          className="act-row"
                          key={i}
                          onClick={() => recipeModal(recipe)}
                        >
                          <Utensils size={18} aria-hidden="true" />
                          <span>
                            <strong>{recipe.name}</strong>
                            <small>{type}</small>
                          </span>
                          {recipe.kcal !== undefined && (
                            <strong className="act-meal-kcal">
                              ≈ {recipe.kcal.toLocaleString("pl-PL")} kcal
                            </strong>
                          )}
                          <ChevronRight size={17} aria-hidden="true" />
                        </button>
                      ) : null;
                    })}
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
                            noteDrafts[mealDate] ??
                            state.notes?.[mealDate] ??
                            "",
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
                </div>
                <details className="act-card act-shopping">
                  <summary className="act-shopping-toggle">
                    <strong>Lista zakupów</strong>
                    <span aria-hidden="true">
                      <span className="act-shopping-show">Pokaż</span>
                      <span className="act-shopping-hide">Ukryj</span>
                      <ChevronDown size={16} />
                    </span>
                  </summary>

                  <div className="act-week-controls">
                    <button
                      type="button"
                      className="module-quiet"
                      aria-label="Poprzedni tydzień zakupów"
                      onClick={() => setMealDate(shiftDate(mealDate, -7))}
                    >
                      <ChevronLeft size={20} aria-hidden="true" />
                    </button>
                    <strong>
                      {displayShortDate(weekStart)} –{" "}
                      {displayShortDate(shiftDate(weekStart, 6))}
                    </strong>
                    <button
                      type="button"
                      className="module-quiet"
                      aria-label="Następny tydzień zakupów"
                      onClick={() => setMealDate(shiftDate(mealDate, 7))}
                    >
                      <ChevronRight size={20} aria-hidden="true" />
                    </button>
                  </div>
                  {shoppingPending.size > 0 && (
                    <p role="status">
                      Odhaczenia zapisane na urządzeniu. Oczekują na
                      synchronizację.
                    </p>
                  )}
                  {shoppingSaveError && <p role="alert">{shoppingSaveError}</p>}
                  {!shopping.length && !shoppingError && (
                    <p>Brak produktów na ten tydzień.</p>
                  )}
                  {shoppingError && <p role="alert">{shoppingError}</p>}
                  {shopping.map(({ department, items }) => (
                    <div className="act-shopping-group" key={department}>
                      <h3>{department}</h3>
                      {items.map((item) => {
                        const key = shoppingKey(weekStart, item.id, item.unit);
                        return (
                          <label className="act-check-row" key={key}>
                            <input
                              type="checkbox"
                              checked={
                                shoppingPending.get(key)?.action.checked ??
                                state.shopping?.[key] ??
                                false
                              }
                              onChange={(e) =>
                                checkShoppingItem({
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
                        );
                      })}
                    </div>
                  ))}
                </details>
              </div>
            </>
          )}
          {section === "progress" && (
            <>
              <label className="act-date-control">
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
              <div className="act-chart-grid">
                {(["weight", "fat"] as const).map((metric) => {
                  const start =
                    range === "all" ? "0000-01-01" : monthsAgo(Number(range));
                  return (
                    <MeasureChart
                      key={metric}
                      items={state.measurements ?? []}
                      from={start}
                      metric={metric}
                      label={
                        metric === "weight" ? "Masa ciała" : "Tkanka tłuszczowa"
                      }
                      unit={metric === "weight" ? "kg" : "p.p."}
                    />
                  );
                })}
              </div>
              <section className="act-card">
                <h2>Historia pomiarów</h2>
                {state.measurements?.length ? (
                  <table className="act-data-table">
                    <thead>
                      <tr>
                        <th scope="col">Data</th>
                        <th scope="col">Masa ciała</th>
                        <th scope="col">Tkanka tłuszczowa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...state.measurements]
                        .sort((a, b) => b.date.localeCompare(a.date))
                        .map((item) => (
                          <tr key={item.date}>
                            <th scope="row">
                              <time dateTime={item.date}>
                                {displayShortDate(item.date)}{" "}
                                {item.date.slice(0, 4)}
                              </time>
                            </th>
                            <td>
                              {item.weight !== null
                                ? `${item.weight.toLocaleString("pl-PL")} kg`
                                : "—"}
                            </td>
                            <td>
                              {item.fat !== null
                                ? `${item.fat.toLocaleString("pl-PL")}%`
                                : "—"}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                ) : (
                  <p>Brak pomiarów.</p>
                )}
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
                    const input = e.currentTarget;
                    try {
                      const file = input.files?.[0];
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
                          const action =
                            parsed.data.kind === "activity-plan"
                              ? { type: "importPlan", plan: parsed.data }
                              : { type: "importPart", part: parsed.data };
                          const next = applyActivityAction(
                            state,
                            action,
                            today(),
                          );
                          const importedPlan = next.plans.at(-1) as
                            Plan | undefined;
                          setError("");
                          setPreview(parsed.data);
                          setPreviewPlan(importedPlan);
                          setPreviewUnchanged(
                            next.plans.length === state.plans.length,
                          );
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
                    } finally {
                      input.value = "";
                    }
                  }}
                />
                {previewUnchanged && preview !== undefined && (
                  <p role="status">Ten plik został już zaimportowany.</p>
                )}
                {!previewUnchanged &&
                  preview !== undefined &&
                  previewPlan &&
                  previewFrom && (
                    <>
                      <p>
                        {previewFrom <= previewPlan.end
                          ? `Zmiany obowiązują od ${previewFrom} do ${previewPlan.end}.`
                          : "Zakres pliku jest w przeszłości. Ten import nie zmieni widocznego planu."}
                      </p>
                      {previewKind === "activity-diet" ? (
                        <p>
                          Przepisy: {previewPlan.recipes.length}. Posiłki od
                          daty wejścia w życie:{" "}
                          {
                            previewPlan.meals.filter(
                              (meal) => meal.date >= previewFrom,
                            ).length
                          }
                          .
                        </p>
                      ) : (
                        <p>
                          Treningi: {previewPlan.workouts.length}.
                          {previewKind === "activity-plan" && (
                            <>
                              {" "}
                              Przepisy: {previewPlan.recipes.length}. Posiłki od
                              daty wejścia w życie:{" "}
                              {
                                previewPlan.meals.filter(
                                  (meal) => meal.date >= previewFrom,
                                ).length
                              }
                              .
                            </>
                          )}
                        </p>
                      )}
                      {previewChanges && (
                        <p>
                          Zmiany w harmonogramie: dodane {previewChanges.added},
                          zmienione {previewChanges.changed}, usunięte{" "}
                          {previewChanges.removed}.
                        </p>
                      )}
                      <p>
                        Zapisane sesje i dane z wcześniejszych dni zostaną
                        zachowane.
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
                              previewKind === "activity-plan"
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
                    Europe/Warsaw, rzeczywistych dat, stabilnych identyfikatorów
                    i najwyżej jednej aktywności dziennie. Składniki podaj dla
                    jednej osoby z jednostkami. Nie wymyślaj brakujących
                    informacji.
                  </p>
                  <h3>Analiza okresu</h3>
                  <p>
                    Przeanalizuj eksport, oddziel plan od zapisanych wyników.
                    Nie zakładaj wykonania każdej serii, zwłaszcza przy ocenie
                    1. Uwzględnij chorobę, pominięcia, kroki, spacery, pomiary i
                    notatki. Jadłospis nie jest rejestrem spożycia.
                  </p>
                  <h3>Kolejny plan</h3>
                  <p>
                    Na podstawie analizy i obowiązującego planu przygotuj
                    kolejny pakiet zgodny ze schematem. Zachowaj identyfikatory
                    ćwiczeń i składników. Nadaj pakietowi nowy identyfikator i
                    użyj dat przyszłego okresu. Uwzględnij limity i dni choroby.
                    Nie dopisuj wyników z przeszłości.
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
                    try {
                      const result = exportAnalysis(state, from, to, {
                        includePreviousResults,
                      });
                      const url = URL.createObjectURL(
                        new Blob([JSON.stringify(result, null, 2)], {
                          type: "application/json",
                        }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `aktywnosc-analiza-${from}_${to}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      setError("");
                    } catch (error) {
                      setError((error as Error).message);
                    }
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
                              ...(state.measurements ?? []).map((x) => x.date),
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
                  <label className="act-check-row">
                    <input
                      type="checkbox"
                      checked={includePreviousResults}
                      onChange={(event) =>
                        setIncludePreviousResults(event.target.checked)
                      }
                    />
                    Dołącz ostatni wynik każdego ćwiczenia sprzed okresu
                  </label>
                  <button>Pobierz dane</button>
                </form>
              </section>
              <section className="act-card">
                <h2>Kroki ze Zdrowia</h2>
                <p>
                  Skrót powinien przesłać dzienną sumę jako JSON: date i count.
                  Uruchomienie Skrótu samo nie zmienia wyniku.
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
                <h2>Godziny suplementów</h2>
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
              </section>
            </>
          )}
        </>
      )}
      {modal && (
        <ActivityModalFeedback.Provider value={{ error, busy }}>
          {modal}
        </ActivityModalFeedback.Provider>
      )}
    </ModuleShell>
  );
}
