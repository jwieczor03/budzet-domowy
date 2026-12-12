import { createRoot } from "react-dom/client";
import App from "./App";
import { lazy, Suspense } from "react";
const ActivityApp = lazy(() => import("./ActivityApp"));
import "./styles.css";
import "./activity.css";

const params = new URLSearchParams(location.search);
const module = params.get("module");
const hasBudgetLink = params.has("view") || params.has("period");
const content =
  module === "activity" ? (
    <Suspense
      fallback={<div className="module-home">Ładowanie Aktywności…</div>}
    >
      <ActivityApp />
    </Suspense>
  ) : module === "budget" || hasBudgetLink ? (
    <App />
  ) : (
    <div className="module-home">
      <main>
        <h1>Wybierz moduł</h1>
        <p>Co chcesz dziś zrobić?</p>
        <div className="tiles">
          <a href="?module=budget">
            <strong>Budżet</strong>Twoje finanse i plany
          </a>
          <a href="?module=activity">
            <strong>Aktywność</strong>Ruch, jedzenie i postępy
          </a>
        </div>
      </main>
    </div>
  );
createRoot(document.getElementById("root")!).render(content);
