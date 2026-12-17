import type { Command, CommandResult } from "@/shared/messages";
import { isGated, isSignedIn } from "@/features/auth/session";
import { getLocal, setLocal } from "@/shared/storage";
import { enqueue } from "@/worker/queue";

export type Handler<T extends Command["type"]> = (
  cmd: Extract<Command, { type: T }>,
) => Promise<CommandResult>;

const handlers = new Map<string, Handler<Command["type"]>>();

export function registerHandler<T extends Command["type"]>(
  type: T,
  h: Handler<T>,
): void {
  handlers.set(type, h as unknown as Handler<Command["type"]>);
}

const UNQUEUED_COMMANDS: ReadonlySet<Command["type"]> = new Set([
  "auth/google",
  "auth/password",
  "auth/signOut",
  "auth/handoff",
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

async function run(cmd: Command, queued: boolean): Promise<CommandResult> {
  if (isGated(cmd) && !(await isSignedIn())) {
    const mark = () => setLocal({ needsSignIn: true });
    await (queued ? mark() : enqueue(mark));
    return { ok: false, error: "not signed in" };
  }
  if (
    (cmd.type === "timer/start" ||
      cmd.type === "task/startRecent" ||
      cmd.type === "task/resume") &&
    (await getLocal("stopwatch"))
  )
    return { ok: false, error: "Stop the stopwatch first." };
  const handler = handlers.get(cmd.type);
  if (!handler) return { ok: false, error: `Unknown command: ${cmd.type}` };
  let result: CommandResult;
  try {
    result = await handler(cmd);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  for (const fn of commandListeners)
    void fn(cmd, result).catch(() => undefined);
  return result;
}
