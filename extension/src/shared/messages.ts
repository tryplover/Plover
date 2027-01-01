import { browser } from "wxt/browser";
import { isUsageSurface, type UsageSurface } from "@/features/usage/events";
import { isRecord } from "@/shared/parse";
import type { Task, UnlockGoal } from "@/shared/types";

export type Command =
  | { type: "preset/save"; name: string }
  | { type: "preset/apply"; id: string }
  | { type: "preset/delete"; id: string }
  | { type: "stopwatch/start"; taskId?: string }
  | { type: "stopwatch/pause" }
  | { type: "stopwatch/resume" }
  | { type: "stopwatch/stop" }
  | { type: "timer/start"; endBy?: number }
  | { type: "timer/pause" }
  | { type: "timer/resume" }
  | { type: "timer/skip" }
  | { type: "timer/stop" }
  | { type: "timer/keepGoing" }
  | { type: "timer/stopHere" }
  | { type: "checkin/answer"; stepId: string | null }
  | { type: "task/save"; task: Task }
  | {
      type: "task/edit";
      taskId: string;
      title: string;
      steps: { id: string; title: string }[];
    }
  | { type: "task/setActive"; taskId: string | null }
  | { type: "step/toggle"; taskId: string; stepId: string }
  | { type: "task/park" }
  | {
      type: "task/resume";
      taskId: string;
      endBy?: number;
      justFive?: boolean;
    }
  | { type: "task/startRecent" }
  | { type: "task/markDone"; taskId: string }
  | { type: "task/reopen"; taskId: string }
  | { type: "task/delete"; taskId: string }
  | { type: "task/clearDone" }
  | { type: "stats/clear" }
  | { type: "auth/google" }
  | {
      type: "auth/password";
      mode: "signIn" | "signUp";
      email: string;
      password: string;
    }
  | { type: "auth/signOut" }
  | { type: "auth/handoff"; tokenHash: string }
  | { type: "auth/resendConfirmation"; email: string }
  | { type: "auth/resetPassword"; email: string }
  | { type: "focus/set"; on: boolean }
  | { type: "unlock/start"; goal: UnlockGoal }
  | { type: "unlock/finish" }
  | { type: "unlock/cancel" }
  | { type: "calendar/connect" }
  | { type: "calendar/disconnect" }
  | { type: "calendar/dismissHint" }
  | { type: "siteAccess/dismissBanner" }
  | { type: "buddy/dragHintSeen" }
  | { type: "plan/refresh" }
  | { type: "plan/dismissTrialNotice" }
  | { type: "usage/opened"; surface: UsageSurface };

export type CommandResult =
  { ok: true; data?: unknown } | { ok: false; error: string };

const NO_RESPONSE: CommandResult = {
  ok: false,
  error: "No response from background",
};

export function parseCommandResult(raw: unknown): CommandResult {
  if (!isRecord(raw)) return NO_RESPONSE;
  if (raw.ok === true)
    return "data" in raw ? { ok: true, data: raw.data } : { ok: true };
  if (raw.ok === false && typeof raw.error === "string")
    return { ok: false, error: raw.error };
  return { ok: false, error: "Unreadable response from background" };
}

export async function sendCommand(cmd: Command): Promise<CommandResult> {
  try {
    return parseCommandResult(await browser.runtime.sendMessage(cmd));
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

const COMMAND_TYPE_FLAGS = {
  "preset/save": true,
  "preset/apply": true,
  "preset/delete": true,
  "stopwatch/start": true,
  "stopwatch/pause": true,
  "stopwatch/resume": true,
  "stopwatch/stop": true,
  "timer/start": true,
  "timer/pause": true,
  "timer/resume": true,
  "timer/skip": true,
  "timer/stop": true,
  "timer/keepGoing": true,
  "timer/stopHere": true,
  "checkin/answer": true,
  "task/save": true,
  "task/edit": true,
  "task/setActive": true,
  "step/toggle": true,
  "task/park": true,
  "task/resume": true,
  "task/startRecent": true,
  "task/markDone": true,
  "task/reopen": true,
  "task/delete": true,
  "task/clearDone": true,
  "stats/clear": true,
  "auth/google": true,
  "auth/password": true,
  "auth/signOut": true,
  "auth/handoff": true,
  "auth/resendConfirmation": true,
  "auth/resetPassword": true,
  "focus/set": true,
  "unlock/start": true,
  "unlock/finish": true,
  "unlock/cancel": true,
  "calendar/connect": true,
  "calendar/disconnect": true,
  "calendar/dismissHint": true,
  "siteAccess/dismissBanner": true,
  "buddy/dragHintSeen": true,
  "plan/refresh": true,
  "plan/dismissTrialNotice": true,
  "usage/opened": true,
} satisfies Record<Command["type"], true>;

const COMMAND_TYPES: ReadonlySet<string> = new Set(
  Object.keys(COMMAND_TYPE_FLAGS),
);

export function isCommand(msg: unknown): msg is Command {
  if (!isRecord(msg) || typeof msg.type !== "string") return false;
  if (!COMMAND_TYPES.has(msg.type)) return false;
  return msg.type !== "usage/opened" || isUsageSurface(msg.surface);
}
