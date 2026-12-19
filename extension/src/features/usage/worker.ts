import { browser } from "wxt/browser";
import { getSupabase } from "@/features/auth/supabase";
import { isSignedIn } from "@/features/auth/session";
import { onTimerEvent } from "@/features/timer/worker";
import {
  appendToOutbox,
  eventForCommand,
  removeSent,
  shouldRecordOpen,
  toRow,
  type UsageProps,
} from "@/features/usage/events";
import {
  getLocal,
  getSettings,
  isSettingsChange,
  setLocal,
} from "@/shared/storage";
import { onAlarm } from "@/worker/alarms";
import { onCommandResult, registerHandler } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

const FLUSH_ALARM = "usage-flush";
const FLUSH_MINUTES = 30;
const FLUSH_BATCH = 100;

async function append(
  event: string,
  props: UsageProps,
  lastOpened?: [string, number],
): Promise<void> {
  const usage = await getLocal("usage");
  await setLocal({
    usage: {
      outbox: appendToOutbox(usage.outbox, [
        {
          id: crypto.randomUUID(),
          event,
          props,
          at: Date.now(),
          version: browser.runtime.getManifest().version,
        },
      ]),
      lastOpened: lastOpened
        ? { ...usage.lastOpened, [lastOpened[0]]: lastOpened[1] }
        : usage.lastOpened,
    },
  });
}

export function recordUsage(event: string, props: UsageProps): Promise<void> {
  return enqueue(async () => {
    if (!(await getSettings()).shareUsage) return;
    await append(event, props);
  });
}

export async function flushUsage(): Promise<void> {
  try {
    if (!(await getSettings()).shareUsage || !(await isSignedIn())) return;
    const batch = (await getLocal("usage")).outbox.slice(0, FLUSH_BATCH);
    if (batch.length === 0) return;
    const { error } = await getSupabase()
      .from("usage_events")
      .upsert(batch.map(toRow), {
        onConflict: "client_id",
        ignoreDuplicates: true,
      });
    if (error) return;
    const sent = batch.map((entry) => entry.id);
    await enqueue(async () => {
      const usage = await getLocal("usage");
      await setLocal({
        usage: { ...usage, outbox: removeSent(usage.outbox, sent) },
      });
    });
  } catch {
    /* offline or table missing: events stay in the outbox */
  }
}

export async function reconcileUsage(): Promise<void> {
  if (await browser.alarms.get(FLUSH_ALARM)) return;
  await browser.alarms.create(FLUSH_ALARM, { periodInMinutes: FLUSH_MINUTES });
}

export function registerUsageHandlers(): void {
  registerHandler("usage/opened", async ({ surface }) => {
    if (!(await getSettings()).shareUsage) return { ok: true };
    const now = Date.now();
    const { lastOpened } = await getLocal("usage");
    if (shouldRecordOpen(lastOpened, surface, now)) {
      await append("opened", { surface }, [surface, now]);
      void flushUsage();
    }
    return { ok: true };
  });

  onCommandResult(async (cmd, result) => {
    const blocklist =
      cmd.type === "blocking/set" ? (await getSettings()).blocklist : [];
    const mapped = eventForCommand(cmd, result, blocklist.length);
    if (mapped) await recordUsage(mapped.event, mapped.props);
  });

  onTimerEvent(async (event) => {
    if (event.type === "work-block-completed")
      void recordUsage("pomodoro_completed", {
        blocksCompleted: event.blocksCompleted,
      });
  });

  onAlarm(FLUSH_ALARM, flushUsage, { queued: false });

  browser.storage.onChanged.addListener((changes, area) => {
    if (!isSettingsChange(changes, area)) return;
    void enqueue(async () => {
      if ((await getSettings()).shareUsage) return;
      const usage = await getLocal("usage");
      if (usage.outbox.length > 0)
        await setLocal({ usage: { ...usage, outbox: [] } });
    });
  });
}
