import type { KeyboardEvent } from "react";
import type { LocalState } from "@/shared/types";
import { tabKeyTarget } from "@/ui/tabs/tab-keys";
import { Insights } from "./Insights";
import { StatsTab } from "./stats-tab";
import { TasksTab } from "./tasks-tab";

export type Tab = "stats" | "tasks" | "insights";

export const TABS: readonly Tab[] =
  import.meta.env.WXT_PRO_PREVIEW === "true"
    ? ["stats", "tasks", "insights"]
    : ["stats", "tasks"];

const TAB_LABEL: Record<Tab, string> = {
  stats: "Stats",
  tasks: "Tasks",
  insights: "Insights",
};

function onTabKeyDown(
  event: KeyboardEvent<HTMLButtonElement>,
  value: Tab,
  onTab: (tab: Tab) => void,
) {
  const next = tabKeyTarget(event.key, TABS.indexOf(value), TABS.length);
  if (next === null) return;
  const target = TABS[next];
  if (!target) return;
  event.preventDefault();
  onTab(target);
  document.getElementById(`tab-${target}`)?.focus();
}

export function HistoryTabs({
  tab,
  onTab,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
}) {
  return (
    <div
      className="plover-tabs history-tabs"
      role="tablist"
      aria-label="History view"
    >
      {TABS.map((value) => (
        <button
          key={value}
          type="button"
          role="tab"
          id={`tab-${value}`}
          aria-selected={tab === value}
          aria-controls="history-panel"
          tabIndex={tab === value ? 0 : -1}
          className="plover-tab"
          onClick={() => onTab(value)}
          onKeyDown={(event) => onTabKeyDown(event, value, onTab)}
        >
          {TAB_LABEL[value]}
        </button>
      ))}
    </div>
  );
}

function TabContent({
  tab,
  local,
  now,
  stamp,
}: {
  tab: Tab;
  local: LocalState;
  now: number;
  stamp: string;
}) {
  if (tab === "insights")
    return (
      <Insights
        key={local.plan.plan + stamp}
        quiet={local.timer.phase === "work" || local.transient.checkInPending}
        sessions={local.sessions}
        tasks={local.tasks}
      />
    );
  if (tab === "stats")
    return <StatsTab sessions={local.sessions} tasks={local.tasks} now={now} />;
  return <TasksTab tasks={local.tasks} sessions={local.sessions} now={now} />;
}

export function HistoryPanel(props: {
  tab: Tab;
  local: LocalState;
  now: number;
  stamp: string;
}) {
  return (
    <div
      className="history-panel"
      role="tabpanel"
      id="history-panel"
      aria-labelledby={`tab-${props.tab}`}
    >
      <TabContent {...props} />
    </div>
  );
}
