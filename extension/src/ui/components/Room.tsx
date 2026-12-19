import type { ReactNode } from "react";
import { InkFilter } from "@/ui/components/InkFilter";

export function floorPath(baseY: number): string {
  return `M0 ${baseY + 6}C40 ${baseY - 2} 70 ${baseY + 9} 112 ${baseY + 4}S190 ${baseY - 3} 236 ${baseY + 5}S310 ${baseY + 8} 360 ${baseY + 1}V1400H0Z`;
}

export function Room({
  floorY,
  className,
  children,
  tabs,
}: {
  floorY: number;
  className?: string;
  children: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <>
      <InkFilter />
      {tabs}
      <div className={className ? `plover-sheet ${className}` : "plover-sheet"}>
        <svg
          className="plover-floor"
          viewBox="0 0 360 1400"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={floorPath(floorY)} />
        </svg>
        {children}
      </div>
    </>
  );
}
