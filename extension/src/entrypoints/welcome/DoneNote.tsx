import type { ReactNode } from "react";

export function DoneNote({ children }: { children: ReactNode }) {
  return (
    <p className="welcome-done">
      <span aria-hidden="true" className="welcome-tick">
        ✓
      </span>
      {children}
    </p>
  );
}
