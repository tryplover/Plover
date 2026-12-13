import { useState } from "react";
import { formatStopwatch, type Stopwatch } from "@/features/stopwatch/time";
import { sendCommand, type Command } from "@/shared/messages";

export function StopwatchControls({
  watch,
  now,
}: {
  watch: Stopwatch | null;
  now: number;
}) {
  const [error, setError] = useState("");
  async function run(command: Command) {
    const result = await sendCommand(command);
    setError(result.ok ? "" : result.error);
  }
  return (
    <div className="plover-card plover-watch">
      <strong role="timer" aria-label="Elapsed time">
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
            Stop
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="plover-btn-brand"
          onClick={() => void run({ type: "stopwatch/start" })}
        >
          Start stopwatch
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
