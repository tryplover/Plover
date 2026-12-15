import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { currentTabDomain, suggestedSites } from "@/features/blocking/domains";
import { sendCommand } from "@/shared/messages";
import { updateSettings } from "@/shared/storage";
import { Buddy } from "@/ui/components/Buddy";
import { BlockList } from "@/ui/components/BlockList";
import { ToggleRow } from "@/ui/components/ToggleRow";
import { EmptyState } from "@/ui/components/EmptyState";
import { blockLimitProps } from "@/ui/components/UpgradeNote";
import type { Plan } from "@/features/plan/limits";

export function BlockingView({
  blocklist,
  plan,
  blockingOn,
  focusOn,
}: {
  blocklist: string[];
  plan: Plan;
  blockingOn: boolean;
  focusOn: boolean;
}) {
  const [tabUrl, setTabUrl] = useState<string | undefined>();

  useEffect(() => {
    let alive = true;
    void browser.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) => {
        if (alive) setTabUrl(tab?.url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="plover-card plover-card-fill">
      <h2 className="plover-card-title">Blocked sites</h2>
      {focusOn ? (
        <p className="plover-saved-meta">
          Focus mode is on, so these sites are blocked.
        </p>
      ) : (
        <ToggleRow
          label="Block sites now"
          checked={blockingOn}
          onChange={() =>
            void sendCommand({ type: "blocking/set", on: !blockingOn })
          }
        />
      )}
      <hr className="plover-divider" />
      <BlockList
        inputLabel="Add a site to block"
        items={blocklist}
        {...blockLimitProps(plan, blocklist.length)}
        onChange={(next) => void updateSettings({ blocklist: next })}
        suggestions={suggestedSites(blocklist)}
        currentSite={currentTabDomain(tabUrl, blocklist)}
        emptyState={
          <EmptyState
            buddy={
              <div className="plover-buddy-small">
                <Buddy state="idle" />
              </div>
            }
            message="No sites blocked yet."
          />
        }
      />
    </div>
  );
}
