import { remainingSeconds } from "@/features/timer/machine";
import { formatClock } from "@/features/timer/clock";
import { phaseProgress, type PhaseTiming } from "@/features/timer/progress";
import type { TimerState } from "@/features/timer/types";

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

const DASH = 0.018;
const GAP = 0.012;

function pausedDashes(progress: number): string {
  const count = Math.max(1, Math.round(progress / (DASH + GAP)));
  return `${Array.from({ length: count }, () => `${DASH} ${GAP}`).join(" ")} 0 1`;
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

function phaseLabelFor(timer: TimerState, awaitingStart: boolean): string {
  if (awaitingStart) return READY_LABEL;
  if (timer.pausedAt !== null) return "Paused";
  return PHASE_LABEL[timer.phase];
}

export function isBreakPhase(timer: TimerState): boolean {
  return timer.phase === "shortBreak" || timer.phase === "longBreak";
}

function RingFill({
  progress,
  isBreak,
  paused,
}: {
  progress: number;
  isBreak: boolean;
  paused: boolean;
}) {
  return (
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
  );
}

function RingFace({
  progress,
  isBreak,
  paused,
}: {
  progress: number;
  isBreak: boolean;
  paused: boolean;
}) {
  return (
    <svg viewBox="0 0 188 188" aria-hidden="true">
      <circle className="plover-ring-track" cx="94" cy="94" r="74" />
      {progress > 0 && (
        <RingFill progress={progress} isBreak={isBreak} paused={paused} />
      )}
      <circle className="plover-ring-outline" cx="94" cy="94" r="85" />
      <circle className="plover-ring-inner" cx="94" cy="94" r="63" />
    </svg>
  );
}

interface TimerRingProps {
  timer: TimerState;
  timing: PhaseTiming;
  now: number;
  awaitingStart: boolean;
}

export function TimerRing({
  timer,
  timing,
  now,
  awaitingStart,
}: TimerRingProps) {
  const paused = timer.pausedAt !== null;
  const isBreak = isBreakPhase(timer);
  const progress = awaitingStart ? 0 : phaseProgress(timer, timing, now);
  return (
    <div
      className="plover-ring"
      role="progressbar"
      aria-label="Block progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      aria-valuetext={ringText(timer, now, awaitingStart)}
    >
      <RingFace progress={progress} isBreak={isBreak} paused={paused} />
      <div className="plover-ring-text">
        <p className="plover-clock" aria-live="off">
          {formatClock(remainingSeconds(timer, now))}
        </p>
        <p className={`plover-phase${isBreak || paused ? "" : " is-focus"}`}>
          {phaseLabelFor(timer, awaitingStart)}
        </p>
      </div>
    </div>
  );
}
