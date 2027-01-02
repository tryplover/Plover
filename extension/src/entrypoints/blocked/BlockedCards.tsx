import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { findActiveTask, firstOpenStep } from "@/features/tasks/active-step";
import { liveUnlock, needsUnlock } from "@/features/unlock/wait";
import type { FocusState, LocalState, Unlock } from "@/shared/types";
import { useEndFocus } from "@/ui/hooks/useEndFocus";
import { PeekButton } from "./PeekDialog";
import { UnlockWait } from "./UnlockWait";

interface OpenSite {
  destination: string | null;
  site: string | null;
}

function FreeToGoCard({
  heading,
  note,
  destination,
  site,
}: OpenSite & { heading: string; note?: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <section className="plover-card blocked-card">
      <h1 ref={headingRef} tabIndex={-1}>
        {heading}
      </h1>
      {note && <p>{note}</p>}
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

export function FocusOverCard(props: OpenSite) {
  return (
    <FreeToGoCard heading="Focus is over. You're free to go." {...props} />
  );
}

export function PeekOpenCard({
  until,
  now,
  ...props
}: OpenSite & { until: number; now: number }) {
  return (
    <FreeToGoCard
      heading={`${props.site} is open right now`}
      note={`I'll block it again in ${Math.ceil((until - now) / 60_000)} min.`}
      {...props}
    />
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
  needsWait,
  keepRef,
  error,
  busy,
  onEnd,
  onKeep,
}: {
  needsWait: boolean;
  keepRef: RefObject<HTMLButtonElement | null>;
  error: string;
  busy: boolean;
  onEnd: () => void;
  onKeep: () => void;
}) {
  return (
    <div className="blocked-confirm" role="group" aria-label="Confirm">
      <p>This ends focus mode and unblocks all sites.</p>
      {needsWait && <p>There&apos;s a 1-minute wait first.</p>}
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

function EndFocus({ needsWait }: { needsWait: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const { endRef, keepRef } = useConfirmFocus(confirming);
  const action = useEndFocus(() => setConfirming(false));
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
      needsWait={needsWait}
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

export function unlockForPage(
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
      <EndFocus needsWait={needsUnlock(local.focus, now)} />
      {destination && site && <PeekButton site={site} />}
    </div>
  );
}

function useWaitEnded(isWaiting: boolean) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [wasWaiting, setWasWaiting] = useState(isWaiting);
  const [ended, setEnded] = useState(false);
  if (wasWaiting !== isWaiting) {
    setWasWaiting(isWaiting);
    setEnded(wasWaiting);
  }
  useEffect(() => {
    if (ended) headingRef.current?.focus();
  }, [ended]);
  return { ended, headingRef };
}

export function BlockingCard({ canGoBack, ...props }: BlockingCardProps) {
  const { local, now, site, destination, onLeave } = props;
  const unlock = unlockForPage(local.focus, now, site);
  const { ended, headingRef } = useWaitEnded(unlock !== null);
  const leaveLabel = canGoBack ? "Back to work" : "Close tab";
  return (
    <section className="plover-card blocked-card">
      {site && <p className="blocked-site">{site}</p>}
      <h1 ref={headingRef} tabIndex={-1}>
        Blocked while focus mode is on
      </h1>
      <p className="plover-sr" role="status">
        {ended ? "This wait has ended." : ""}
      </p>
      <TaskLine local={local} />
      {unlock ? (
        <UnlockWait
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
