import { useEffect, useRef, useState } from "react";
import type { TimerPhase, TimerState } from "@/features/timer/types";

const PHASE_MESSAGE: Record<TimerPhase, string> = {
  idle: "Timer stopped",
  work: "Focus block started",
  shortBreak: "Short break started",
  longBreak: "Long break started",
};

interface Seen {
  phase: TimerPhase;
  paused: boolean;
  awaitingStart: boolean;
}

function announcementFor(before: Seen, now: Seen): string | null {
  if (now.awaitingStart && !before.awaitingStart)
    return "Ready for the next block";
  if (before.phase !== now.phase) return PHASE_MESSAGE[now.phase];
  if (before.awaitingStart && !now.awaitingStart)
    return now.paused ? "Paused" : "Focus block started";
  if (before.paused !== now.paused) return now.paused ? "Paused" : "Resumed";
  return null;
}

export function useTimerAnnouncement(
  timer: TimerState,
  ready: boolean,
  awaitingStart: boolean,
): string {
  const prev = useRef<Seen | null>(null);
  const [message, setMessage] = useState("");
  const paused = timer.pausedAt !== null;

  useEffect(() => {
    if (!ready) return;
    const before = prev.current;
    const now = { phase: timer.phase, paused, awaitingStart };
    prev.current = now;
    const next = before && announcementFor(before, now);
    if (next) setMessage(next);
  }, [ready, timer.phase, paused, awaitingStart]);

  return message;
}
