import { useEffect, useRef } from "react";
import { parseUnlockGoal, WAIT_MS, waitEndsAt } from "@/features/unlock/wait";
import { sendCommand, type CommandResult } from "@/shared/messages";
import { isRecord } from "@/shared/parse";
import type { Unlock } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";

function finishedPeek(result: CommandResult): boolean {
  if (!result.ok || !isRecord(result.data)) return false;
  return parseUnlockGoal(result.data.unlocked)?.kind === "peek";
}

// Only the tab that finished the wait opens the site; other tabs stay.
function useFinish(destination: string | null) {
  const { send, error } = useCommand();
  const sending = useRef(false);
  async function finish() {
    if (sending.current) return;
    sending.current = true;
    const result = await send({ type: "unlock/finish" });
    sending.current = false;
    if (destination && finishedPeek(result)) location.replace(destination);
  }
  return { error, finish: () => void finish() };
}

function minutesAndSeconds(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function Countdown({ remainingMs }: { remainingMs: number }) {
  return (
    <>
      <p>Take a breath. You can carry on when the time is up.</p>
      <p className="blocked-countdown" role="timer">
        {minutesAndSeconds(remainingMs)}
      </p>
      <p className="plover-sr" role="status">
        {remainingMs === 0 ? "You can continue now." : ""}
      </p>
    </>
  );
}

function WaitActions({
  isOver,
  onFinish,
  leaveLabel,
  onLeave,
}: {
  isOver: boolean;
  onFinish: () => void;
  leaveLabel: string;
  onLeave: () => void;
}) {
  async function cancelAndLeave() {
    await sendCommand({ type: "unlock/cancel" });
    onLeave();
  }
  return (
    <div className="blocked-actions">
      {isOver && (
        <button
          type="button"
          className="plover-btn-secondary"
          onClick={onFinish}
        >
          Continue
        </button>
      )}
      <button
        type="button"
        className="plover-btn-brand"
        onClick={() => void cancelAndLeave()}
      >
        {leaveLabel}
      </button>
    </div>
  );
}

export function UnlockWait({
  unlock,
  now,
  destination,
  leaveLabel,
  onLeave,
}: {
  unlock: Unlock;
  now: number;
  destination: string | null;
  leaveLabel: string;
  onLeave: () => void;
}) {
  const { error, finish } = useFinish(destination);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  // The page clock can lag a wait that has just started.
  const remainingMs = Math.max(
    0,
    Math.min(waitEndsAt(unlock) - now, WAIT_MS[unlock.goal.kind]),
  );
  return (
    <div className="blocked-wait">
      <h2 ref={headingRef} tabIndex={-1}>
        Wait a moment
      </h2>
      <Countdown remainingMs={remainingMs} />
      {error && <p role="alert">{error}</p>}
      <WaitActions
        isOver={remainingMs === 0}
        onFinish={finish}
        leaveLabel={leaveLabel}
        onLeave={onLeave}
      />
    </div>
  );
}
