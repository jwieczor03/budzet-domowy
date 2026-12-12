import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Settings, X } from "lucide-react";
import { ModuleShell, modules } from "./ModuleShell";
import { planForDate } from "../server/activity-plan-revisions.mjs";
import { displayDate, today, warsawZone } from "./activity-display";

type ActivityPreview = { text: string; updatedAt?: number };
const previewCacheKey = "activity-home-preview-v1";
const tablet = "(681px <= width <= 940px)";

function useActivityPreview(date: string) {
  const [preview, setPreview] = useState<ActivityPreview>();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/activity/state", {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Podgląd niedostępny");
        const { state } = await response.json();
        if (controller.signal.aborted) return;
        const entry = state.entries.find(
          (item: { date: string }) => item.date === date,
        );
        const plan = planForDate(state, date, "schedule");
        const completed =
          entry &&
          state.sessions?.some(
            (item: { activityId: string; status: string }) =>
              item.activityId === entry.id && item.status === "completed",
          );
        let text = plan ? "Dzień odpoczynku" : "Brak planu na dziś";
        if (entry)
          text = completed
            ? `${entry.title} · ukończono`
            : `${entry.title} · ${entry.time}`;
        if (state.illness.includes(date)) text = "Dzień choroby";
        setPreview({ text });
        try {
          sessionStorage.setItem(
            previewCacheKey,
            JSON.stringify({ date, text, updatedAt: Date.now() }),
          );
        } catch {
          // The live preview also works when storage is disabled.
        }
      } catch {
        if (controller.signal.aborted) return;
        try {
          const stored = JSON.parse(
            sessionStorage.getItem(previewCacheKey) ?? "null",
          );
          if (
            stored?.date === date &&
            typeof stored.text === "string" &&
            Number.isFinite(stored.updatedAt)
          ) {
            setPreview(stored);
            return;
          }
        } catch {
          // A cached preview is optional.
        }
        setPreview({ text: "Podgląd niedostępny" });
      }
    }
    void load();
    return () => controller.abort();
  }, [date]);
  return preview;
}

export default function Home() {
  const date = today();
  const preview = useActivityPreview(date);
  const settings = useRef<HTMLDialogElement>(null);
  const [tabletLayout, setTabletLayout] = useState(
    () => matchMedia(tablet).matches,
  );
  useEffect(() => {
    const query = matchMedia(tablet);
    const update = () => setTabletLayout(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const order = tabletLayout
    ? (["budget", "activity", "smart"] as const)
    : (["activity", "budget", "smart"] as const);
  const detail = {
    activity: preview?.text ?? "Ładowanie planu…",
    budget: "Obecna aplikacja",
    smart: "W przygotowaniu",
  };
  return (
    <ModuleShell module="home" onSettings={() => settings.current?.showModal()}>
      <section className="home-hero">
        <div className="home-orb" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <p className="home-date">
          <time dateTime={date}>{displayDate(date)}</time>
        </p>
        <h1>Home</h1>
        <p>Twój plan dnia, finanse i dom.</p>
      </section>
      <div className="home-grid">
        {order.map((id) => {
          const { label, icon: Icon, href } = modules[id];
          const content = (
            <>
              <span className="home-tile-top">
                <span className="module-icon">
                  <Icon size={21} aria-hidden="true" />
                </span>
                {href && <ArrowUpRight size={17} aria-hidden="true" />}
              </span>
              <span>
                <strong>{label}</strong>
                <small
                  className="home-tile-description"
                  aria-live={id === "activity" ? "polite" : undefined}
                >
                  {detail[id]}
                  {id === "activity" && preview?.updatedAt && (
                    <span className="home-preview-age">
                      Ostatni odczyt o{" "}
                      {new Intl.DateTimeFormat("pl-PL", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: warsawZone,
                      }).format(preview.updatedAt)}
                    </span>
                  )}
                </small>
              </span>
              {href && (
                <span className="home-tile-action">
                  {id === "activity" ? "Plan dnia" : "Otwórz Budżet"}
                </span>
              )}
            </>
          );
          return href ? (
            <a key={id} className={`home-tile home-tile-${id}`} href={href}>
              {content}
            </a>
          ) : (
            <div key={id} className={`home-tile home-tile-${id}`}>
              {content}
            </div>
          );
        })}
      </div>
      <dialog
        className="module-dialog"
        ref={settings}
        aria-labelledby="home-settings-title"
      >
        <header>
          <h2 id="home-settings-title">Ustawienia</h2>
          <button
            type="button"
            className="module-quiet"
            aria-label="Zamknij"
            onClick={() => settings.current?.close()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <a
          className="module-nav-link"
          href="?module=activity&activityView=settings"
        >
          <Settings size={19} aria-hidden="true" /> Ustawienia Aktywności
        </a>
        <a className="module-nav-link" href="?module=budget&view=settings">
          <Settings size={19} aria-hidden="true" /> Ustawienia Budżetu
        </a>
      </dialog>
    </ModuleShell>
  );
}
