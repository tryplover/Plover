import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { sendCommand } from "@/shared/messages";
import { remainingSeconds } from "@/features/timer/machine";
import type { TimerState } from "@/features/timer/types";
import { Icon } from "@/ui/components/Icon";

const PHASE_LABEL = {
  idle: "Idle",
  work: "Focus block",
  shortBreak: "Short break",
  longBreak: "Long break",
} as const;

const READY_LABEL = "Ready for the next block?";

export function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TimerControls({
  timer,
  now,
  buddy,
  canPark = false,
  autoFocusPause = false,
  focusStart = true,
  awaitingStart = false,
}: {
  timer: TimerState;
  now: number;
  buddy?: ReactNode;
  canPark?: boolean;
  autoFocusPause?: boolean;
  focusStart?: boolean;
  awaitingStart?: boolean;
}) {
  const paused = timer.pausedAt !== null;
  const pauseRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (autoFocusPause && document.hasFocus()) pauseRef.current?.focus();
  }, [autoFocusPause]);
  useEffect(() => {
    if (awaitingStart && focusStart && document.hasFocus())
      pauseRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awaitingStart]);
  return (
    <div className="plover-timer plover-card">
      <div className="plover-timer-row">
        <div className="plover-timer-clock">
          <p className="plover-clock" aria-live="off">
            {formatClock(remainingSeconds(timer, now))}
          </p>
          <p className="plover-phase">
            {awaitingStart ? READY_LABEL : PHASE_LABEL[timer.phase]}
          </p>
        </div>
        {buddy}
      </div>
      <div className="plover-row">
        <button
          ref={pauseRef}
          data-focus-target="timer"
          type="button"
          className="plover-btn-compact"
          onClick={() =>
            void sendCommand({ type: paused ? "timer/resume" : "timer/pause" })
          }
        >
          {awaitingStart ? "Start" : paused ? "Resume" : "Pause"}
        </button>
        {!awaitingStart && (
          <button
            type="button"
            className="plover-btn-icon is-outlined"
            aria-label="Skip"
            title="Skip"
            onClick={() => void sendCommand({ type: "timer/skip" })}
          >
            <Icon name="skip" />
          </button>
        )}
        <button
          type="button"
          className="plover-btn-icon is-outlined"
          aria-label="Stop"
          title="Stop"
          onClick={() => void sendCommand({ type: "timer/stop" })}
        >
          <Icon name="stop" />
        </button>
        {canPark && (
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={() => void sendCommand({ type: "task/park" })}
          >
            Save for later
          </button>
        )}
      </div>
    </div>
  );
}
