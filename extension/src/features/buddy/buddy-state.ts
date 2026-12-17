import type { TimerPhase } from "@/features/timer/types";
import type { BuddyAnimationState, LocalState } from "@/shared/types";

export const STATE_PORT = "plover-state";
export const EXTEND_OFFER_TEXT = "5 minutes done. Keep going?";

export interface BuddySnapshot {
  buddyState: BuddyAnimationState;
  nudgeText: string | null;
  checkInPending: boolean;
  awaitingStart: boolean;
  dragHintSeen: boolean;
  clock: {
    phase: TimerPhase;
    phaseEndsAt: number;
    pausedAt: number | null;
  } | null;
}

export function deriveBuddyState(
  s: Pick<LocalState, "timer" | "focus" | "transient">,
  nowMs: number,
): BuddyAnimationState {
  if (s.transient.celebrateUntil > nowMs) return "celebrating";
  if (
    s.transient.nudgeUntil > nowMs ||
    s.transient.checkInPending ||
    s.transient.extendOffer
  )
    return "nudging";
  if (s.transient.awaitingStart) return "idle";
  const { phase } = s.timer;
  if (phase === "work") return s.focus.on ? "focus" : "working";
  if (phase === "shortBreak" || phase === "longBreak") return "break";
  return "idle";
}
