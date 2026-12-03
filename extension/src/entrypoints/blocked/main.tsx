import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { sendCommand } from "@/shared/messages";
import { remainingSeconds } from "@/features/timer/machine";
import { formatClock } from "@/ui/components/TimerControls";
import { blockedCopy } from "@/features/blocking/blocked-copy";
import { blockedDestination } from "@/features/blocking/rules";
import { findActiveTask, firstOpenStep } from "@/features/tasks/active-step";
import { Buddy } from "@/ui/components/Buddy";
import { deriveBuddyState } from "@/features/buddy/buddy-state";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { applyStoredTheme } from "@/ui/theme";
import "@/ui/base.css";
import "./blocked.css";

const destination = blockedDestination(location.hash);
const site = destination ? new URL(destination).hostname : null;

function backToWork() {
  if (history.length > 1) history.back();
  else window.close();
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
        <h1>Focus is over — you&apos;re free to go.</h1>
        {destination && site && (
          <a className="blocked-continue" href={destination}>
            Continue to {site}
          </a>
        )}
      </main>
    );
  }
  const copy = blockedCopy(local);
  const task = findActiveTask(local.tasks, local.activeTaskId);
  const step = firstOpenStep(task);
  return (
    <main className="blocked">
      <Buddy state={deriveBuddyState(local, now)} />
      {site && <p className="blocked-site">{site}</p>}
      <h1>{copy.heading}</h1>
      {copy.countdownTo !== null && (
        <p className="blocked-clock">
          <span className="blocked-clock-label">Next break in</span>
          {formatClock(remainingSeconds(local.timer, now))}
        </p>
      )}
      {task && (
        <p className="blocked-task">
          You were on: {task.title}
          {step && ` · ${step.title}`}
        </p>
      )}
      <button type="button" className="plover-btn-brand" onClick={backToWork}>
        Back to work
      </button>
      {confirming ? (
        <div className="blocked-confirm" role="group" aria-label="Confirm">
          <p>This stops your block and unblocks all sites.</p>
          <div className="blocked-confirm-actions">
            <button
              type="button"
              className="plover-saved-delete"
              onClick={() =>
                void sendCommand(
                  copy.action === "endFocus"
                    ? { type: "focus/set", on: false }
                    : { type: "blocking/set", on: false },
                )
              }
            >
              {copy.action === "endFocus" ? "End focus" : "Turn blocking off"}
            </button>
            <button
              type="button"
              ref={keepRef}
              onClick={() => setConfirming(false)}
            >
              Keep going
            </button>
          </div>
        </div>
      ) : (
        <button type="button" ref={endRef} onClick={() => setConfirming(true)}>
          {copy.action === "endFocus" ? "End focus early" : "Turn blocking off"}
        </button>
      )}
    </main>
  );
}

applyStoredTheme();
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Blocked />);
}
