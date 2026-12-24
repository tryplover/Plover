import { parseUnlockGoal } from "@/features/unlock/steps";
import type { Command, CommandResult } from "@/shared/messages";

const USAGE_SURFACES = [
  "popup",
  "panel",
  "options",
  "history",
  "welcome",
  "blocked",
] as const;

export type UsageSurface = (typeof USAGE_SURFACES)[number];

export function isUsageSurface(value: unknown): value is UsageSurface {
  return (USAGE_SURFACES as readonly unknown[]).includes(value);
}

export type UsageProps = Record<string, string | number | boolean>;

export interface UsageEvent {
  id: string;
  event: string;
  props: UsageProps;
  at: number;
  version: string;
}

export interface UsageRow {
  client_id: string;
  event: string;
  props: UsageProps;
  ext_version: string;
  occurred_at: string;
}

export const OPEN_WINDOW_MS = 30 * 60_000;
const OUTBOX_CAP = 500;

function dataOf(result: CommandResult): Record<string, unknown> {
  const data = result.ok ? result.data : undefined;
  return typeof data === "object" && data !== null
    ? (data as Record<string, unknown>)
    : {};
}

type UsageDraft = { event: string; props: UsageProps } | null;

function authEvent(
  cmd: Command,
  data: Record<string, unknown>,
): UsageDraft | undefined {
  switch (cmd.type) {
    case "auth/google":
      return { event: "signed_in", props: { method: "google" } };
    case "auth/handoff":
      return { event: "signed_in", props: { method: "handoff" } };
    case "auth/password":
      if (cmd.mode === "signIn")
        return { event: "signed_in", props: { method: "password" } };
      return {
        event: "signed_up",
        props: { confirmEmail: data["confirmEmail"] === true },
      };
    default:
      return undefined;
  }
}

function taskAndTimerEvent(
  cmd: Command,
  data: Record<string, unknown>,
): UsageDraft | undefined {
  switch (cmd.type) {
    case "task/save":
      if (data["created"] !== true) return null;
      return { event: "task_created", props: { steps: cmd.task.steps.length } };
    case "task/markDone":
      return { event: "task_done", props: {} };
    case "task/resume":
      return {
        event: "timer_started",
        props: { via: cmd.type, justFive: cmd.justFive === true },
      };
    case "timer/start":
    case "task/startRecent":
      return {
        event: "timer_started",
        props: { via: cmd.type, justFive: false },
      };
    case "checkin/answer":
      return {
        event: "checkin_answered",
        props: { picked: cmd.stepId !== null },
      };
    default:
      return undefined;
  }
}

function focusBlockingCalendarEvent(cmd: Command): UsageDraft | undefined {
  switch (cmd.type) {
    case "focus/set":
      return { event: "focus_set", props: { on: cmd.on } };
    case "calendar/connect":
      return { event: "calendar_connected", props: {} };
    case "calendar/disconnect":
      return { event: "calendar_disconnected", props: {} };
    default:
      return undefined;
  }
}

function unlockEvent(
  cmd: Command,
  data: Record<string, unknown>,
): UsageDraft | undefined {
  if (cmd.type !== "unlock/start" && cmd.type !== "unlock/answer")
    return undefined;
  const goal = parseUnlockGoal(data["unlocked"]);
  if (!goal) return null;
  return goal.kind === "peek"
    ? { event: "peek_used", props: { minutes: goal.minutes } }
    : { event: "focus_set", props: { on: false } };
}

export function eventForCommand(
  cmd: Command,
  result: CommandResult,
): { event: string; props: UsageProps } | null {
  if (!result.ok) return null;
  const data = dataOf(result);
  return (
    authEvent(cmd, data) ??
    taskAndTimerEvent(cmd, data) ??
    focusBlockingCalendarEvent(cmd) ??
    unlockEvent(cmd, data) ??
    null
  );
}

export function shouldRecordOpen(
  lastOpened: Record<string, number>,
  surface: UsageSurface,
  nowMs: number,
): boolean {
  const last = lastOpened[surface];
  return last === undefined || nowMs - last >= OPEN_WINDOW_MS;
}

export function appendToOutbox(
  outbox: UsageEvent[],
  events: UsageEvent[],
  cap = OUTBOX_CAP,
): UsageEvent[] {
  return [...outbox, ...events].slice(-cap);
}

export function removeSent(
  outbox: UsageEvent[],
  sentIds: readonly string[],
): UsageEvent[] {
  const sent = new Set(sentIds);
  return outbox.filter((event) => !sent.has(event.id));
}

export function toRow(usageEvent: UsageEvent): UsageRow {
  return {
    client_id: usageEvent.id,
    event: usageEvent.event,
    props: usageEvent.props,
    ext_version: usageEvent.version,
    occurred_at: new Date(usageEvent.at).toISOString(),
  };
}
