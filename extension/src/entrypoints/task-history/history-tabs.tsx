import type { LocalState } from "@/shared/types";
import { FolderTabs } from "@/ui/tabs/FolderTabs";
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

const TAB_ITEMS = TABS.map((value) => ({ value, label: TAB_LABEL[value] }));

export function HistoryTabs({
  tab,
  onTab,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
}) {
  return (
    <FolderTabs
      items={TAB_ITEMS}
      value={tab}
      onChange={onTab}
      label="History view"
      idFor={(value) => `tab-${value}`}
      panelId="history-panel"
      className="history-tabs"
    />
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
