import { deriveBuddyState } from "@/features/buddy/buddy-state";
import { findActiveTask } from "@/features/tasks/active-step";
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
    !local.stopwatch
  );
}

function showsModeSwitch({ facts, local }: PanelContext): boolean {
  return !facts.signedOutIdle && !local.stopwatch;
}

export type IdleHero = "sandy" | "modeSwitch" | "buddy";

export function idleHeroFor(ctx: PanelContext): IdleHero {
  if (showsSandyBird(ctx)) return "sandy";
  return showsModeSwitch(ctx) ? "modeSwitch" : "buddy";
}

const IDLE_FLOOR_Y: Record<PanelSurface, Record<IdleHero, number>> = {
  popup: { sandy: 106, modeSwitch: 76, buddy: 130 },
  buddy: { sandy: 106, modeSwitch: 92, buddy: 92 },
};

const RUNNING_FLOOR_Y: Record<PanelSurface, number> = {
  popup: 42,
  buddy: 44,
};

const OTHER_VIEW_FLOOR_Y = 56;

export function floorYFor(
  surface: PanelSurface,
  view: PanelView,
  idle: boolean,
  hero: IdleHero = "buddy",
): number {
  if (view !== "now") return OTHER_VIEW_FLOOR_Y;
  return idle ? IDLE_FLOOR_Y[surface][hero] : RUNNING_FLOOR_Y[surface];
}
