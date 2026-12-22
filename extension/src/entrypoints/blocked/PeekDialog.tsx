import { useId, useRef, useState } from "react";
import {
  PEEK_DEFAULT_MINUTES,
  PEEK_MAX_MINUTES,
  PEEK_MIN_MINUTES,
} from "@/features/blocking/peeks";
import { Stepper } from "@/ui/components/Stepper";
import { useCommand } from "@/ui/hooks/useCommand";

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
  const [minutes, setMinutes] = useState(PEEK_DEFAULT_MINUTES);
  const { busy, open } = usePeekOpen(site, destination, minutes, setFailed);
  return (
    <>
      <h2 id={titleId}>Open {site} for a few minutes?</h2>
      <p>Plover blocks it again when the time is up.</p>
      <label className="plover-sr" htmlFor={inputId}>
        Minutes
      </label>
      <Stepper
        inputId={inputId}
        label="Minutes"
        unit="min"
        value={minutes}
        min={PEEK_MIN_MINUTES}
        max={PEEK_MAX_MINUTES}
        onChange={setMinutes}
      />
      {failed && (
        <p className="blocked-dialog-error" role="alert">
          Plover couldn&apos;t open it. Try again.
        </p>
      )}
      <PeekActions
        minutes={minutes}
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
          dialog.current?.querySelector("input")?.focus();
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
