import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import {
  PEEK_DEFAULT_MINUTES,
  PEEK_MAX_MINUTES,
  PEEK_MIN_MINUTES,
} from "@/features/blocking/peeks";
import { clampInput } from "@/shared/number-input";
import { useCommand } from "@/ui/hooks/useCommand";

const clamp = (value: number) =>
  Math.min(PEEK_MAX_MINUTES, Math.max(PEEK_MIN_MINUTES, value));

function useMinutes() {
  const [minutes, setMinutes] = useState(PEEK_DEFAULT_MINUTES);
  const [draft, setDraft] = useState<string | null>(null);
  const arrow = (key: string) => {
    const base =
      draft !== null
        ? clampInput(draft, PEEK_MIN_MINUTES, PEEK_MAX_MINUTES)
        : minutes;
    setDraft(null);
    setMinutes(clamp(base + (key === "ArrowUp" ? 1 : -1)));
  };
  return {
    minutes,
    shown: draft ?? String(minutes),
    type: (raw: string) => setDraft(raw.replace(/\D/g, "")),
    step: (delta: number) => setMinutes((current) => clamp(current + delta)),
    commit(raw: string) {
      setDraft(null);
      setMinutes(clampInput(raw, PEEK_MIN_MINUTES, PEEK_MAX_MINUTES));
    },
    keyDown(event: KeyboardEvent<HTMLInputElement>) {
      if (event.key === "Enter") event.currentTarget.blur();
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        arrow(event.key);
      }
    },
  };
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      className="plover-btn-icon is-outlined"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function MinutesStepper({
  inputId,
  field,
}: {
  inputId: string;
  field: ReturnType<typeof useMinutes>;
}) {
  return (
    <div className="blocked-stepper">
      <StepButton
        label="Fewer minutes"
        disabled={field.minutes <= PEEK_MIN_MINUTES}
        onClick={() => field.step(-1)}
      >
        −
      </StepButton>
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        value={field.shown}
        onChange={(event) => field.type(event.target.value)}
        onBlur={(event) => field.commit(event.target.value)}
        onKeyDown={field.keyDown}
      />
      <StepButton
        label="More minutes"
        disabled={field.minutes >= PEEK_MAX_MINUTES}
        onClick={() => field.step(1)}
      >
        +
      </StepButton>
    </div>
  );
}

function PeekActions({
  minutes,
  busy,
  onOpen,
  onCancel,
}: {
  minutes: number;
  busy: boolean;
  onOpen: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="blocked-actions">
      <button
        type="button"
        className="plover-btn-brand"
        disabled={busy}
        onClick={() => onOpen()}
      >
        Open for {minutes} min
      </button>
      <button type="button" className="plover-btn-secondary" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

interface PeekTarget {
  site: string;
  destination: string;
}

function usePeekOpen(
  site: string,
  destination: string,
  minutes: number,
  setFailed: (failed: boolean) => void,
) {
  const [busy, setBusy] = useState(false);
  const { run } = useCommand();
  const open = () => {
    setBusy(true);
    void run({ type: "blocking/peek", domain: site, minutes }).then(
      (opened) => {
        setBusy(false);
        setFailed(!opened);
        if (opened) location.replace(destination);
      },
    );
  };
  return { busy, open };
}

interface PeekFormProps extends PeekTarget {
  titleId: string;
  onCancel: () => void;
  failed: boolean;
  setFailed: (failed: boolean) => void;
}

function PeekForm(props: PeekFormProps) {
  const { site, destination, titleId, onCancel, failed, setFailed } = props;
  const inputId = useId();
  const field = useMinutes();
  const { busy, open } = usePeekOpen(
    site,
    destination,
    field.minutes,
    setFailed,
  );
  return (
    <>
      <h2 id={titleId}>Open {site} for a few minutes?</h2>
      <p>Plover blocks it again when the time is up.</p>
      <label className="blocked-dialog-label" htmlFor={inputId}>
        Minutes
      </label>
      <MinutesStepper inputId={inputId} field={field} />
      {failed && (
        <p className="blocked-dialog-error" role="alert">
          Plover couldn&apos;t open it. Try again.
        </p>
      )}
      <PeekActions
        minutes={field.minutes}
        busy={busy}
        onOpen={open}
        onCancel={onCancel}
      />
    </>
  );
}

export function PeekButton(target: PeekTarget) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [failed, setFailed] = useState(false);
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
        <PeekForm
          {...target}
          titleId={titleId}
          onCancel={() => dialog.current?.close()}
          failed={failed}
          setFailed={setFailed}
        />
      </dialog>
    </>
  );
}
