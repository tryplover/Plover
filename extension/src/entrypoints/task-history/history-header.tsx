import type { Summary } from "@/features/stats/stats";
import { formatDuration } from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";

export function InsightsHeader() {
  return (
    <header className="history-header">
      <p className="plover-eyebrow">History</p>
      <h1 className="plover-page-title">Productivity insights</h1>
      <p className="history-summary">Focus time on this device</p>
    </header>
  );
}

export function TotalsHeader({ totals }: { totals: Summary }) {
  return (
    <header className="history-header">
      <p className="plover-eyebrow">History · All time</p>
      <h1 className="plover-page-title">What you've done</h1>
      <p className="history-summary">
        {`${plural(totals.tasksDone, "task")} finished · ${plural(totals.pomodoros, "focus block")} · ${formatDuration(totals.focusMs)} focused`}
      </p>
    </header>
  );
}
