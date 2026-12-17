import { settlePeeks } from "@/features/blocking/worker";
import { reconcileCalendar } from "@/features/calendar/worker";
import { reconcileFocus } from "@/features/focus/worker";
import { reconcilePlan } from "@/features/plan/worker";
import { syncBuddyScript } from "@/features/site-access/worker";
import { reconcileUsage } from "@/features/usage/worker";
import { enqueue } from "@/worker/queue";
import { reconcileTimer } from "@/features/timer/worker";

export async function reconcile(): Promise<void> {
  await enqueue(async () => {
    await reconcileTimer();
    await reconcileFocus();
    await settlePeeks();
    await syncBuddyScript();
  });
  await reconcileCalendar();
  await reconcilePlan();
  await reconcileUsage();
}
