import { useEffect, useRef, useState } from "react";

const TOAST_MS = 5000;

function useToastTimer(onDismiss: (hadFocus: boolean) => void) {
  const root = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  useEffect(() => {
    if (hovered || focused) return;
    const timeoutId = setTimeout(
      () =>
        dismiss.current(
          root.current?.contains(root.current.ownerDocument.activeElement) ??
            false,
        ),
      TOAST_MS,
    );
    return () => clearTimeout(timeoutId);
  }, [hovered, focused]);
  return { root, setHovered, setFocused };
}

function ToastAction({
  label,
  onAction,
}: {
  label: string;
  onAction?: () => void;
}) {
  return (
    <button
      type="button"
      className="plover-btn-compact"
      autoFocus
      onClick={onAction}
    >
      {label}
    </button>
  );
}

export function Toast({
  message,
  actionLabel,
  onAction,
  onDismiss,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: (hadFocus: boolean) => void;
}) {
  const { root, setHovered, setFocused } = useToastTimer(onDismiss);
  // The action's autoFocus is not the user choosing to stay on the toast.
  const skipFocus = useRef(Boolean(actionLabel));

  return (
    <div
      ref={root}
      className="plover-toast"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => {
        if (skipFocus.current) skipFocus.current = false;
        else setFocused(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      <p className="plover-toast-message" title={message}>
        {message}
      </p>
      {actionLabel && <ToastAction label={actionLabel} onAction={onAction} />}
    </div>
  );
}
