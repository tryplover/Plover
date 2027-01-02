import type { Task } from "@/shared/types";
import type { Command } from "@/shared/messages";
import { useState } from "react";
import { PRO_FEATURE_NOTE } from "@/features/plan/limits";
import { formatStopwatch, type Stopwatch } from "@/features/stopwatch/time";
import { UpgradeNote } from "@/ui/components/UpgradeNote";
import { useCommand } from "@/ui/hooks/useCommand";

type RunCommand = (command: Command) => Promise<boolean>;

function StopwatchHeader({
  watch,
  open,
  taskId,
  onSelect,
}: {
  watch: Stopwatch | null;
  open: Task[];
  taskId: string | undefined;
  onSelect: (id: string) => void;
}) {
  if (watch) {
    const title = watch.taskTitle ?? "Stopwatch";
    return (
      <p className="plover-eyebrow" title={title}>
        {title}
      </p>
    );
  }
  if (open.length === 0) return null;
  return (
    <select
      aria-label="Stopwatch task"
      value={taskId ?? ""}
      onChange={(event) => onSelect(event.target.value)}
    >
      <option value="">No task</option>
      {open.map((task) => (
        <option key={task.id} value={task.id}>
          {task.title}
        </option>
      ))}
    </select>
  );
}

function RunningButtons({ watch, run }: { watch: Stopwatch; run: RunCommand }) {
  const paused = watch.pausedAt !== null;
  return (
    <div className="plover-row">
      <button
        type="button"
        className="plover-btn-brand"
        onClick={() =>
          void run({ type: paused ? "stopwatch/resume" : "stopwatch/pause" })
        }
      >
        {paused ? "Resume" : "Pause"}
      </button>
      <button
        type="button"
        className="plover-btn-secondary"
        onClick={() => void run({ type: "stopwatch/stop" })}
      >
        Stop &amp; save
      </button>
    </div>
  );
}

function StartButton({
  canStart,
  onStart,
}: {
  canStart: boolean;
  onStart: () => void;
}) {
  if (!canStart) return <UpgradeNote message={PRO_FEATURE_NOTE.stopwatch} />;
  return (
    <button type="button" className="plover-btn-brand" onClick={onStart}>
      Start stopwatch
    </button>
  );
}

export function StopwatchControls({
  tasks,
  watch,
  now,
  canStart,
}: {
  tasks: Task[];
  watch: Stopwatch | null;
  now: number;
  canStart: boolean;
}) {
  const [selected, setSelected] = useState("");
  const open = tasks.filter((task) => task.doneAt === null);
  const taskId = open.find((task) => task.id === selected)?.id;
  const { run, error } = useCommand();
  return (
    <div className="plover-card plover-watch">
      {(watch || canStart) && (
        <StopwatchHeader
          watch={watch}
          open={open}
          taskId={taskId}
          onSelect={setSelected}
        />
      )}
      <strong className="plover-clock" role="timer" aria-label="Elapsed time">
        {formatStopwatch(watch, now)}
      </strong>
      {watch ? (
        <RunningButtons watch={watch} run={run} />
      ) : (
        <StartButton
          canStart={canStart}
          onStart={() => void run({ type: "stopwatch/start", taskId })}
        />
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
