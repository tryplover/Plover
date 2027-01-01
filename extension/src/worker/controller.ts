import type { Command, CommandResult } from "@/shared/messages";
import { isGated, isSignedIn } from "@/features/auth/session";
import { getLocal, setLocal } from "@/shared/storage";
import { enqueue } from "@/worker/queue";

export type Handler<T extends Command["type"]> = (
  cmd: Extract<Command, { type: T }>,
) => Promise<CommandResult>;

const handlers = new Map<string, (cmd: Command) => Promise<CommandResult>>();

export function registerHandler<T extends Command["type"]>(
  type: T,
  handler: Handler<T>,
): void {
  handlers.set(type, (cmd) => handler(cmd as Extract<Command, { type: T }>));
}

const UNQUEUED_COMMANDS: ReadonlySet<Command["type"]> = new Set([
  "auth/google",
  "auth/password",
  "auth/signOut",
  "auth/handoff",
  "auth/resendConfirmation",
  "auth/resetPassword",
  "calendar/connect",
  "plan/refresh",
]);

type CommandListener = (cmd: Command, result: CommandResult) => Promise<void>;

const commandListeners: CommandListener[] = [];

export function onCommandResult(fn: CommandListener): void {
  commandListeners.push(fn);
}

export function dispatch(cmd: Command): Promise<CommandResult> {
  if (UNQUEUED_COMMANDS.has(cmd.type)) return run(cmd, false);
  return enqueue(() => run(cmd, true));
}

const STOPWATCH_BLOCKED_COMMANDS: ReadonlySet<Command["type"]> = new Set([
  "timer/start",
  "task/startRecent",
  "task/resume",
]);

async function gateSignIn(cmd: Command, queued: boolean): Promise<boolean> {
  if (!isGated(cmd) || (await isSignedIn())) return true;
  const mark = () => setLocal({ needsSignIn: true });
  await (queued ? mark() : enqueue(mark));
  return false;
}

async function callHandler(cmd: Command): Promise<CommandResult> {
  const handler = handlers.get(cmd.type);
  if (!handler) return { ok: false, error: `Unknown command: ${cmd.type}` };
  let result: CommandResult;
  try {
    result = await handler(cmd);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
  for (const listener of commandListeners)
    void listener(cmd, result).catch(() => undefined);
  return result;
}

async function run(cmd: Command, queued: boolean): Promise<CommandResult> {
  if (!(await gateSignIn(cmd, queued)))
    return { ok: false, error: "Sign in first." };
  if (STOPWATCH_BLOCKED_COMMANDS.has(cmd.type) && (await getLocal("stopwatch")))
    return { ok: false, error: "Stop the stopwatch first." };
  return callHandler(cmd);
}
