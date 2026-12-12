import { createRoot } from "react-dom/client";
import Home from "./Home";
import "./styles.css";

const params = new URLSearchParams(location.search);
const module = params.get("module");
const budget =
  module === "budget" ||
  (module !== "activity" && (params.has("view") || params.has("period")));
const activity = module === "activity";
document.documentElement.classList.toggle("budget-theme", budget);
document.documentElement.classList.toggle("module-theme", !budget);
document.title = budget
  ? "Budżet — plan miesiąca"
  : activity
    ? "Aktywność — Moja przestrzeń"
    : "Home — Moja przestrzeń";

const root = createRoot(document.getElementById("root")!);

async function openModule() {
  try {
    const Module = activity
      ? (await import("./ActivityApp")).default
      : budget
        ? (await import("./App")).default
        : Home;
    root.render(<Module />);
  } catch (error) {
    console.error("Nie udało się załadować widoku.", error);
    root.render(
      <main className="module-launch">
        <p role="alert">Nie udało się załadować widoku.</p>
        <a href={location.href}>Odśwież stronę</a>
      </main>,
    );
  }
}

void openModule();
