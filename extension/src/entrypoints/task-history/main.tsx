import { useState } from "react";
import { createRoot } from "react-dom/client";
import { startOfDay } from "@/features/stats/days";
import { summarize } from "@/features/stats/stats";
import { sendCommand } from "@/shared/messages";
import { Room } from "@/ui/components/Room";
import { useClock } from "@/ui/hooks/useClock";
import { useStoredState } from "@/ui/hooks/useStoredState";
import { applyStoredTheme } from "@/ui/theme";
import { HistoryFooter } from "./history-footer";
import { InsightsHeader, TotalsHeader } from "./history-header";
import { HistoryPanel, HistoryTabs, type Tab } from "./history-tabs";
import "@/ui/base.css";
import "./task-history.css";

const FLOOR_Y = 118;

const readToday = () => startOfDay(Date.now());

function History() {
  const { local, ready } = useStoredState();
  const today = useClock(readToday);
  const [tab, setTab] = useState<Tab>("stats");
  if (!ready) return null;

  const totals = summarize(
    local.sessions,
    local.tasks,
    0,
    Number.POSITIVE_INFINITY,
  );
  const stamp = new Date(today).toLocaleDateString("en-CA");

  return (
    <main className="plover-page history">
      <div className="history-stage">
        <Room
          floorY={FLOOR_Y}
          className="history-room"
          tabs={<HistoryTabs tab={tab} onTab={setTab} />}
        >
          {tab === "insights" ? (
            <InsightsHeader />
          ) : (
            <TotalsHeader totals={totals} />
          )}
          <HistoryPanel tab={tab} local={local} now={today} stamp={stamp} />
          <HistoryFooter tasks={local.tasks} sessions={local.sessions} />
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
