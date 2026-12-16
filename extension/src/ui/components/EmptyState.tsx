import type { ReactNode } from "react";

export function EmptyState({
  buddy,
  message,
  action,
}: {
  buddy?: ReactNode;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="plover-empty">
      {buddy}
      <p>{message}</p>
      {action}
    </div>
  );
}
