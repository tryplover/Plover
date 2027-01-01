import { isPeekMinutes } from "@/features/blocking/peeks";
import { isRecord } from "@/shared/parse";
import type { FocusState, Unlock, UnlockGoal } from "@/shared/types";

export const FOCUS_GRACE_MS = 60_000;
export const UNLOCK_IDLE_MS = 10 * 60_000;
// A page redraws its clock once a second, so it can run behind the worker.
const CLOCK_LAG_MS = 60_000;

export const WAIT_MS: Record<UnlockGoal["kind"], number> = {
  peek: 30_000,
  endFocus: 60_000,
};

export function needsUnlock(focus: FocusState, nowMs: number): boolean {
  if (!focus.on || focus.heldSites.length === 0) return false;
  if (focus.startedAt === null) return true;
  const focusedMs = nowMs - focus.startedAt;
  return focusedMs < 0 || focusedMs >= FOCUS_GRACE_MS;
}

export function waitEndsAt({ goal, startedAt }: Unlock): number {
  return startedAt + WAIT_MS[goal.kind];
}

// A page's clock can lag a wait that has just started.
export function remainingWaitMs(unlock: Unlock, nowMs: number): number {
  const remainingMs = waitEndsAt(unlock) - nowMs;
  return Math.max(0, Math.min(remainingMs, WAIT_MS[unlock.goal.kind]));
}

export function minutesAndSeconds(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function liveUnlock(focus: FocusState, nowMs: number): Unlock | null {
  const { unlock } = focus;
  if (!focus.on || !unlock) return null;
  const isClockSetBack = nowMs < unlock.startedAt - CLOCK_LAG_MS;
  const isAbandoned = nowMs >= waitEndsAt(unlock) + UNLOCK_IDLE_MS;
  return isClockSetBack || isAbandoned ? null : unlock;
}

export function parseUnlockGoal(raw: unknown): UnlockGoal | undefined {
  if (!isRecord(raw)) return undefined;
  if (raw.kind === "endFocus") return { kind: "endFocus" };
  if (
    raw.kind === "peek" &&
    typeof raw.domain === "string" &&
    isPeekMinutes(raw.minutes)
  )
    return { kind: "peek", domain: raw.domain, minutes: raw.minutes };
  return undefined;
}
