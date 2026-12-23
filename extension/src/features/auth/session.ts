import { browser } from "wxt/browser";
import type { Command } from "@/shared/messages";
import { getLocal } from "@/shared/storage";

const GATED_COMMANDS: Command["type"][] = [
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

// get(null) copies the user's whole history into the worker just to list the keys.
async function storedKeys(): Promise<string[]> {
  const { local } = browser.storage;
  const hasGetKeys = typeof local.getKeys === "function"; // Chrome 130+
  return hasGetKeys ? local.getKeys() : Object.keys(await local.get(null));
}

export async function sessionKeys(): Promise<string[]> {
  return (await storedKeys()).filter((key) => SESSION_KEY.test(key));
}

export async function isSignedIn(): Promise<boolean> {
  if (await getLocal("needsSignIn")) return false;
  const keys = await sessionKeys();
  if (keys.length === 0) return false;
  return Object.values(await browser.storage.local.get(keys)).some(Boolean);
}
