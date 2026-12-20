import type { ReactNode } from "react";

export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="history-actions plover-card-actions">{children}</div>;
}
