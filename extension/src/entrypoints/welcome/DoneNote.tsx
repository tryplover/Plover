import type { ReactNode } from "react";
import { DoneMark } from "../../ui/visuals/DoneMark";

export function DoneNote({ children }: { children: ReactNode }) {
  return (
    <p className="welcome-done">
      <DoneMark />
      {children}
    </p>
  );
}
