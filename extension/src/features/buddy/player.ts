import type { BuddySnapshot } from "@/features/buddy/buddy-state";

export type PlayerMode =
  "idle" | "running" | "paused" | "waiting" | "break" | "stopwatch";

export interface PanelState {
  open: boolean;
  auto: boolean;
}

export function playerMode(
  snap: Pick<BuddySnapshot, "clock" | "awaitingStart" | "stopwatch">,
): PlayerMode {
  if (snap.awaitingStart) return "waiting";
  if (!snap.clock) return snap.stopwatch ? "stopwatch" : "idle";
  if (snap.clock.pausedAt !== null) return "paused";
  return snap.clock.phase === "work" ? "running" : "break";
}

export function needsAttention(
  snap: Pick<BuddySnapshot, "checkInPending" | "nudgeText">,
): boolean {
  return snap.checkInPending || snap.nudgeText !== null;
}

export function followAttention(
  panel: PanelState,
  was: boolean,
  now: boolean,
): PanelState {
  if (!was && now && !panel.open) return { open: true, auto: true };
  if (was && !now && panel.open && panel.auto)
    return { open: false, auto: false };
  return panel;
}

export function togglePanel(panel: PanelState): PanelState {
  return { open: !panel.open, auto: false };
}
