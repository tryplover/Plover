import { useEffect, useRef, useState } from "react";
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
import { findActiveTask, firstOpenStep } from "@/features/tasks/active-step";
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
  const [confirming, setConfirming] = useState(false);
  const endRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (confirming) {
      opened.current = true;
      keepRef.current?.focus();
    } else if (opened.current) {
      opened.current = false;
      endRef.current?.focus();
    }
  }, [confirming]);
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
  const task = findActiveTask(local.tasks, local.activeTaskId);
  const step = firstOpenStep(task);
  return (
    <main className="blocked">
      <Buddy state={deriveBuddyState(local, now)} />
      <section className="plover-card blocked-card">
        {site && <p className="blocked-site">{site}</p>}
        <h1>{copy.heading}</h1>
        {task && (
          <p className="blocked-task">
            You were on: {task.title}
            {step && ` · ${step.title}`}
          </p>
        )}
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
            {canGoBack ? "Back to work" : "Close tab"}
          </button>
          {confirming ? (
            <div className="blocked-confirm" role="group" aria-label="Confirm">
              <p>This stops your block and unblocks all sites.</p>
              <div className="blocked-confirm-actions">
                <button
                  type="button"
                  className="plover-btn-danger"
                  onClick={() =>
                    void sendCommand(
                      copy.action === "endFocus"
                        ? { type: "focus/set", on: false }
                        : { type: "blocking/set", on: false },
                    )
                  }
                >
                  {copy.action === "endFocus"
                    ? "End focus"
                    : "Turn blocking off"}
                </button>
                <button
                  type="button"
                  className="plover-btn-secondary"
                  ref={keepRef}
                  onClick={() => setConfirming(false)}
                >
                  Keep going
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="plover-btn-secondary"
              ref={endRef}
              onClick={() => setConfirming(true)}
            >
              {copy.action === "endFocus"
                ? "End focus early"
                : "Turn blocking off"}
            </button>
          )}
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
