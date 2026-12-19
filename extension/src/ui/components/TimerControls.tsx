import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { sendCommand } from "@/shared/messages";
import { remainingSeconds } from "@/features/timer/machine";
import { phaseProgress, type PhaseTiming } from "@/features/timer/progress";
import type { TimerState } from "@/features/timer/types";
import { Icon } from "@/ui/components/Icon";

const PHASE_LABEL = {
  idle: "Idle",
  work: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
} as const;

const PHASE_NOUN = {
  idle: "",
  work: "focus",
  shortBreak: "short break",
  longBreak: "long break",
} as const;

const READY_LABEL = "Ready for the next block?";

export function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const DASH = 0.018;
const GAP = 0.012;

function pausedDashes(progress: number): string {
  const n = Math.max(1, Math.round(progress / (DASH + GAP)));
  return `${Array.from({ length: n }, () => `${DASH} ${GAP}`).join(" ")} 0 1`;
}

function ringText(
  timer: TimerState,
  now: number,
  awaitingStart: boolean,
): string {
  const minutes = Math.max(1, Math.ceil(remainingSeconds(timer, now) / 60));
  const unit = minutes === 1 ? "minute" : "minutes";
  if (awaitingStart) return `${minutes} ${unit}, ready to start`;
  const text = `${minutes} ${unit} left of ${PHASE_NOUN[timer.phase]}`;
  return timer.pausedAt !== null ? `Paused, ${text}` : text;
}

export function TimerControls({
  timer,
  timing,
  now,
  buddy,
  canPark = false,
  onDone,
  autoFocusPause = false,
  focusStart = true,
  awaitingStart = false,
}: {
  timer: TimerState;
  timing: PhaseTiming;
  now: number;
  buddy?: ReactNode;
  canPark?: boolean;
  onDone?: () => void;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus only when the start prompt appears, not when focusStart changes
  }, [awaitingStart]);
  const progress = awaitingStart ? 0 : phaseProgress(timer, timing, now);
  const seconds = remainingSeconds(timer, now);
  const isBreak = timer.phase === "shortBreak" || timer.phase === "longBreak";
  const phaseLabel = awaitingStart
    ? READY_LABEL
    : paused
      ? "Paused"
      : PHASE_LABEL[timer.phase];
  const playLabel = awaitingStart ? "Start" : paused ? "Resume" : "Pause";
  const skipLabel = isBreak ? "Skip break" : "Skip to break";
  return (
    <div className="plover-run">
      {buddy && <div className="plover-peek">{buddy}</div>}
      <div className="plover-timer plover-card">
        <div
          className="plover-ring"
          role="progressbar"
          aria-label="Block progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-valuetext={ringText(timer, now, awaitingStart)}
        >
          <svg viewBox="0 0 188 188" aria-hidden="true">
            <circle className="plover-ring-track" cx="94" cy="94" r="74" />
            {progress > 0 && (
              <circle
                key={paused ? "paused" : "running"}
                className={`plover-ring-fill${isBreak ? " is-break" : ""}${paused ? " is-paused" : ""}`}
                cx="94"
                cy="94"
                r="74"
                pathLength={1}
                strokeDasharray={paused ? pausedDashes(progress) : 1}
                strokeDashoffset={paused ? 0 : 1 - progress}
              />
            )}
            <circle className="plover-ring-outline" cx="94" cy="94" r="85" />
            <circle className="plover-ring-inner" cx="94" cy="94" r="63" />
          </svg>
          <div className="plover-ring-text">
            <p className="plover-clock" aria-live="off">
              {formatClock(seconds)}
            </p>
            <p
              className={`plover-phase${isBreak || paused ? "" : " is-focus"}`}
            >
              {phaseLabel}
            </p>
          </div>
        </div>
        <div className="plover-timer-side">
          <div className="plover-timer-controls">
            {!awaitingStart && (
              <button
                type="button"
                className="plover-btn-icon is-outlined"
                aria-label={skipLabel}
                title={skipLabel}
                onClick={() => void sendCommand({ type: "timer/skip" })}
              >
                <Icon name="skip" size={17} strokeWidth={2.6} />
              </button>
            )}
            <button
              ref={pauseRef}
              data-focus-target="timer"
              type="button"
              className="plover-btn-round"
              aria-label={playLabel}
              title={playLabel}
              onClick={() =>
                void sendCommand({
                  type: paused ? "timer/resume" : "timer/pause",
                })
              }
            >
              <Icon
                name={paused ? "play" : "pause"}
                filled
                size={24}
                strokeWidth={paused ? 2 : 3.4}
              />
            </button>
            {onDone ? (
              <button
                type="button"
                className="plover-btn-icon is-outlined"
                aria-label="Mark task done"
                title="Mark task done"
                onClick={onDone}
              >
                <Icon name="check" size={18} strokeWidth={2.8} />
              </button>
            ) : (
              <button
                type="button"
                className="plover-btn-icon is-outlined"
                aria-label="Stop"
                title="Stop"
                onClick={() => void sendCommand({ type: "timer/stop" })}
              >
                <Icon name="stop" size={17} strokeWidth={2.6} />
              </button>
            )}
          </div>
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
    </div>
  );
}
