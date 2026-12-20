import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { currentTabDomain, suggestedSites } from "@/features/blocking/domains";
import { updateSettings } from "@/shared/storage";
import { Buddy } from "@/ui/components/Buddy";
import { BlockList } from "@/ui/components/BlockList";
import type { PanelContext } from "@/ui/components/panel-layout";
import { FocusToggle } from "@/ui/components/PanelFocusSwitch";
import { blockLimitProps } from "@/ui/components/UpgradeNote";

const BLOCK_INPUT_ID = "plover-block-input";

function useActiveTabUrl(): string | undefined {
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
  return tabUrl;
}

function EmptyBlockList() {
  return (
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
  );
}

export function BlockingView({ ctx }: { ctx: PanelContext }) {
  const { blocklist } = ctx.settings;
  const tabUrl = useActiveTabUrl();
  return (
    <div className="plover-card plover-card-fill">
      <h2 className="plover-card-title">Blocked sites</h2>
      <FocusToggle ctx={ctx} describe />
      <hr className="plover-divider" />
      <BlockList
        id={BLOCK_INPUT_ID}
        inputLabel="Add a site to block"
        items={blocklist}
        {...blockLimitProps(ctx.local.plan.plan, blocklist.length)}
        onChange={(next) => void updateSettings({ blocklist: next })}
        suggestions={suggestedSites(blocklist)}
        currentSite={currentTabDomain(tabUrl, blocklist)}
        emptyState={<EmptyBlockList />}
      />
    </div>
  );
}
