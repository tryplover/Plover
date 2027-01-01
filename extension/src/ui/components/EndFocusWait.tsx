import { useState } from "react";
import { minutesAndSeconds, remainingWaitMs } from "@/features/unlock/wait";
import type { Command } from "@/shared/messages";
import type { Unlock } from "@/shared/types";
import { EndFocusActions } from "@/ui/components/EndFocusActions";
import { useCommand } from "@/ui/hooks/useCommand";
import "./EndFocus.css";

export const END_FOCUS_WAIT_TARGET = "end-focus-wait";

function useWaitCommand(onDone: (message: string) => void) {
  const [busy, setBusy] = useState(false);
  const { run, error } = useCommand();
  async function send(command: Command, message: string) {
    setBusy(true);
    const done = await run(command);
    setBusy(false);
    if (done) onDone(message);
  }
  return { busy, error, send };
}

function WaitClock({ remainingMs }: { remainingMs: number }) {
  const isOver = remainingMs === 0;
  return (
    <>
      <div className="end-focus-clock">
        <span className="plover-toggle-title">
          {isOver ? "Ready when you are" : "Focus mode can end in"}
        </span>
        <span className="end-focus-time" role="timer">
          {minutesAndSeconds(remainingMs)}
        </span>
      </div>
      <span className="plover-sr" role="status">
        {isOver ? "The wait is over. You can turn off focus mode." : ""}
      </span>
    </>
  );
}

export function EndFocusWait({
  unlock,
  now,
  onDone,
}: {
  unlock: Unlock;
  now: number;
  onDone: (message: string) => void;
}) {
  const { busy, error, send } = useWaitCommand(onDone);
  const remainingMs = remainingWaitMs(unlock, now);
  const isOver = remainingMs === 0;
  return (
    <div className="end-focus-wait" role="group" aria-label="Focus mode">
      <WaitClock remainingMs={remainingMs} />
      {error && <p role="alert">{error}</p>}
      <EndFocusActions
        offClassName="plover-btn-secondary"
        offDisabled={!isOver || busy}
        onTurnOff={() =>
          void send({ type: "unlock/finish" }, "Focus mode is off.")
        }
        onKeep={() =>
          void send({ type: "unlock/cancel" }, "Focus mode stays on.")
        }
        keepFocusTarget={END_FOCUS_WAIT_TARGET}
      />
    </div>
  );
}
