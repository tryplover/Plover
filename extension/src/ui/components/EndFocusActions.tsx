import type { RefObject } from "react";

export function EndFocusActions({
  offClassName,
  offDisabled,
  onTurnOff,
  onKeep,
  keepRef,
  keepFocusTarget,
}: {
  offClassName: "plover-btn-danger" | "plover-btn-secondary";
  offDisabled: boolean;
  onTurnOff: () => void;
  onKeep: () => void;
  keepRef?: RefObject<HTMLButtonElement | null>;
  keepFocusTarget?: string;
}) {
  return (
    <div className="end-focus-actions">
      <button
        type="button"
        className={offClassName}
        disabled={offDisabled}
        onClick={onTurnOff}
      >
        Turn it off
      </button>
      <button
        type="button"
        className="plover-btn-brand"
        ref={keepRef}
        data-focus-target={keepFocusTarget}
        onClick={onKeep}
      >
        Keep going
      </button>
    </div>
  );
}
