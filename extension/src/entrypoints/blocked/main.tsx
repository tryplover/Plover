import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { sendCommand } from "@/shared/messages";
import { remainingSeconds } from "@/features/timer/machine";
import { formatClock } from "@/ui/components/TimerControls";
import { blockedCopy } from "@/features/blocking/blocked-copy";
import {
  blockedDestination,
  redirectedFromTab,
} from "@/features/blocking/rules";
import { Buddy } from "@/ui/components/Buddy";
import { deriveBuddyState } from "@/features/buddy/buddy-state";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { applyStoredTheme } from "@/ui/theme";
import { PeekButton } from "./PeekDialog";
import "@/ui/base.css";
import "./blocked.css";

const destination = blockedDestination(location.hash);
const site = destination ? new URL(destination).hostname : null;
// A tab Plover redirected still has the blocked site one entry back.
const backSteps = redirectedFromTab(location.hash) ? 2 : 1;
const canGoBack = history.length > backSteps;

async function leave(): Promise<void> {
  if (canGoBack) {
    history.go(-backSteps);
    return;
  }
  const tab = await browser.tabs.getCurrent();
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id);
}

function Blocked() {
  const { local, now, ready } = useExtensionState();
  if (!ready) return null;
  if (!local.blockingOn) {
    return (
      <main className="blocked">
        <Buddy state={deriveBuddyState(local, now)} />
        <section className="plover-card blocked-card">
          <h1>Focus is over — you&apos;re free to go.</h1>
          {destination && site && (
            <div className="blocked-actions">
              <a className="plover-btn-compact blocked-link" href={destination}>
                Continue to {site}
              </a>
            </div>
          )}
        </section>
      </main>
    );
  }
  const copy = blockedCopy(local);
  return (
    <main className="blocked">
      <Buddy state={deriveBuddyState(local, now)} />
      <section className="plover-card blocked-card">
        {site && <p className="blocked-site">{site}</p>}
        <h1>{copy.heading}</h1>
        {copy.countdownTo !== null && (
          <p className="blocked-info">
            Next break in {formatClock(remainingSeconds(local.timer, now))}
          </p>
        )}
        <div className="blocked-actions">
          <button
            type="button"
            className="plover-btn-compact"
            onClick={() => void leave()}
          >
            {canGoBack ? "Go back" : "Close tab"}
          </button>
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={() =>
              void sendCommand(
                copy.action === "endFocus"
                  ? { type: "focus/set", on: false }
                  : { type: "blocking/set", on: false },
              )
            }
          >
            {copy.action === "endFocus"
              ? "End focus early"
              : "Turn blocking off"}
          </button>
          {destination && site && (
            <PeekButton site={site} destination={destination} />
          )}
        </div>
      </section>
    </main>
  );
}

applyStoredTheme();
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Blocked />);
}
