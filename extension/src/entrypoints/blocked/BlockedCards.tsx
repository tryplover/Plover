import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { wantsToEndFocus } from "@/features/blocking/rules";
import { findActiveTask, firstOpenStep } from "@/features/tasks/active-step";
import { liveUnlock, needsUnlock } from "@/features/unlock/steps";
import type { FocusState, LocalState, Unlock } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";
import { PeekButton } from "./PeekDialog";
import { UnlockSteps } from "./UnlockSteps";

export function FocusOverCard({
  destination,
  site,
}: {
  destination: string | null;
  site: string | null;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <section className="plover-card blocked-card">
      <h1 ref={headingRef} tabIndex={-1}>
        Focus is over. You&apos;re free to go.
      </h1>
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
  takesSteps,
  keepRef,
  error,
  busy,
  onEnd,
  onKeep,
}: {
  takesSteps: boolean;
  keepRef: RefObject<HTMLButtonElement | null>;
  error: string;
  busy: boolean;
  onEnd: () => void;
  onKeep: () => void;
}) {
  return (
    <div className="blocked-confirm" role="group" aria-label="Confirm">
      <p>This ends focus mode and unblocks all sites.</p>
      {takesSteps && <p>It takes a few short steps and a few minutes.</p>}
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
    const started = await run({
      type: "unlock/start",
      goal: { kind: "endFocus" },
    });
    setBusy(false);
    if (started) onEnded();
  }
  return { busy, error, clearError, end };
}

function EndFocus({ takesSteps }: { takesSteps: boolean }) {
  const [confirming, setConfirming] = useState(() =>
    wantsToEndFocus(location.hash),
  );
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
      takesSteps={takesSteps}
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

function unlockForPage(
  focus: FocusState,
  now: number,
  site: string | null,
): Unlock | null {
  const unlock = liveUnlock(focus, now);
  if (unlock?.goal.kind === "peek" && unlock.goal.domain !== site) return null;
  return unlock;
}

interface BlockingCardProps {
  local: LocalState;
  now: number;
  site: string | null;
  destination: string | null;
  canGoBack: boolean;
  onLeave: () => void;
}

function EntryButtons({
  local,
  now,
  site,
  destination,
  leaveLabel,
  onLeave,
}: Omit<BlockingCardProps, "canGoBack"> & { leaveLabel: string }) {
  return (
    <div className="blocked-actions">
      <button type="button" className="plover-btn-brand" onClick={onLeave}>
        {leaveLabel}
      </button>
      <EndFocus takesSteps={needsUnlock(local.focus, now)} />
      {destination && site && <PeekButton site={site} />}
    </div>
  );
}

function useStepsEnded(hasSteps: boolean) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [hadSteps, setHadSteps] = useState(hasSteps);
  const [ended, setEnded] = useState(false);
  if (hadSteps !== hasSteps) {
    setHadSteps(hasSteps);
    setEnded(hadSteps);
  }
  useEffect(() => {
    if (ended) headingRef.current?.focus();
  }, [ended]);
  return { ended, headingRef };
}

export function BlockingCard({ canGoBack, ...props }: BlockingCardProps) {
  const { local, now, site, destination, onLeave } = props;
  const unlock = unlockForPage(local.focus, now, site);
  const { ended, headingRef } = useStepsEnded(unlock !== null);
  const leaveLabel = canGoBack ? "Back to work" : "Close tab";
  return (
    <section className="plover-card blocked-card">
      {site && <p className="blocked-site">{site}</p>}
      <h1 ref={headingRef} tabIndex={-1}>
        {site ? "Blocked while focus mode is on" : "Turn off focus mode?"}
      </h1>
      <p className="plover-sr" role="status">
        {ended ? "The unlock steps ended." : ""}
      </p>
      <TaskLine local={local} />
      {unlock ? (
        <UnlockSteps
          unlock={unlock}
          now={now}
          destination={destination}
          leaveLabel={leaveLabel}
          onLeave={onLeave}
        />
      ) : (
        <EntryButtons {...props} leaveLabel={leaveLabel} />
      )}
    </section>
  );
}
