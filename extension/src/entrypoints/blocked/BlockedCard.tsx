import { SectionCard } from "@/ui/cards/SectionCard";
import type { ReactNode } from "react";

/** The centred card shell shared by the blocked-page states. */
export function BlockedCard({ children }: { children: ReactNode }) {
  return <SectionCard className="blocked-card">{children}</SectionCard>;
}
