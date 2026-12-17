import { browser } from "wxt/browser";
import type { Command } from "@/shared/messages";
import { getLocal } from "@/shared/storage";

export const GATED_COMMANDS: Command["type"][] = [
  "preset/save",
  "preset/apply",
  "preset/delete",
  "stopwatch/start",
  "timer/start",
  "focus/set",
  "blocking/set",
  "task/save",
  "task/resume",
  "task/startRecent",
  "task/markDone",
  "task/reopen",
  "task/delete",
  "task/clearDone",
  "stats/clear",
  "calendar/connect",
];

export function isGated(cmd: Command): boolean {
  if (!GATED_COMMANDS.includes(cmd.type)) return false;
  if (cmd.type === "focus/set" || cmd.type === "blocking/set") return cmd.on;
  return true;
}

const SESSION_KEY = /^sb-.+-auth-token$/;

export async function sessionKeys(): Promise<string[]> {
  const all = await browser.storage.local.get(null);
  return Object.keys(all).filter((k) => SESSION_KEY.test(k));
}

export async function isSignedIn(): Promise<boolean> {
  if (await getLocal("needsSignIn")) return false;
  const all = await browser.storage.local.get(null);
  return Object.entries(all).some(([k, v]) => SESSION_KEY.test(k) && !!v);
}
