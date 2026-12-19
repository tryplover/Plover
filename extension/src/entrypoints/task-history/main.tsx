import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { createRoot } from "react-dom/client";
import { toCsv } from "@/features/stats/export-csv";
import { summarize } from "@/features/stats/stats";
import { formatDuration } from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";
import { sendCommand } from "@/shared/messages";
import { Room } from "@/ui/components/Room";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { tabKeyTarget } from "@/ui/tab-keys";
import { applyStoredTheme } from "@/ui/theme";
import { Insights } from "./Insights";
import { StatsTab } from "./stats-tab";
import { TasksTab } from "./tasks-tab";
import "@/ui/base.css";
import "./task-history.css";

type Tab = "stats" | "tasks" | "insights";

const TABS: readonly Tab[] =
  import.meta.env.WXT_PRO_PREVIEW === "true"
    ? ["stats", "tasks", "insights"]
    : ["stats", "tasks"];

const FLOOR_Y = 118;

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function History() {
  const { local, now, ready } = useExtensionState();
  const [tab, setTab] = useState<Tab>("stats");
  const [confirmClear, setConfirmClear] = useState(false);
  const [alsoStats, setAlsoStats] = useState(false);
  const clearRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  useEffect(() => {
    if (confirmClear) {
      wasConfirming.current = true;
      cancelRef.current?.focus();
    } else if (wasConfirming.current) {
      wasConfirming.current = false;
      clearRef.current?.focus();
    }
  }, [confirmClear]);

  if (!ready) return null;

  const doneTasks = local.tasks.filter((t) => t.doneAt !== null);
  const totals = summarize(
    local.sessions,
    local.tasks,
    0,
    Number.POSITIVE_INFINITY,
  );
  const stamp = new Date(now).toLocaleDateString("en-CA");

  function onTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, value: Tab) {
    const next = tabKeyTarget(e.key, TABS.indexOf(value), TABS.length);
    if (next === null) return;
    const target = TABS[next];
    if (!target) return;
    e.preventDefault();
    setTab(target);
    document.getElementById(`tab-${target}`)?.focus();
  }

  function exportJson() {
    download(
      `plover-sessions-${stamp}.json`,
      "application/json",
      JSON.stringify(
        {
          exportedAt: new Date(now).toISOString(),
          tasks: local.tasks,
          sessions: local.sessions,
        },
        null,
        2,
      ),
    );
  }

  const canClear = doneTasks.length > 0 || local.sessions.length > 0;

  return (
    <main className="plover-page history">
      <div className="history-stage">
        <Room
          floorY={FLOOR_Y}
          className="history-room"
          tabs={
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
                  onClick={() => setTab(value)}
                  onKeyDown={(e) => onTabKeyDown(e, value)}
                >
                  {value === "stats"
                    ? "Stats"
                    : value === "tasks"
                      ? "Tasks"
                      : "Insights"}
                </button>
              ))}
            </div>
          }
        >
          {tab === "insights" ? (
            <header className="history-header">
              <p className="plover-eyebrow">History</p>
              <h1 className="plover-page-title">Productivity insights</h1>
              <p className="history-summary">Focus time on this device</p>
            </header>
          ) : (
            <header className="history-header">
              <p className="plover-eyebrow">History · All time</p>
              <h1 className="plover-page-title">What you've done</h1>
              <p className="history-summary">
                {`${plural(totals.tasksDone, "task")} finished · ${plural(totals.pomodoros, "focus block")} · ${formatDuration(totals.focusMs)} focused`}
              </p>
            </header>
          )}
          <div
            className="history-panel"
            role="tabpanel"
            id="history-panel"
            aria-labelledby={`tab-${tab}`}
          >
            {tab === "insights" ? (
              <Insights
                key={local.plan.plan + stamp}
                quiet={
                  local.timer.phase === "work" || local.transient.checkInPending
                }
                sessions={local.sessions}
                tasks={local.tasks}
              />
            ) : tab === "stats" ? (
              <StatsTab
                sessions={local.sessions}
                tasks={local.tasks}
                now={now}
              />
            ) : (
              <TasksTab
                tasks={local.tasks}
                sessions={local.sessions}
                now={now}
              />
            )}
          </div>
          <footer className="history-footer">
            <div className="history-actions plover-card-actions">
              <button
                type="button"
                className="plover-btn-secondary"
                onClick={() =>
                  download(
                    `plover-sessions-${stamp}.csv`,
                    "text/csv",
                    toCsv(local.sessions),
                  )
                }
              >
                Download CSV
              </button>
              <button
                type="button"
                className="plover-btn-secondary"
                onClick={exportJson}
              >
                Download JSON
              </button>
              {canClear && !confirmClear && (
                <button
                  ref={clearRef}
                  type="button"
                  className="plover-btn-danger"
                  onClick={() => setConfirmClear(true)}
                >
                  Clear history
                </button>
              )}
            </div>
            {confirmClear && canClear && (
              <div
                className="history-clear-confirm plover-card"
                role="group"
                aria-label="Confirm clear history"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setConfirmClear(false);
                    setAlsoStats(false);
                  }
                }}
              >
                <p>
                  {doneTasks.length === 0
                    ? "Clear your focus history? This can't be undone."
                    : `Delete all ${plural(doneTasks.length, "finished task")}? This can't be undone.`}
                </p>
                {doneTasks.length > 0 && (
                  <label className="history-check">
                    <input
                      type="checkbox"
                      checked={alsoStats}
                      onChange={(e) => setAlsoStats(e.target.checked)}
                    />
                    Also clear focus stats
                  </label>
                )}
                <div className="history-actions plover-card-actions">
                  <button
                    type="button"
                    className="plover-btn-danger"
                    onClick={() => {
                      setConfirmClear(false);
                      if (doneTasks.length > 0) {
                        void sendCommand({ type: "task/clearDone" });
                      }
                      if (doneTasks.length === 0 || alsoStats) {
                        void sendCommand({ type: "stats/clear" });
                      }
                      setAlsoStats(false);
                    }}
                  >
                    Clear
                  </button>
                  <button
                    ref={cancelRef}
                    type="button"
                    className="plover-btn-secondary"
                    onClick={() => {
                      setConfirmClear(false);
                      setAlsoStats(false);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </footer>
        </Room>
      </div>
    </main>
  );
}

applyStoredTheme();
void sendCommand({ type: "usage/opened", surface: "history" });
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<History />);
}
