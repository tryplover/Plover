import type { KeyboardEvent, ReactNode } from "react";
import { browser } from "wxt/browser";
import { Icon } from "@/ui/components/Icon";
import { tabKeyTarget } from "@/ui/tab-keys";

export type PanelView = "now" | "tasks" | "blocking";

export const VIEWS: readonly { value: PanelView; label: string }[] = [
  { value: "now", label: "Now" },
  { value: "tasks", label: "Tasks" },
  { value: "blocking", label: "Blocking" },
];

export const VIEW_PANEL_ID = "plover-view";

export function NavBar({
  view,
  onView,
  label,
  stopwatch,
  showHistory,
  showSettings,
}: {
  view?: PanelView;
  onView?: (view: PanelView) => void;
  label?: string;
  stopwatch?: ReactNode;
  showHistory: boolean;
  showSettings: boolean;
}) {
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, value: PanelView) {
    const next = tabKeyTarget(
      e.key,
      VIEWS.findIndex((v) => v.value === value),
      VIEWS.length,
    );
    const target = next === null ? undefined : VIEWS[next];
    if (!target) return;
    e.preventDefault();
    onView?.(target.value);
    document.getElementById(`plover-tab-${target.value}`)?.focus();
  }

  return (
    <nav className="plover-nav" aria-label="Plover">
      {!view && label && <p className="plover-eyebrow">{label}</p>}
      {view && (
        <div className="plover-tabs" role="tablist" aria-label="View">
          {VIEWS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`plover-tab-${value}`}
              aria-selected={view === value}
              aria-controls={VIEW_PANEL_ID}
              tabIndex={view === value ? 0 : -1}
              className="plover-tab"
              onClick={() => onView?.(value)}
              onKeyDown={(e) => onKeyDown(e, value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="plover-nav-icons">
        {stopwatch}
        {showHistory && (
          <button
            type="button"
            className="plover-btn-icon is-outlined"
            aria-label="History"
            title="History"
            onClick={() =>
              void browser.tabs.create({
                url: browser.runtime.getURL("/task-history.html"),
              })
            }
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
    </nav>
  );
}
