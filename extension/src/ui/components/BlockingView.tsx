import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { currentTabDomain, suggestedSites } from "@/features/blocking/domains";
import { sendCommand } from "@/shared/messages";
import { updateSettings } from "@/shared/storage";
import { Buddy } from "@/ui/components/Buddy";
import { BlockList } from "@/ui/components/BlockList";
import { ToggleRow } from "@/ui/components/ToggleRow";
import { blockLimitProps } from "@/ui/components/UpgradeNote";
import type { Plan } from "@/features/plan/limits";

const BLOCK_INPUT_ID = "plover-block-input";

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
        id={BLOCK_INPUT_ID}
        inputLabel="Add a site to block"
        items={blocklist}
        {...blockLimitProps(plan, blocklist.length)}
        onChange={(next) => void updateSettings({ blocklist: next })}
        suggestions={suggestedSites(blocklist)}
        currentSite={currentTabDomain(tabUrl, blocklist)}
        emptyState={
          <button
            type="button"
            className="plover-blocklist-empty"
            onClick={() => document.getElementById(BLOCK_INPUT_ID)?.focus()}
          >
            <span className="plover-blocklist-empty-face">
              <Buddy state="idle" placement="face" />
            </span>
            No sites blocked yet.
          </button>
        }
      />
    </div>
  );
}
