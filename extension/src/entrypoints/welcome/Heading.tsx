import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

export function Heading({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={ref} tabIndex={-1} className="plover-heading welcome-heading">
      {children}
    </h1>
  );
}
