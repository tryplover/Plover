import type { TimerPhase } from "@/features/timer/types";

export function clockLabel(
  phase: TimerPhase,
  seconds: number,
  paused: boolean,
): string {
  const name = phase === "work" ? "Focus" : "Break";
  const left =
    seconds >= 60 ? `${Math.ceil(seconds / 60)} min left` : `${seconds}s left`;
  return `${name} · ${left}${paused ? " · paused" : ""}`;
}
