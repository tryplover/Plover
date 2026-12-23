import { useState } from "react";
import {
  FREE_LIMITS,
  PRO_PRICE,
  isOnTrial,
  isPaid,
} from "@/features/plan/limits";
import { openPricing, UpgradeLink } from "@/ui/components/UpgradeNote";
import { useCommand } from "@/ui/hooks/useCommand";
import { Section } from "./fields";
import { PlanFeatures } from "./PlanFeatures";
import type { SectionProps } from "./sections";

function checkedLabel(checkedAt: number): string {
  if (checkedAt === 0) return "Not checked yet.";
  return `Checked ${new Date(checkedAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })}.`;
}

function planTitle(
  onTrial: boolean,
  paid: boolean,
  trialEndsAt: number | null,
) {
  if (onTrial && trialEndsAt !== null) {
    const ends = new Date(trialEndsAt).toLocaleDateString(undefined, {
      dateStyle: "medium",
    });
    return `Plover Pro trial · ends ${ends}`;
  }
  return paid ? "Plover Pro" : "Plover Free";
}

function planDescription(onTrial: boolean, paid: boolean) {
  if (onTrial) {
    return `Pro is free for now. After the trial: ${PRO_PRICE.monthly}/month or ${PRO_PRICE.yearly}/year.`;
  }
  if (paid) return "Block as many sites as you like and set any block length.";
  return `Up to ${FREE_LIMITS.maxBlockedSites} blocked sites, and ${FREE_LIMITS.workMinutePresets.join(" or ")}-minute blocks. Plover Pro is ${PRO_PRICE.monthly}/month or ${PRO_PRICE.yearly}/year.`;
}

function PlanRow({
  onTrial,
  paid,
  trialEndsAt,
}: {
  onTrial: boolean;
  paid: boolean;
  trialEndsAt: number | null;
}) {
  return (
    <div className="settings-row">
      <span className="settings-text">
        <span className="settings-title">
          {planTitle(onTrial, paid, trialEndsAt)}
        </span>
        <span className="settings-sub">{planDescription(onTrial, paid)}</span>
      </span>
      {paid ? (
        <button
          type="button"
          className="plover-btn-secondary"
          onClick={openPricing}
        >
          Manage plan
        </button>
      ) : (
        <UpgradeLink />
      )}
    </div>
  );
}

function RefreshRow({ checkedAt }: { checkedAt: number }) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { run } = useCommand();

  async function refresh() {
    setBusy(true);
    setStatus("Checking…");
    const ok = await run({ type: "plan/refresh" });
    setBusy(false);
    setStatus(ok ? "Up to date." : "Couldn't check. Try again later.");
  }

  return (
    <div className="settings-row">
      <span className="settings-text">
        <span className="settings-title">Just upgraded?</span>
        <span className="settings-sub" aria-live="polite">
          {status ?? checkedLabel(checkedAt)}
        </span>
      </span>
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={busy}
        onClick={() => void refresh()}
      >
        Refresh
      </button>
    </div>
  );
}

function featuresTitle(onTrial: boolean, paid: boolean): string {
  if (onTrial) return "Included in your trial";
  return paid ? "Included in Plover Pro" : "Plover Pro adds";
}

export function PlanSection({ local, active }: SectionProps) {
  const { plan, checkedAt, trialEndsAt = null } = local.plan;
  const [now] = useState(Date.now);
  const onTrial = isOnTrial(trialEndsAt, now);
  const paid = isPaid(plan) && !onTrial;
  return (
    <Section id="plan" title="Plan" active={active}>
      <div className="settings-rows">
        <PlanRow onTrial={onTrial} paid={paid} trialEndsAt={trialEndsAt} />
        <PlanFeatures title={featuresTitle(onTrial, paid)} />
        <RefreshRow checkedAt={checkedAt} />
      </div>
    </Section>
  );
}
