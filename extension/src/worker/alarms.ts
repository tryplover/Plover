import { browser } from "wxt/browser";
import { enqueue } from "@/worker/queue";
import { runStep } from "@/worker/run-step";

const handlers = new Map<
  string,
  { fn: () => Promise<void>; queued: boolean }
>();

async function route(alarm: { name: string }): Promise<void> {
  const handler = handlers.get(alarm.name);
  if (!handler) return;
  await runStep(`alarm ${alarm.name}`, () =>
    handler.queued ? enqueue(handler.fn) : handler.fn(),
  );
}

export function onAlarm(
  name: string,
  fn: () => Promise<void>,
  { queued = true }: { queued?: boolean } = {},
): void {
  handlers.set(name, { fn, queued });
  if (!browser.alarms.onAlarm.hasListener(route))
    browser.alarms.onAlarm.addListener(route);
}
