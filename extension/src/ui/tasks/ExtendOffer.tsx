import { useEffect, useRef } from "react";
import { EXTEND_OFFER_TEXT } from "@/features/buddy/buddy-state";
import { useCommand } from "@/ui/hooks/useCommand";

export function ExtendOffer({ onShown }: { onShown: () => void }) {
  const keepRef = useRef<HTMLButtonElement>(null);
  const shown = useRef(onShown);
  const { run, error } = useCommand();
  useEffect(() => {
    keepRef.current?.focus();
    shown.current();
  }, []);
  return (
    <div className="plover-extend" role="group" aria-label="Keep going?">
      <h2 className="plover-heading">{EXTEND_OFFER_TEXT}</h2>
      <p>Keep going turns this into a full block. Stop here saves your time.</p>
      <div className="plover-row">
        <button
          ref={keepRef}
          type="button"
          className="plover-btn-brand"
          onClick={() => void run({ type: "timer/keepGoing" })}
        >
          Keep going
        </button>
        <button
          type="button"
          className="plover-btn-secondary"
          onClick={() => void run({ type: "timer/stopHere" })}
        >
          Stop here
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
