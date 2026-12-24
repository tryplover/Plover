import type { PlanState } from "@/features/plan/limits";
import type { UsageEvent } from "@/features/usage/events";
import type { RunningPhase, TimerState } from "@/features/timer/types";

export type BuddyCorner =
  "top-left" | "top-right" | "bottom-left" | "bottom-right";

export type Theme = "system" | "light" | "dark";

export type BuddySize = "small" | "medium" | "large";

export interface Settings {
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  blocksPerLongBreak: number;
  focusNudgeMinutes: number;
  headsUpMinutes: number;
  blocklist: string[];
  buddyCorner: BuddyCorner;
  buddySize: BuddySize;
  hiddenSites: string[];
  hideEverywhere: boolean;
  theme: Theme;
  autoStartWork: boolean;
  shareUsage: boolean;
}

export interface Step {
  id: string;
  title: string;
  done: boolean;
}

export interface ParkedTimer {
  remainingMs: number;
  blocksCompleted: number;
  parkedAt: number;
}

export interface Task {
  id: string;
  title: string;
  steps: Step[];
  createdAt: number;
  doneAt: number | null;
  parked?: ParkedTimer | null;
  lastActiveAt?: number;
}

export interface Session {
  mode?: "stopwatch";
  id: string;
  taskId: string | null;
  phase: RunningPhase;
  startedAt: number;
  endedAt: number;
  completed: boolean;
  cycleId?: string;
  pausedMs?: number;
  taskTitle?: string | null;
  skipped?: boolean;
}

export type UnlockGoal =
  { kind: "endFocus" } | { kind: "peek"; domain: string; minutes: number };

export type UnlockStep =
  | { kind: "wait"; seconds: number }
  | { kind: "copy"; text: string }
  | { kind: "sum"; left: number; right: number };

export interface Unlock {
  goal: UnlockGoal;
  steps: UnlockStep[];
  total: number;
  stepStartedAt: number;
}

export interface FocusState {
  on: boolean;
  startedAt: number | null;
  heldSites: string[];
  unlocksUsed: number;
  unlock: Unlock | null;
}

export interface Transient {
  checkInPending: boolean;
  checkInTaskId: string | null;
  nudgeText: string | null;
  nudgeUntil: number;
  celebrateUntil: number;
  extendOffer: boolean;
  awaitingStart: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: number;
  end: number;
  allDay: boolean;
}

export interface TimerPreset {
  id: string;
  name: string;
  config: import("@/features/timer/types").TimerConfig;
}
export interface LocalState {
  presets: TimerPreset[];
  stopwatch: import("@/features/stopwatch/time").Stopwatch | null;
  tasks: Task[];
  activeTaskId: string | null;
  timer: TimerState;
  phaseStartedAt: number | null;
  cycleId: string | null;
  phasePausedMs: number;
  sessions: Session[];
  focus: FocusState;
  transient: Transient;
  justFiveUntil: number | null;
  needsSignIn: boolean;
  calendar: { events: CalendarEvent[]; fetchedAt: number };
  calendarConnected: boolean;
  siteBannerDismissedUntil: number;
  peeks: Record<string, number>;
  calendarHintDismissed: boolean;
  trialNoticeOwner: string | null;
  trialSeen: boolean;
  trialEndNoticeDismissed: boolean;
  dragHintSeen: boolean;
  plan: PlanState;
  usage: { outbox: UsageEvent[]; lastOpened: Record<string, number> };
}

export type BuddyAnimationState =
  "idle" | "working" | "break" | "focus" | "nudging" | "celebrating";
