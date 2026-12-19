import { deriveBuddyState } from "@/features/buddy/buddy-state";
import { findActiveTask } from "@/features/tasks/active-step";
import { proPreview } from "@/shared/preview";
import type { TimerPhase } from "@/features/timer/types";
import type { CalendarEvent, LocalState, Settings, Task } from "@/shared/types";
import type { Command } from "@/shared/messages";
import type { PanelView } from "@/ui/components/NavBar";
import type { PanelAnnouncer } from "@/ui/components/usePanelAnnouncer";

export type PanelSurface = "popup" | "buddy";

export interface PanelContext {
  surface: PanelSurface;
  local: LocalState;
  settings: Settings;
  now: number;
  workMinutes: number;
  facts: PanelFacts;
  run: (command: Command) => Promise<boolean>;
  focusConflict: CalendarEvent | null;
  setFocusConflict: (event: CalendarEvent | null) => void;
  announcer: PanelAnnouncer;
}

export type BuddyMood = ReturnType<typeof deriveBuddyState>;

export interface PanelFacts {
  idle: boolean;
  activeTask: Task | undefined;
  checkInTask: Task | undefined;
  titledTask: Task | undefined;
  signedOutIdle: boolean;
  buddy: BuddyMood;
  offer: boolean;
  asking: boolean;
  nudge: string | null;
}

export function eyebrowFor(
  phase: TimerPhase,
  focusOn: boolean,
  awaitingStart: boolean,
): string {
  if (awaitingStart) return "Next block";
  switch (phase) {
    case "idle":
      return "Plover · Today";
    case "work":
      return focusOn ? "Focus · Work block" : "Work block";
    default:
      return "Break";
  }
}

export function derivePanelFacts(local: LocalState, now: number): PanelFacts {
  const idle = local.timer.phase === "idle";
  const { transient } = local;
  const activeTask = findActiveTask(local.tasks, local.activeTaskId);
  const checkInTask = findActiveTask(
    local.tasks,
    transient.checkInTaskId ?? local.activeTaskId,
  );
  const signedOutIdle = local.needsSignIn && idle && !local.stopwatch;
  const offer = transient.extendOffer && !transient.checkInPending;
  return {
    idle,
    activeTask,
    checkInTask,
    titledTask: transient.checkInPending
      ? (checkInTask ?? activeTask)
      : activeTask,
    signedOutIdle,
    buddy: signedOutIdle ? "working" : deriveBuddyState(local, now),
    offer,
    asking: transient.checkInPending || offer,
    nudge: transient.nudgeUntil > now ? transient.nudgeText : null,
  };
}

export function showHistoryTab(local: LocalState): boolean {
  return (
    !local.needsSignIn &&
    (local.sessions.length > 0 ||
      local.tasks.some((task) => task.doneAt !== null))
  );
}

export function showsSandyBird({
  surface,
  facts,
  local,
}: PanelContext): boolean {
  return (
    surface === "buddy" &&
    facts.idle &&
    facts.buddy === "idle" &&
    !local.stopwatch &&
    !proPreview
  );
}

const NOW_FLOOR_Y = {
  popup: { idle: 130, running: 42 },
  buddy: { idle: 92, running: 44 },
} as const;

const OTHER_VIEW_FLOOR_Y = 56;

export function floorYFor(
  surface: PanelSurface,
  view: PanelView,
  idle: boolean,
  sandy = false,
): number {
  if (view !== "now") return OTHER_VIEW_FLOOR_Y;
  if (sandy) return 106;
  return NOW_FLOOR_Y[surface][idle ? "idle" : "running"];
}
