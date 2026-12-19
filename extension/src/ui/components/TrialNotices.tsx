import { isOnTrial, trialEndedNoticeVisible } from "@/features/plan/limits";
import type { LocalState } from "@/shared/types";
import { openPricing } from "@/ui/components/UpgradeNote";
import { useCommand } from "@/ui/hooks/useCommand";

type TrialState = Pick<
  LocalState,
  "trialSeen" | "trialEndNoticeDismissed" | "plan"
>;

function PricingLink({
  label,
  onOpen,
}: {
  label: string;
  onOpen?: () => void;
}) {
  return (
    <button
      type="button"
      className="plover-btn-text plover-trial-link"
      aria-label={`${label} (opens tryplover.com)`}
      onClick={() => {
        openPricing();
        onOpen?.();
      }}
    >
      {label}
    </button>
  );
}

export function TrialLine({
  plan,
  now,
}: {
  plan: TrialState["plan"];
  now: number;
}) {
  const { trialEndsAt } = plan;
  if (trialEndsAt === null || !isOnTrial(trialEndsAt, now)) return null;
  const ends = new Date(trialEndsAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return (
    <p className="plover-trial-line">
      Plover Pro trial · ends {ends} · <PricingLink label="See plans" />
    </p>
  );
}

export function TrialEndedNotice({
  local,
  now,
}: {
  local: TrialState;
  now: number;
}) {
  const { run, error } = useCommand();
  if (!trialEndedNoticeVisible(local, now)) return null;
  const dismiss = () => void run({ type: "plan/dismissTrialNotice" });
  return (
    <div className="plover-trial-line" role="region" aria-label="Pro trial">
      You&apos;re on Free ·{" "}
      <PricingLink label="See Plover Pro" onOpen={dismiss} />
      <button
        type="button"
        className="plover-btn-text plover-trial-close"
        aria-label="Dismiss"
        title="Dismiss"
        onClick={dismiss}
      >
        ×
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
