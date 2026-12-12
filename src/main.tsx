import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import Home from "./Home";
import "./styles.css";

const App = lazy(() => import("./App"));
const ActivityApp = lazy(() => import("./ActivityApp"));

const params = new URLSearchParams(location.search);
const module = params.get("module");
const budget =
  module === "budget" ||
  (module !== "activity" && (params.has("view") || params.has("period")));
const activity = module === "activity";
const theme = budget ? "#163c3b" : "#101114";
document.documentElement.classList.toggle("module-theme", !budget);
document
  .querySelector('meta[name="theme-color"]')
  ?.setAttribute("content", theme);
document.title = budget
  ? "Budżet — plan miesiąca"
  : activity
    ? "Aktywność — Moja przestrzeń"
    : "Home — Moja przestrzeń";

createRoot(document.getElementById("root")!).render(
  <Suspense
    fallback={
      <main className="module-loading" role="status">
        Ładowanie {activity ? "Aktywności" : "Budżetu"}…
      </main>
    }
  >
    {activity ? <ActivityApp /> : budget ? <App /> : <Home />}
  </Suspense>,
);
