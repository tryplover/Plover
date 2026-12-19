import { useId, useRef, useState } from "react";
import {
  PEEK_DEFAULT_MINUTES,
  PEEK_MAX_MINUTES,
  PEEK_MIN_MINUTES,
} from "@/features/blocking/peeks";
import { sendCommand } from "@/shared/messages";
import { clampInput } from "@/shared/number-input";

export function PeekButton({
  site,
  destination,
}: {
  site: string;
  destination: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const inputId = useId();
  const [minutes, setMinutes] = useState(PEEK_DEFAULT_MINUTES);
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const clamp = (value: number) =>
    Math.min(PEEK_MAX_MINUTES, Math.max(PEEK_MIN_MINUTES, value));
  const commit = (raw: string) => {
    setDraft(null);
    setMinutes(clampInput(raw, PEEK_MIN_MINUTES, PEEK_MAX_MINUTES));
  };

  const open = async () => {
    setBusy(true);
    const response = await sendCommand({
      type: "blocking/peek",
      domain: site,
      minutes,
    });
    setBusy(false);
    if (response.ok) location.replace(destination);
    else setFailed(true);
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="plover-btn-secondary blocked-peek"
        onClick={() => {
          setFailed(false);
          dialog.current?.showModal();
        }}
      >
        Open for a few minutes…
      </button>
      <dialog
        ref={dialog}
        className="plover-card blocked-dialog"
        aria-labelledby={titleId}
        onClose={() => trigger.current?.focus()}
      >
        <h2 id={titleId}>Open {site} for a few minutes?</h2>
        <p>Plover blocks it again when the time is up.</p>
        <label className="blocked-dialog-label" htmlFor={inputId}>
          Minutes
        </label>
        <div className="blocked-stepper">
          <button
            type="button"
            className="plover-btn-icon is-outlined"
            aria-label="Fewer minutes"
            disabled={minutes <= PEEK_MIN_MINUTES}
            onClick={() => setMinutes((current) => clamp(current - 1))}
          >
            −
          </button>
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            value={draft ?? String(minutes)}
            onChange={(event) =>
              setDraft(event.target.value.replace(/\D/g, ""))
            }
            onBlur={(event) => commit(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                const base =
                  draft !== null
                    ? clampInput(draft, PEEK_MIN_MINUTES, PEEK_MAX_MINUTES)
                    : minutes;
                setDraft(null);
                setMinutes(clamp(base + (event.key === "ArrowUp" ? 1 : -1)));
              }
            }}
          />
          <button
            type="button"
            className="plover-btn-icon is-outlined"
            aria-label="More minutes"
            disabled={minutes >= PEEK_MAX_MINUTES}
            onClick={() => setMinutes((current) => clamp(current + 1))}
          >
            +
          </button>
        </div>
        {failed && (
          <p className="blocked-dialog-error" role="alert">
            Plover couldn&apos;t open it. Try again.
          </p>
        )}
        <div className="blocked-actions">
          <button
            type="button"
            className="plover-btn-brand"
            disabled={busy}
            onClick={() => void open()}
          >
            Open for {minutes} min
          </button>
          <button
            type="button"
            className="plover-btn-secondary"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}
