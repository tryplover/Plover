import type { Session } from "@/shared/types";

export const UNTITLED_TASK = "Untitled task";

export function focusMs(session: Session): number {
  if (session.phase !== "work") return 0;
  return Math.max(
    0,
    session.endedAt - session.startedAt - (session.pausedMs ?? 0),
  );
}

export function isPomodoro(session: Session): boolean {
  return (
    session.phase === "work" &&
    session.completed &&
    session.mode !== "stopwatch"
  );
}

export function startedWithin(
  session: Session,
  from: number,
  to: number,
): boolean {
  return session.startedAt >= from && session.startedAt < to;
}
