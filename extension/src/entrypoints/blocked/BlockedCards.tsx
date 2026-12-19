import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { remainingSeconds } from "@/features/timer/machine";
import { formatClock } from "@/features/timer/clock";
import { blockedCopy } from "@/features/blocking/blocked-copy";
import { findActiveTask, firstOpenStep } from "@/features/tasks/active-step";
import type { LocalState } from "@/shared/types";
import { useCommandNotice } from "@/ui/components/useCommandNotice";
import { PeekButton } from "./PeekDialog";

type Copy = ReturnType<typeof blockedCopy>;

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

function endLabel(copy: Copy): string {
  return copy.action === "endFocus" ? "End focus" : "Turn blocking off";
}

function ConfirmButtons({
  copy,
  keepRef,
  busy,
  onEnd,
  onKeep,
}: {
  copy: Copy;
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
        {endLabel(copy)}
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
  local,
  copy,
  keepRef,
  error,
  busy,
  onEnd,
  onKeep,
}: {
  local: LocalState;
  copy: Copy;
  keepRef: RefObject<HTMLButtonElement | null>;
  error: string;
  busy: boolean;
  onEnd: () => void;
  onKeep: () => void;
}) {
  return (
    <div className="blocked-confirm" role="group" aria-label="Confirm">
      <p>
        {local.focus.on && local.focus.manualBlocking
          ? "Ending focus keeps manual blocking on. You can turn it off separately."
          : "This stops your block and unblocks all sites."}
      </p>
      <ConfirmButtons
        copy={copy}
        keepRef={keepRef}
        busy={busy}
        onEnd={onEnd}
        onKeep={onKeep}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function useEndAction(local: LocalState, copy: Copy, onEnded: () => void) {
  const [frozen, setFrozen] = useState<{
    local: LocalState;
    copy: Copy;
  } | null>(null);
  const { run, error, clearError } = useCommandNotice();
  async function end() {
    setFrozen({ local, copy });
    const ended = await run(
      copy.action === "endFocus"
        ? { type: "focus/set", on: false }
        : { type: "blocking/set", on: false },
    );
    setFrozen(null);
    if (ended) onEnded();
  }
  return { frozen, error, clearError, end };
}

function EndBlocking({ local, copy }: { local: LocalState; copy: Copy }) {
  const [confirming, setConfirming] = useState(false);
  const { endRef, keepRef } = useConfirmFocus(confirming);
  const action = useEndAction(local, copy, () => setConfirming(false));
  const { frozen, error } = action;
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
        {copy.action === "endFocus" ? "End focus early" : endLabel(copy)}
      </button>
    );
  }
  return (
    <ConfirmEnd
      local={frozen?.local ?? local}
      copy={frozen?.copy ?? copy}
      keepRef={keepRef}
      error={error}
      busy={frozen !== null}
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
  now,
  site,
  destination,
  canGoBack,
  onLeave,
}: {
  local: LocalState;
  now: number;
  site: string | null;
  destination: string | null;
  canGoBack: boolean;
  onLeave: () => void;
}) {
  const copy = blockedCopy(local);
  return (
    <section className="plover-card blocked-card">
      {site && <p className="blocked-site">{site}</p>}
      <h1>{copy.heading}</h1>
      <TaskLine local={local} />
      {copy.countdownTo !== null && (
        <p className="blocked-info">
          Next break in {formatClock(remainingSeconds(local.timer, now))}
        </p>
      )}
      <div className="blocked-actions">
        <button type="button" className="plover-btn-brand" onClick={onLeave}>
          {canGoBack ? "Back to work" : "Close tab"}
        </button>
        <EndBlocking local={local} copy={copy} />
        {destination && site && (
          <PeekButton site={site} destination={destination} />
        )}
      </div>
    </section>
  );
}
