import type { ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  House,
  LayoutGrid,
  Lightbulb,
  Settings,
  Wallet,
} from "lucide-react";
import "./module-shell.css";

export const modules = {
  home: { label: "Home", icon: House, href: "/" },
  activity: { label: "Aktywność", icon: Activity, href: "?module=activity" },
  budget: { label: "Budżet", icon: Wallet, href: "?module=budget" },
  smart: { label: "Smart Home", icon: Lightbulb, href: null },
} as const;

export function ModuleNavigation({
  module,
}: {
  module: "home" | "activity" | "budget";
}) {
  return (
    <nav className="module-nav" aria-label="Moduły">
      {Object.entries(modules).map(([id, { label, icon: Icon, href }]) =>
        href ? (
          <a
            className="module-nav-link"
            key={id}
            href={href}
            aria-current={id === module ? "page" : undefined}
          >
            <Icon size={20} aria-hidden="true" /> {label}
          </a>
        ) : (
          <span
            className="module-nav-link module-unavailable"
            key={id}
            title="W przygotowaniu"
          >
            <Icon size={20} aria-hidden="true" /> {label}
            <span className="module-sr-only"> — w przygotowaniu</span>
          </span>
        ),
      )}
    </nav>
  );
}

export function ModuleShell({
  module,
  navigation,
  onSettings,
  settingsCurrent,
  children,
}: {
  module: "home" | "activity";
  navigation?: ReactNode;
  onSettings?: () => void;
  settingsCurrent?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`module-shell ${module === "activity" ? "act-root" : "home-root"}`}
    >
      <aside className="module-sidebar">
        <div className="module-brand">
          <span>
            <LayoutGrid size={18} aria-hidden="true" />
          </span>
          Moja przestrzeń
        </div>
        <ModuleNavigation module={module} />
        {navigation && (
          <nav
            className="module-nav module-nav-sections"
            aria-label="Sekcje Aktywności"
          >
            <p>Aktywność</p>
            {navigation}
          </nav>
        )}
      </aside>
      <div className="module-surface">
        <header className="module-topbar">
          <div className="module-breadcrumbs">
            {module === "activity" && (
              <a className="module-quiet" href="/">
                <ArrowLeft size={18} aria-hidden="true" /> Home
              </a>
            )}
            <span>{module === "home" ? "Pulpit aplikacji" : "Aktywność"}</span>
          </div>
          {onSettings && (
            <button
              type="button"
              className="module-quiet"
              aria-label={
                module === "home" ? "Ustawienia Home" : "Ustawienia Aktywności"
              }
              aria-current={settingsCurrent ? "page" : undefined}
              aria-haspopup={module === "home" ? "dialog" : undefined}
              onClick={onSettings}
            >
              <Settings size={19} aria-hidden="true" />
            </button>
          )}
        </header>
        <main className="module-content">{children}</main>
        {navigation && (
          <nav className="module-bottom" aria-label="Sekcje Aktywności">
            {navigation}
          </nav>
        )}
      </div>
    </div>
  );
}
