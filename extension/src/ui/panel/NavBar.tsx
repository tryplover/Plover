import { browser } from "wxt/browser";
import { Icon } from "@/ui/visuals/Icon";
import { FolderTabs } from "@/ui/tabs/FolderTabs";
import { IconButton } from "@/ui/buttons/IconButton";

export type PanelView = "now" | "tasks" | "blocking";

const VIEWS: readonly { value: PanelView; label: string }[] = [
  { value: "now", label: "Now" },
  { value: "tasks", label: "Tasks" },
  { value: "blocking", label: "Blocking" },
];

export const VIEW_PANEL_ID = "plover-view";

function ViewTabs({
  view,
  onView,
}: {
  view: PanelView;
  onView?: (view: PanelView) => void;
}) {
  return (
    <FolderTabs
      items={VIEWS}
      value={view}
      onChange={(next) => onView?.(next)}
      label="View"
      idFor={(value) => `plover-tab-${value}`}
      panelId={VIEW_PANEL_ID}
    />
  );
}

function openHistory(): void {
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
        <IconButton
          className="is-outlined"
          label="History"
          title="History"
          onClick={openHistory}
        >
          <Icon name="history" />
        </IconButton>
      )}
      {showSettings && (
        <IconButton
          className="is-outlined"
          label="Settings"
          title="Settings"
          onClick={() => void browser.runtime.openOptionsPage()}
        >
          <Icon name="settings" size={15} strokeWidth={2.4} />
        </IconButton>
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
