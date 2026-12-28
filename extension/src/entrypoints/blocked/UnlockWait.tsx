import { useEffect, useRef } from "react";
import { parseUnlockGoal, WAIT_MS, waitEndsAt } from "@/features/unlock/wait";
import { sendCommand, type CommandResult } from "@/shared/messages";
import { isRecord } from "@/shared/parse";
import type { Unlock, UnlockGoal } from "@/shared/types";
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

function exitCopy(goal: UnlockGoal): { button: string; hint: string } {
  return goal.kind === "peek"
    ? {
        button: `Open for ${goal.minutes} min`,
        hint: "Take a breath. You can open the site after this.",
      }
    : {
        button: "End focus mode",
        hint: "Take a breath. You can end focus mode after this.",
      };
}

function Countdown({
  hint,
  remainingMs,
}: {
  hint: string;
  remainingMs: number;
}) {
  return (
    <>
      <p>{hint}</p>
      <p className="blocked-countdown" role="timer">
        {minutesAndSeconds(remainingMs)}
      </p>
      <p className="plover-sr" role="status">
        {remainingMs === 0 ? "The time is up." : ""}
      </p>
    </>
  );
}

function WaitActions({
  exitLabel,
  isOver,
  onFinish,
  leaveLabel,
  onLeave,
}: {
  exitLabel: string;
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
      <button
        type="button"
        className="plover-btn-brand"
        onClick={() => void cancelAndLeave()}
      >
        {leaveLabel}
      </button>
      <button
        type="button"
        className="plover-btn-secondary"
        disabled={!isOver}
        onClick={onFinish}
      >
        {exitLabel}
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
  const copy = exitCopy(unlock.goal);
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
      <Countdown hint={copy.hint} remainingMs={remainingMs} />
      {error && <p role="alert">{error}</p>}
      <WaitActions
        exitLabel={copy.button}
        isOver={remainingMs === 0}
        onFinish={finish}
        leaveLabel={leaveLabel}
        onLeave={onLeave}
      />
    </div>
  );
}
