import { formatDuration } from "@/features/tasks/history";
import { plural } from "@/features/tasks/parking";
import {
  clockLabel,
  cycleRangeLabel,
  cycleTaskTitles,
  type Cycle,
} from "@/features/stats/cycles";
import type { Session } from "@/shared/types";

const PHASE_LABEL: Record<Session["phase"], string> = {
  work: "Work",
  shortBreak: "Short break",
  longBreak: "Long break",
};

const DENSE_STRIP = 40;

function segmentDuration(segment: Session): number {
  return Math.max(
    0,
    segment.endedAt - segment.startedAt - (segment.pausedMs ?? 0),
  );
}

function segmentSpan(segment: Session): number {
  return Math.max(segment.endedAt - segment.startedAt, 1);
}

function stopwatchFocus(focusMs: number): string {
  return focusMs < 60000
    ? Math.floor(focusMs / 1000) + " s"
    : formatDuration(focusMs);
}

function StopwatchCard({ cycle, watch }: { cycle: Cycle; watch: Session }) {
  return (
    <li className="history-row">
      <p className="history-title">
        {cycleRangeLabel(cycle.startedAt, cycle.endedAt)}
      </p>
      <p className="history-meta">
        Stopwatch · {stopwatchFocus(cycle.focusMs)} focus
      </p>
      <p className="history-meta">{watch.taskTitle ?? "Unassigned"}</p>
    </li>
  );
}

function CycleStrip({ segments }: { segments: Session[] }) {
  const total = segments.reduce(
    (sum, segment) => sum + segmentSpan(segment),
    0,
  );
  return (
    <div
      className="cycle-strip"
      aria-hidden="true"
      style={{ gap: segments.length > DENSE_STRIP ? 1 : 2 }}
    >
      {segments.map((segment) => (
        <span
          key={segment.id}
          className={`cycle-seg cycle-seg-${segment.phase}${segment.skipped || !segment.completed ? " cycle-seg-cut" : ""}`}
          style={{ flex: `${segmentSpan(segment) / total} 1 0` }}
        />
      ))}
    </div>
  );
}

function SegmentList({ segments }: { segments: Session[] }) {
  return (
    <ul className="history-steps">
      {segments.map((segment) => (
        <li key={segment.id}>
          {`${PHASE_LABEL[segment.phase]} · ${clockLabel(segment.startedAt)}–${clockLabel(segment.endedAt)} · ${formatDuration(segmentDuration(segment))}${segment.skipped ? " (skipped)" : ""}`}
        </li>
      ))}
    </ul>
  );
}

export function CycleCard({ cycle }: { cycle: Cycle }) {
  const watch = cycle.segments[0];
  if (watch?.mode === "stopwatch")
    return <StopwatchCard cycle={cycle} watch={watch} />;
  const range = cycleRangeLabel(cycle.startedAt, cycle.endedAt);
  const titles = cycleTaskTitles(cycle);
  return (
    <li className="history-row">
      <p className="history-title">{range}</p>
      <p className="history-meta">
        {`${plural(cycle.pomodoros, "pomodoro")} · ${plural(cycle.breaks, "break")} · ${formatDuration(cycle.focusMs)} focus`}
      </p>
      {titles.length > 0 && <p className="history-meta">{titles.join(", ")}</p>}
      <CycleStrip segments={cycle.segments} />
      <details className="cycle-blocks">
        <summary aria-label={`Blocks for ${range}`}>Blocks</summary>
        <SegmentList segments={cycle.segments} />
      </details>
    </li>
  );
}
