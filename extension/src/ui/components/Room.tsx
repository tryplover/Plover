import type { ReactNode } from "react";
import { InkFilter } from "@/ui/components/InkFilter";

export function floorPath(y: number): string {
  return `M0 ${y + 6}C40 ${y - 2} 70 ${y + 9} 112 ${y + 4}S190 ${y - 3} 236 ${y + 5}S310 ${y + 8} 360 ${y + 1}V1400H0Z`;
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
