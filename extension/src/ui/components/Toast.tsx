import { useEffect, useRef, useState } from "react";

const TOAST_MS = 5000;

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
  const root = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  // The action's autoFocus is not the user choosing to stay on the toast.
  const skipFocus = useRef(Boolean(actionLabel));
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
      {actionLabel && (
        <button
          type="button"
          className="plover-btn-compact"
          autoFocus
          onClick={onAction}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
