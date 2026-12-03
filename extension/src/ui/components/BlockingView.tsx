import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { currentTabDomain, suggestedSites } from "@/features/blocking/domains";
import { sendCommand } from "@/shared/messages";
import { updateSettings } from "@/shared/storage";
import { Buddy } from "@/ui/components/Buddy";
import { BlockList } from "@/ui/components/BlockList";
import { EmptyState } from "@/ui/components/EmptyState";

export function BlockingView({
  blocklist,
  blockingOn,
  focusOn,
}: {
  blocklist: string[];
  blockingOn: boolean;
  focusOn: boolean;
}) {
  const [tabUrl, setTabUrl] = useState<string | undefined>();
  const [offerTurnOn, setOfferTurnOn] = useState(false);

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

  function save(next: string[]) {
    if (blocklist.length === 0 && next.length > 0 && !blockingOn && !focusOn)
      setOfferTurnOn(true);
    void updateSettings({ blocklist: next });
  }

  return (
    <div className="plover-card">
      <h2 className="plover-card-title">Blocked sites</h2>
      {focusOn ? (
        <p className="plover-saved-meta">
          Focus mode is on, so these sites are blocked.
        </p>
      ) : (
        <label className="plover-toggle">
          Block sites now
          <input
            type="checkbox"
            checked={blockingOn}
            onChange={() =>
              void sendCommand({ type: "blocking/set", on: !blockingOn })
            }
          />
        </label>
      )}
      {offerTurnOn && !blockingOn && !focusOn && (
        <button
          type="button"
          className="plover-btn-secondary"
          onClick={() => {
            setOfferTurnOn(false);
            void sendCommand({ type: "blocking/set", on: true });
          }}
        >
          Turn on blocking
        </button>
      )}
      <BlockList
        inputLabel="Add a site to block"
        items={blocklist}
        onChange={save}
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
