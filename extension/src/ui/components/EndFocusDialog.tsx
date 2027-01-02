import { useEffect, useId, useRef } from "react";
import type { KeyboardEvent } from "react";
import { EndFocusActions } from "@/ui/components/EndFocusActions";
import { SandyStage } from "@/ui/components/SandyBird";
import { useEndFocus } from "@/ui/hooks/useEndFocus";
import "./EndFocus.css";

// Escape also closes the in-page panel, so it stops at the dialog.
function keepEscape(event: KeyboardEvent) {
  if (event.key === "Escape") event.stopPropagation();
}

function useOpenOnMount() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    dialogRef.current?.showModal();
    keepRef.current?.focus();
  }, []);
  return { dialogRef, keepRef };
}

export function EndFocusDialog({
  onKeep,
  onStarted,
}: {
  onKeep: () => void;
  onStarted: () => void;
}) {
  const { dialogRef, keepRef } = useOpenOnMount();
  const titleId = useId();
  const { busy, error, end } = useEndFocus(onStarted);
  return (
    <dialog
      ref={dialogRef}
      className="plover-card end-focus-dialog"
      aria-labelledby={titleId}
      onKeyDown={keepEscape}
      onClose={onKeep}
    >
      <SandyStage reaction="butterfly" cue={1} />
      <h2 id={titleId}>Turn off focus mode?</h2>
      <p>
        Your sites open up after a 1-minute wait. Your timer and tasks carry on.
      </p>
      {error && <p role="alert">{error}</p>}
      <EndFocusActions
        offClassName="plover-btn-danger"
        offDisabled={busy}
        onTurnOff={() => void end()}
        onKeep={onKeep}
        keepRef={keepRef}
      />
    </dialog>
  );
}
