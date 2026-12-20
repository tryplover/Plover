import { Card } from "@/ui/cards/Card";
import { Button } from "@/ui/buttons/Button";
import type { Task } from "@/shared/types";
import type { Command } from "@/shared/messages";
import { useState } from "react";
import { formatStopwatch, type Stopwatch } from "@/features/stopwatch/time";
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
  if (watch)
    return <p className="plover-eyebrow">{watch.taskTitle ?? "Stopwatch"}</p>;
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
      <Button
        variant="brand"
        onClick={() =>
          void run({ type: paused ? "stopwatch/resume" : "stopwatch/pause" })
        }
      >
        {paused ? "Resume" : "Pause"}
      </Button>
      <Button
        variant="secondary"
        onClick={() => void run({ type: "stopwatch/stop" })}
      >
        Stop &amp; save
      </Button>
    </div>
  );
}

export function StopwatchControls({
  tasks,
  watch,
  now,
}: {
  tasks: Task[];
  watch: Stopwatch | null;
  now: number;
}) {
  const [selected, setSelected] = useState("");
  const open = tasks.filter((task) => task.doneAt === null);
  const taskId = open.find((task) => task.id === selected)?.id;
  const { run, error } = useCommand();
  return (
    <Card className="plover-watch">
      <StopwatchHeader
        watch={watch}
        open={open}
        taskId={taskId}
        onSelect={setSelected}
      />
      <strong className="plover-clock" role="timer" aria-label="Elapsed time">
        {formatStopwatch(watch, now)}
      </strong>
      {watch ? (
        <RunningButtons watch={watch} run={run} />
      ) : (
        <Button
          variant="brand"
          onClick={() => void run({ type: "stopwatch/start", taskId })}
        >
          Start stopwatch
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </Card>
  );
}
