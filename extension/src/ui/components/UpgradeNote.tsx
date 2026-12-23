import type { ReactNode } from "react";
import { browser } from "wxt/browser";
import {
  FREE_LIMITS,
  maxBlockedSites,
  type Plan,
} from "@/features/plan/limits";
import { sendCommand } from "@/shared/messages";
import { PRICING_URL } from "@/shared/links";

function refreshWhenBack(): void {
  const onFocus = () => {
    window.removeEventListener("focus", onFocus);
    void sendCommand({ type: "plan/refresh" }).then((result) => {
      if (!result.ok)
        console.warn("Plover could not refresh the plan", result.error);
    });
  };
  window.addEventListener("focus", onFocus);
}

export function openPricing(): void {
  refreshWhenBack();
  void browser.tabs.create({ url: PRICING_URL });
}

export function UpgradeLink() {
  return (
    <button
      type="button"
      className="plover-btn-text plover-upgrade-link"
      aria-label="Upgrade to Plover Pro (opens tryplover.com)"
      onClick={openPricing}
    >
      Upgrade
    </button>
  );
}

export function UpgradeNote({ message }: { message: string }) {
  return (
    <div className="plover-upgrade">
      <p className="plover-upgrade-text">{message}</p>
      <UpgradeLink />
    </div>
  );
}

export const INSIGHTS_LIMIT_NOTE = `Free shows the last ${FREE_LIMITS.insightsDays} days.`;

const BLOCK_HINT = "Blocks the site and its subdomains.";

export function blockLimitProps(
  plan: Plan,
  count: number,
): { hint: string; limit?: number; atLimit?: ReactNode } {
  const limit = maxBlockedSites(plan);
  if (limit === Infinity) return { hint: BLOCK_HINT };
  return {
    hint:
      count < limit
        ? `Blocks subdomains too. Up to ${limit} sites on Free.`
        : BLOCK_HINT,
    limit,
    atLimit: (
      <UpgradeNote
        message={
          count > limit
            ? `Free blocks your first ${limit} sites.`
            : `Free blocks up to ${limit} sites.`
        }
      />
    ),
  };
}
