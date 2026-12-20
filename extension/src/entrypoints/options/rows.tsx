import type { ReactNode } from "react";
import { joinClasses } from "@/ui/join-classes";

export function SettingsRows({ children }: { children: ReactNode }) {
  return <div className="settings-rows">{children}</div>;
}

export function SettingsRow({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={joinClasses("settings-row", className)}>{children}</div>
  );
}

/** Title with an optional description line underneath. */
export function SettingsText({
  title,
  sub,
  live = false,
}: {
  title: ReactNode;
  sub?: ReactNode;
  live?: boolean;
}) {
  return (
    <span className="settings-text">
      <span className="settings-title">{title}</span>
      {sub !== undefined && (
        <span className="settings-sub" aria-live={live ? "polite" : undefined}>
          {sub}
        </span>
      )}
    </span>
  );
}

/** A row with a plain title on the left and a control on the right. */
export function ControlRow({
  title,
  className,
  children,
}: {
  title: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <SettingsRow className={className}>
      <span className="settings-title">{title}</span>
      {children}
    </SettingsRow>
  );
}
