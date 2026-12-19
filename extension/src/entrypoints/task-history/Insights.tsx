import { useEffect, useState } from "react";
import {
  INSIGHTS_PORT,
  type InsightsSnapshot,
} from "@/features/stats/insights";
import { browser } from "wxt/browser";
import type { Session, Task } from "@/shared/types";
import { Period } from "./insights-period";
import "./insights.css";

interface Result {
  page: number;
  data: InsightsSnapshot;
}

function useInsightsSnapshot(page: number, sessions: Session[], tasks: Task[]) {
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const port = browser.runtime.connect({ name: INSIGHTS_PORT });
    let pending = true;
    port.onMessage.addListener((data: InsightsSnapshot) => {
      if (!pending) return;
      pending = false;
      setFailed(false);
      setResult({ page: data.paid ? page : 0, data });
      port.disconnect();
    });
    port.onDisconnect.addListener(() => {
      if (pending) setFailed(true);
    });
    port.postMessage(page);
    return () => {
      pending = false;
      port.disconnect();
    };
  }, [page, sessions, tasks]);
  return { result, failed };
}

export function Insights({
  sessions,
  tasks,
  quiet,
}: {
  sessions: Session[];
  tasks: Task[];
  quiet: boolean;
}) {
  const [page, setPage] = useState(0);
  const { result, failed } = useInsightsSnapshot(page, sessions, tasks);
  if (failed)
    return (
      <p role="alert">Could not load insights. Reload History to try again.</p>
    );
  if (!result) return <p role="status">Loading insights…</p>;
  return <Period {...result} quiet={quiet} setPage={setPage} />;
}
