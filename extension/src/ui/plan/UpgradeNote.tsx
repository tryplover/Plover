import { Button } from "@/ui/buttons/Button";
import type { ReactNode } from "react";
import { browser } from "wxt/browser";
import { maxBlockedSites, type Plan } from "@/features/plan/limits";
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

export function UpgradeNote({ message }: { message: string }) {
  return (
    <div className="plover-upgrade">
      <p className="plover-upgrade-text">{message}</p>
      <Button
        variant="secondary"
        aria-label="Upgrade to Plover Pro (opens tryplover.com)"
        onClick={openPricing}
      >
        Upgrade
      </Button>
    </div>
  );
}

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
        ? `${BLOCK_HINT} The free plan blocks up to ${limit} sites.`
        : BLOCK_HINT,
    limit,
    atLimit: (
      <UpgradeNote
        message={
          count > limit
            ? `The free plan blocks your first ${limit} sites. Get Plover Pro to block them all.`
            : `The free plan blocks up to ${limit} sites. Get Plover Pro for unlimited.`
        }
      />
    ),
  };
}
