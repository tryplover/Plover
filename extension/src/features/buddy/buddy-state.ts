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
  local: Pick<LocalState, "timer" | "focus" | "transient">,
  nowMs: number,
): BuddyAnimationState {
  if (local.transient.celebrateUntil > nowMs) return "celebrating";
  if (
    local.transient.nudgeUntil > nowMs ||
    local.transient.checkInPending ||
    local.transient.extendOffer
  )
    return "nudging";
  if (local.transient.awaitingStart) return "idle";
  const { phase } = local.timer;
  if (phase === "work") return local.focus.on ? "focus" : "working";
  if (phase === "shortBreak" || phase === "longBreak") return "break";
  return "idle";
}
