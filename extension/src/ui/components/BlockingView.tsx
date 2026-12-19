import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { currentTabDomain, suggestedSites } from "@/features/blocking/domains";
import { updateSettings } from "@/shared/storage";
import { Buddy } from "@/ui/components/Buddy";
import { BlockList } from "@/ui/components/BlockList";
import { ToggleRow } from "@/ui/components/ToggleRow";
import { blockLimitProps } from "@/ui/components/UpgradeNote";
import { useCommand } from "@/ui/hooks/useCommand";
import type { Plan } from "@/features/plan/limits";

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

function BlockSwitch({ blockingOn }: { blockingOn: boolean }) {
  const { run, error } = useCommand();
  return (
    <>
      <ToggleRow
        label="Block sites now"
        checked={blockingOn}
        onChange={() => void run({ type: "blocking/set", on: !blockingOn })}
      />
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function BlockingToggle({
  blockingOn,
  focusOn,
}: {
  blockingOn: boolean;
  focusOn: boolean;
}) {
  if (focusOn)
    return (
      <p className="plover-saved-meta">
        Focus mode is on, so these sites are blocked.
      </p>
    );
  return <BlockSwitch blockingOn={blockingOn} />;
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
  const tabUrl = useActiveTabUrl();
  return (
    <div className="plover-card plover-card-fill">
      <h2 className="plover-card-title">Blocked sites</h2>
      <BlockingToggle blockingOn={blockingOn} focusOn={focusOn} />
      <hr className="plover-divider" />
      <BlockList
        id={BLOCK_INPUT_ID}
        inputLabel="Add a site to block"
        items={blocklist}
        {...blockLimitProps(plan, blocklist.length)}
        onChange={(next) => void updateSettings({ blocklist: next })}
        suggestions={suggestedSites(blocklist)}
        currentSite={currentTabDomain(tabUrl, blocklist)}
        emptyState={<EmptyBlockList />}
      />
    </div>
  );
}
