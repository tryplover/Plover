import type { ReactNode } from "react";
import { Button } from "@/ui/buttons/Button";
import { Icon } from "@/ui/visuals/Icon";

export interface PagerStep {
  label: string;
  disabled: boolean;
  onClick: () => void;
}

export function Pager({
  className,
  label,
  previous,
  next,
  children,
}: {
  className: string;
  label: string;
  previous: PagerStep;
  next: PagerStep;
  children: ReactNode;
}) {
  return (
    <nav className={className} aria-label={label}>
      <Button
        variant="secondary"
        disabled={previous.disabled}
        onClick={previous.onClick}
      >
        <Icon name="chevron-up" />
        {previous.label}
      </Button>
      {children}
      <Button
        variant="secondary"
        disabled={next.disabled}
        onClick={next.onClick}
      >
        {next.label}
        <Icon name="chevron-down" />
      </Button>
    </nav>
  );
}
