import type { TimerState, TimerTransition } from "@/features/timer/types";
import type { Session, Transient } from "@/shared/types";

const MIN_SESSION_MS = 1000;

export interface BookkeepingInput {
  phaseStartedAt: number | null;
  activeTaskId: string | null;
  activeTaskTitle: string | null;
  cycleId: string | null;
  phasePausedMs: number;
  hasOpenStep: boolean;
  sessions: Session[];
  transient: Transient;
}

export interface Bookkeeping {
  phaseStartedAt: number | null;
  cycleId: string | null;
  phasePausedMs: number;
  sessions: Session[];
  transient: Transient;
}

export interface BookkeepingContext {
  nowMs: number;
  newId: () => string;
  reason?: "skip";
}

function hasEvent(
  transition: TimerTransition,
  type: TimerTransition["events"][number]["type"],
): boolean {
  return transition.events.some((event) => event.type === type);
}

function endedPhaseCompleted(
  prev: TimerState,
  transition: TimerTransition,
  reason?: "skip",
): boolean {
  if (prev.phase === "work")
    return hasEvent(transition, "work-block-completed");
  return (
    reason !== "skip" &&
    !hasEvent(transition, "stopped") &&
    transition.state.phase !== "idle"
  );
}

function isTooShort(
  stored: BookkeepingInput,
  completed: boolean,
  startedAt: number,
  endedAt: number,
): boolean {
  return (
    !completed &&
    stored.phaseStartedAt !== null &&
    endedAt - startedAt < MIN_SESSION_MS
  );
}

function recordedSession(
  prev: TimerState,
  transition: TimerTransition,
  stored: BookkeepingInput,
  context: BookkeepingContext,
): Session | null {
  if (prev.phase === "idle") return null;
  const phaseChanged =
    transition.state.phase !== prev.phase ||
    hasEvent(transition, "phase-started");
  if (!phaseChanged) return null;
  const completed = endedPhaseCompleted(prev, transition, context.reason);
  const startedAt = stored.phaseStartedAt ?? context.nowMs;
  const endedAt = completed
    ? prev.phaseEndsAt
    : (prev.pausedAt ?? context.nowMs);
  if (isTooShort(stored, completed, startedAt, endedAt)) return null;
  return {
    id: context.newId(),
    taskId: stored.activeTaskId,
    phase: prev.phase,
    startedAt,
    endedAt,
    completed,
    cycleId: stored.cycleId ?? undefined,
    pausedMs: stored.phasePausedMs,
    taskTitle: stored.activeTaskTitle,
    ...(context.reason === "skip" && { skipped: true }),
  };
}

function nextCycleId(
  prev: TimerState,
  transition: TimerTransition,
  stored: BookkeepingInput,
  newId: () => string,
): string | null {
  if (transition.state.phase === "idle") return null;
  const longBreakEnded =
    prev.phase === "longBreak" && transition.state.phase !== "longBreak";
  if (prev.phase === "idle" || longBreakEnded) return newId();
  return stored.cycleId;
}

function nextCheckIn(
  transition: TimerTransition,
  stored: BookkeepingInput,
): Transient {
  if (hasEvent(transition, "work-block-completed") && stored.hasOpenStep) {
    return {
      ...stored.transient,
      checkInPending: true,
      checkInTaskId: stored.activeTaskId,
    };
  }
  if (hasEvent(transition, "stopped")) {
    return { ...stored.transient, checkInPending: false };
  }
  return stored.transient;
}

function nextPhaseTiming(
  transition: TimerTransition,
  stored: BookkeepingInput,
  nowMs: number,
): Pick<Bookkeeping, "phaseStartedAt" | "phasePausedMs"> {
  const reset = transition.state.phase === "idle";
  const started = hasEvent(transition, "phase-started");
  return {
    phasePausedMs: reset || started ? 0 : stored.phasePausedMs,
    phaseStartedAt: reset ? null : started ? nowMs : stored.phaseStartedAt,
  };
}

export function bookkeep(
  prev: TimerState,
  transition: TimerTransition,
  stored: BookkeepingInput,
  context: BookkeepingContext,
): Bookkeeping {
  const session = recordedSession(prev, transition, stored, context);
  return {
    ...nextPhaseTiming(transition, stored, context.nowMs),
    cycleId: nextCycleId(prev, transition, stored, context.newId),
    sessions: session ? [...stored.sessions, session] : [...stored.sessions],
    transient: nextCheckIn(transition, stored),
  };
}
