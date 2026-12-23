import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { findActiveTask, firstOpenStep } from "@/features/tasks/active-step";
import type { LocalState } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";
import { PeekButton } from "./PeekDialog";

export function FocusOverCard({
  destination,
  site,
}: {
  destination: string | null;
  site: string | null;
}) {
  return (
    <section className="plover-card blocked-card">
      <h1>Focus is over — you&apos;re free to go.</h1>
      {destination && site && (
        <div className="blocked-actions">
          <a className="plover-btn-brand blocked-link" href={destination}>
            Continue to {site}
          </a>
        </div>
      )}
    </section>
  );
}

function useConfirmFocus(confirming: boolean) {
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
  return { endRef, keepRef };
}

function ConfirmButtons({
  keepRef,
  busy,
  onEnd,
  onKeep,
}: {
  keepRef: RefObject<HTMLButtonElement | null>;
  busy: boolean;
  onEnd: () => void;
  onKeep: () => void;
}) {
  return (
    <div className="blocked-confirm-actions">
      <button
        type="button"
        className="plover-btn-danger"
        disabled={busy}
        onClick={onEnd}
      >
        End focus
      </button>
      <button
        type="button"
        className="plover-btn-secondary"
        ref={keepRef}
        disabled={busy}
        onClick={onKeep}
      >
        Keep going
      </button>
    </div>
  );
}

function ConfirmEnd({
  keepRef,
  error,
  busy,
  onEnd,
  onKeep,
}: {
  keepRef: RefObject<HTMLButtonElement | null>;
  error: string;
  busy: boolean;
  onEnd: () => void;
  onKeep: () => void;
}) {
  return (
    <div className="blocked-confirm" role="group" aria-label="Confirm">
      <p>This ends focus mode and unblocks all sites.</p>
      <ConfirmButtons
        keepRef={keepRef}
        busy={busy}
        onEnd={onEnd}
        onKeep={onKeep}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function useEndAction(onEnded: () => void) {
  const [busy, setBusy] = useState(false);
  const { run, error, clearError } = useCommand();
  async function end() {
    setBusy(true);
    const ended = await run({ type: "focus/set", on: false });
    setBusy(false);
    if (ended) onEnded();
  }
  return { busy, error, clearError, end };
}

function EndFocus() {
  const [confirming, setConfirming] = useState(false);
  const { endRef, keepRef } = useConfirmFocus(confirming);
  const action = useEndAction(() => setConfirming(false));
  const { busy, error } = action;
  const setOpen = (open: boolean) => {
    action.clearError();
    setConfirming(open);
  };
  if (!confirming) {
    return (
      <button
        type="button"
        className="plover-btn-secondary"
        ref={endRef}
        onClick={() => setOpen(true)}
      >
        End focus early
      </button>
    );
  }
  return (
    <ConfirmEnd
      keepRef={keepRef}
      error={error}
      busy={busy}
      onEnd={() => void action.end()}
      onKeep={() => setOpen(false)}
    />
  );
}

function TaskLine({ local }: { local: LocalState }) {
  const task = findActiveTask(local.tasks, local.activeTaskId);
  const step = firstOpenStep(task);
  if (!task) return null;
  return (
    <p className="blocked-task">
      You were on: {task.title}
      {step && ` · ${step.title}`}
    </p>
  );
}

export function BlockingCard({
  local,
  site,
  destination,
  canGoBack,
  onLeave,
}: {
  local: LocalState;
  site: string | null;
  destination: string | null;
  canGoBack: boolean;
  onLeave: () => void;
}) {
  return (
    <section className="plover-card blocked-card">
      {site && <p className="blocked-site">{site}</p>}
      <h1>Blocked while focus mode is on</h1>
      <TaskLine local={local} />
      <div className="blocked-actions">
        <button type="button" className="plover-btn-brand" onClick={onLeave}>
          {canGoBack ? "Back to work" : "Close tab"}
        </button>
        <EndFocus />
        {destination && site && (
          <PeekButton site={site} destination={destination} />
        )}
      </div>
    </section>
  );
}
