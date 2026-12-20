import type { KeyboardEvent } from "react";
import { browser } from "wxt/browser";
import { Icon, type IconName } from "@/ui/components/Icon";
import { tabKeyTarget } from "@/ui/tab-keys";

export type PanelView = "now" | "tasks" | "blocking" | "insights";

const VIEWS: readonly { value: PanelView; label: string; icon?: IconName }[] = [
  { value: "now", label: "Timer", icon: "timer" },
  { value: "tasks", label: "Tasks" },
  { value: "blocking", label: "Blocking" },
  { value: "insights", label: "Insights" },
];

export const VIEW_PANEL_ID = "plover-view";

function viewForKey(key: string, current: PanelView): PanelView | undefined {
  const next = tabKeyTarget(
    key,
    VIEWS.findIndex((tab) => tab.value === current),
    VIEWS.length,
  );
  return next === null ? undefined : VIEWS[next]?.value;
}

function ViewTabs({
  view,
  onView,
}: {
  view: PanelView;
  onView?: (view: PanelView) => void;
}) {
  function onKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    value: PanelView,
  ) {
    const target = viewForKey(event.key, value);
    if (!target) return;
    event.preventDefault();
    onView?.(target);
    document.getElementById(`plover-tab-${target}`)?.focus();
  }

  return (
    <div className="plover-tabs" role="tablist" aria-label="View">
      {VIEWS.map(({ value, label, icon }) => (
        <button
          key={value}
          type="button"
          role="tab"
          id={`plover-tab-${value}`}
          aria-selected={view === value}
          aria-controls={VIEW_PANEL_ID}
          aria-label={icon ? label : undefined}
          title={icon ? label : undefined}
          tabIndex={view === value ? 0 : -1}
          className={icon ? "plover-tab plover-tab-icon" : "plover-tab"}
          onClick={() => onView?.(value)}
          onKeyDown={(event) => onKeyDown(event, value)}
        >
          {icon ? <Icon name={icon} size={22} strokeWidth={2.4} /> : label}
        </button>
      ))}
    </div>
  );
}

export function openHistory(): void {
  void browser.tabs.create({
    url: browser.runtime.getURL("/task-history.html"),
  });
}

function NavIcons({
  showHistory,
  showSettings,
}: {
  showHistory: boolean;
  showSettings: boolean;
}) {
  return (
    <div className="plover-nav-icons">
      {showHistory && (
        <button
          type="button"
          className="plover-btn-icon is-outlined"
          aria-label="History and Insights"
          title="History and Insights"
          onClick={openHistory}
        >
          <Icon name="history" />
        </button>
      )}
      {showSettings && (
        <button
          type="button"
          className="plover-btn-icon is-outlined"
          aria-label="Settings"
          title="Settings"
          onClick={() => void browser.runtime.openOptionsPage()}
        >
          <Icon name="settings" size={15} strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}

export function NavBar({
  view,
  onView,
  label,
  showHistory,
  showSettings,
}: {
  view?: PanelView;
  onView?: (view: PanelView) => void;
  label?: string;
  showHistory: boolean;
  showSettings: boolean;
}) {
  return (
    <nav className="plover-nav" aria-label="Plover">
      {!view && label && <p className="plover-eyebrow">{label}</p>}
      {view && <ViewTabs view={view} onView={onView} />}
      <NavIcons showHistory={showHistory} showSettings={showSettings} />
    </nav>
  );
}
