import { useEffect, useRef } from "react";

export const TOAST_MS = 5000;

export function Toast({
  message,
  actionLabel,
  onAction,
  onDismiss,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}) {
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  useEffect(() => {
    const t = setTimeout(() => dismiss.current(), TOAST_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="plover-toast" role="status">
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
