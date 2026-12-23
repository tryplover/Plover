import { settlePeeks, syncBlockingToFocus } from "@/features/blocking/worker";
import { reconcileCalendar } from "@/features/calendar/worker";
import { reconcileFocus } from "@/features/focus/worker";
import { reconcilePlan } from "@/features/plan/worker";
import { syncBuddyScript } from "@/features/site-access/worker";
import { reconcileUsage } from "@/features/usage/worker";
import { migrateLegacyLocal } from "@/shared/storage";
import { enqueue } from "@/worker/queue";
import { runStep } from "@/worker/run-step";
import { reconcileTimer } from "@/features/timer/worker";

export async function reconcile(): Promise<void> {
  await enqueue(async () => {
    await runStep("migrateLegacyLocal", () => migrateLegacyLocal(Date.now()));
    await runStep("syncBlockingToFocus", syncBlockingToFocus);
    await runStep("reconcileTimer", reconcileTimer);
    await runStep("reconcileFocus", reconcileFocus);
    await runStep("settlePeeks", settlePeeks);
    await runStep("syncBuddyScript", syncBuddyScript);
  });
  await runStep("reconcileCalendar", reconcileCalendar);
  await runStep("reconcilePlan", reconcilePlan);
  await runStep("reconcileUsage", reconcileUsage);
}
