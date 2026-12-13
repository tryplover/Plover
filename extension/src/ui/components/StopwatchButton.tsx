import { useRef, useState } from "react";
import { formatStopwatch, type Stopwatch } from "@/features/stopwatch/time";
import { sendCommand } from "@/shared/messages";
import { Icon } from "./Icon";
import "./StopwatchButton.css";

export function StopwatchButton({
  watch,
  canStart,
  now,
}: {
  watch: Stopwatch | null;
  canStart: boolean;
  now: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const running = watch?.stoppedAt === null;
  if (!canStart && !running && !open) return null;
  const label = running ? "Stopwatch running" : "Stopwatch";

  async function toggle() {
    const result = await sendCommand(
      running ? { type: "stopwatch/stop" } : { type: "stopwatch/start" },
    );
    setError(result.ok ? "" : result.error);
  }

  return (
    <>
      <button
        type="button"
        className="plover-btn-icon is-outlined plover-stopwatch-launch"
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        data-running={running}
        onClick={() => {
          setError("");
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <Icon name="stopwatch" />
      </button>
      <dialog
        className="plover-stopwatch"
        ref={dialog}
        aria-labelledby="stopwatch-title"
        onClose={() => setOpen(false)}
      >
        <h2 id="stopwatch-title" className="plover-card-title">
          Stopwatch
        </h2>
        <div role="timer" aria-label="Elapsed time" className="plover-elapsed">
          {formatStopwatch(watch, now)}
        </div>
        <p>
          {running
            ? "Keeps counting when you close Plover."
            : watch
              ? "Stopped"
              : "Count up without a time limit."}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="plover-watch-actions">
          {(canStart || running) && (
            <button
              type="button"
              className="plover-btn-compact"
              onClick={() => void toggle()}
            >
              {running ? "Stop" : watch ? "Start over" : "Start"}
            </button>
          )}
          <form method="dialog">
            <button className="plover-btn-secondary">Close</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
