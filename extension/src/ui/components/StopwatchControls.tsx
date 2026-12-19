import type { Task } from "@/shared/types";
import { useState } from "react";
import { formatStopwatch, type Stopwatch } from "@/features/stopwatch/time";
import { sendCommand, type Command } from "@/shared/messages";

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
  const [error, setError] = useState("");
  async function run(command: Command) {
    const result = await sendCommand(command);
    setError(result.ok ? "" : result.error);
  }
  return (
    <div className="plover-card plover-watch">
      {watch ? (
        <p className="plover-eyebrow">{watch.taskTitle ?? "Stopwatch"}</p>
      ) : (
        open.length > 0 && (
          <select
            aria-label="Stopwatch task"
            value={taskId ?? ""}
            onChange={(event) => setSelected(event.target.value)}
          >
            <option value="">No task</option>
            {open.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </select>
        )
      )}
      <strong className="plover-clock" role="timer" aria-label="Elapsed time">
        {formatStopwatch(watch, now)}
      </strong>
      {watch ? (
        <div className="plover-row">
          <button
            type="button"
            className="plover-btn-brand"
            onClick={() =>
              void run(
                watch.pausedAt === null
                  ? { type: "stopwatch/pause" }
                  : { type: "stopwatch/resume" },
              )
            }
          >
            {watch.pausedAt === null ? "Pause" : "Resume"}
          </button>
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={() => void run({ type: "stopwatch/stop" })}
          >
            Stop &amp; save
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="plover-btn-brand"
          onClick={() => void run({ type: "stopwatch/start", taskId })}
        >
          Start stopwatch
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
