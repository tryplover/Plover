import type { Command, CommandResult } from "@/shared/messages";

export const USAGE_SURFACES = [
  "popup",
  "panel",
  "options",
  "history",
  "welcome",
  "blocked",
] as const;

export type UsageSurface = (typeof USAGE_SURFACES)[number];

export function isUsageSurface(v: unknown): v is UsageSurface {
  return (USAGE_SURFACES as readonly unknown[]).includes(v);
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
export const OUTBOX_CAP = 500;

function dataOf(result: CommandResult): Record<string, unknown> {
  const data = result.ok ? result.data : undefined;
  return typeof data === "object" && data !== null
    ? (data as Record<string, unknown>)
    : {};
}

export function eventForCommand(
  cmd: Command,
  result: CommandResult,
  blocklistLength = 0,
): { event: string; props: UsageProps } | null {
  if (!result.ok) return null;
  const data = dataOf(result);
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
    case "task/decompose": {
      const steps = Array.isArray(data["steps"]) ? data["steps"].length : 0;
      return {
        event: "breakdown_requested",
        props: {
          aiFailed: data["aiFailed"] === true,
          steps,
          limited: typeof data["limitedFor"] === "number",
        },
      };
    }
    case "task/save":
      if (data["created"] !== true) return null;
      return { event: "task_created", props: { steps: cmd.task.steps.length } };
    case "task/markDone":
      return { event: "task_done", props: {} };
    case "timer/start":
    case "task/resume":
      return {
        event: "timer_started",
        props: { via: cmd.type, justFive: cmd.justFive === true },
      };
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
    case "focus/set":
      return { event: "focus_set", props: { on: cmd.on } };
    case "blocking/set":
      return {
        event: "blocking_set",
        props: { on: cmd.on, sites: blocklistLength },
      };
    case "blocking/peek":
      return { event: "peek_used", props: { minutes: cmd.minutes } };
    case "calendar/connect":
      return { event: "calendar_connected", props: {} };
    case "calendar/disconnect":
      return { event: "calendar_disconnected", props: {} };
    default:
      return null;
  }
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
  return outbox.filter((e) => !sent.has(e.id));
}

export function toRow(e: UsageEvent): UsageRow {
  return {
    client_id: e.id,
    event: e.event,
    props: e.props,
    ext_version: e.version,
    occurred_at: new Date(e.at).toISOString(),
  };
}
