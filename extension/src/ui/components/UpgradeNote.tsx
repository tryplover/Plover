import type { ReactNode } from "react";
import { browser } from "wxt/browser";
import { isBlockedUrl } from "@/features/blocking/domains";
import { removedButBlocked, sitesToBlock } from "@/features/blocking/held";
import {
  FREE_LIMITS,
  maxBlockedSites,
  type Plan,
} from "@/features/plan/limits";
import { sendCommand } from "@/shared/messages";
import { PRICING_URL } from "@/shared/links";
import type { FocusState } from "@/shared/types";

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

interface BlockLimitProps {
  held: string[];
  staysBlocked: (domain: string) => boolean;
  isLocked?: (domain: string) => boolean;
  hint: string;
  limit?: number;
  atLimit?: ReactNode;
}

// Sites removed from the list during focus stay blocked, so on Free they still use up the limit.
export function blockLimitProps(
  plan: Plan,
  blocklist: string[],
  focus: FocusState,
): BlockLimitProps {
  const heldWith = (list: string[]) =>
    focus.on ? removedButBlocked(plan, focus.heldSites, list) : [];
  const held = heldWith(blocklist);
  const staysBlocked = (domain: string) =>
    heldWith(blocklist.filter((entry) => entry !== domain)).includes(domain);
  const max = maxBlockedSites(plan);
  if (max === Infinity) return { held, staysBlocked, hint: BLOCK_HINT };
  const limit = max - held.length;
  const enforced = sitesToBlock(
    plan,
    focus.on ? focus.heldSites : [],
    blocklist,
  );
  return {
    held,
    staysBlocked,
    hint:
      blocklist.length < limit
        ? `Blocks subdomains too. Up to ${max} sites on Free.`
        : BLOCK_HINT,
    limit,
    isLocked: (domain) => !isBlockedUrl(`https://${domain}/`, enforced),
    atLimit: (
      <UpgradeNote
        message={
          blocklist.length > limit
            ? `Free blocks your first ${max} sites.`
            : `Free blocks up to ${max} sites.`
        }
      />
    ),
  };
}
