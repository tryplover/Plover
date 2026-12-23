import { browser } from "wxt/browser";
import { isSignedIn } from "@/features/auth/session";
import { isBlockingOn, reapplyBlocking } from "@/features/blocking/worker";
import { getSupabase } from "@/features/auth/supabase";
import {
  PLAN_REFRESH_MINUTES,
  devPlanOverride,
  isOnTrial,
  nextPlanState,
  parsePlan,
  trialEndsFrom,
  type PlanFetch,
  type PlanState,
} from "@/features/plan/limits";
import { getLocal, setLocal } from "@/shared/storage";
import { withTimeout } from "@/shared/with-timeout";
import { onAlarm } from "@/worker/alarms";
import { registerHandler } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

export const PLAN_ALARM = "plan-refresh";
const FETCH_TIMEOUT_MS = 10_000;

export async function fetchPlan(): Promise<PlanFetch> {
  if (!(await isSignedIn())) return { kind: "signedOut" };
  try {
    return await withTimeout(FETCH_TIMEOUT_MS, async (signal) => {
      const supabase = getSupabase();
      const { data: auth, error: authError } = await supabase.auth.getSession();
      if (authError) return { kind: "failed" };
      const user = auth.session?.user;
      const userId = user?.id;
      if (!userId) return { kind: "signedOut" };
      const { data, error } = await supabase
        .from("profiles")
        .select("plan")
        .eq("id", userId)
        .abortSignal(signal)
        .maybeSingle();
      if (error) return { kind: "failed" };
      return {
        kind: "ok",
        plan: parsePlan((data as { plan?: unknown } | null)?.plan),
        trialEndsAt: trialEndsFrom(user?.created_at),
        userId,
      };
    });
  } catch {
    return { kind: "failed" };
  }
}

function devOverride(): PlanFetch | null {
  const plan = devPlanOverride(
    import.meta.env.DEV,
    import.meta.env.DEV ? import.meta.env.WXT_DEV_PLAN : undefined,
  );
  return plan ? { kind: "ok", plan, trialEndsAt: null } : null;
}

export async function storePlan(next: PlanState): Promise<void> {
  const prev = await getLocal("plan");
  await setLocal({ plan: next });
  if (prev.plan !== next.plan && (await isBlockingOn()))
    await reapplyBlocking();
}

async function claimTrialNotice(fetched: PlanFetch): Promise<void> {
  if (fetched.kind !== "ok" || !fetched.userId) return;
  if (fetched.userId === (await getLocal("trialNoticeOwner"))) return;
  await setLocal({
    trialNoticeOwner: fetched.userId,
    trialSeen: false,
    trialEndNoticeDismissed: false,
  });
}

export async function refreshPlan(): Promise<PlanState> {
  const fetched = devOverride() ?? (await fetchPlan());
  return enqueue(async () => {
    await claimTrialNotice(fetched);
    const next = nextPlanState(await getLocal("plan"), fetched, Date.now());
    await storePlan(next);
    if (fetched.kind === "ok" && fetched.plan === "paid")
      await setLocal({ trialSeen: false });
    else if (isOnTrial(next.trialEndsAt, Date.now()))
      await setLocal({ trialSeen: true });
    return next;
  });
}

export async function reconcilePlan(): Promise<void> {
  const alarm = await browser.alarms.get(PLAN_ALARM);
  if (alarm?.periodInMinutes !== PLAN_REFRESH_MINUTES)
    await browser.alarms.create(PLAN_ALARM, {
      periodInMinutes: PLAN_REFRESH_MINUTES,
    });
  await refreshPlan();
}

export function registerPlanHandlers(): void {
  registerHandler("plan/refresh", async () => ({
    ok: true,
    data: await refreshPlan(),
  }));

  registerHandler("plan/dismissTrialNotice", async () => {
    await setLocal({ trialEndNoticeDismissed: true });
    return { ok: true };
  });

  onAlarm(
    PLAN_ALARM,
    async () => {
      await refreshPlan();
    },
    { queued: false },
  );
}
