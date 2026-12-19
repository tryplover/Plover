import { useState } from "react";
import { conflictDuring } from "@/features/calendar/events";
import type { Command } from "@/shared/messages";
import type { CalendarEvent, LocalState, Settings } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import type { PanelSurface } from "@/ui/components/panel-layout";
import { ToggleRow } from "@/ui/components/ToggleRow";

interface FocusSwitchProps {
  surface: PanelSurface;
  local: LocalState;
  settings: Settings;
  now: number;
  workMinutes: number;
  run: (command: Command) => Promise<boolean>;
}

function focusDescription(local: LocalState, idle: boolean) {
  return idle && !local.focus.on && !local.stopwatch
    ? "Runs the timer, blocks your sites and keeps me quiet."
    : undefined;
}

function useFocusToggle(props: FocusSwitchProps) {
  const { local, now, workMinutes, run } = props;
  const [conflict, setConflict] = useState<CalendarEvent | null>(null);

  function toggle() {
    const idle = local.timer.phase === "idle";
    if (!local.focus.on && idle && !local.stopwatch) {
      const clash = conflictDuring(
        local.calendar.events,
        now,
        now + workMinutes * 60_000,
      );
      if (clash) {
        setConflict(clash);
        return;
      }
    }
    setConflict(null);
    void run({ type: "focus/set", on: !local.focus.on });
  }

  function start(endBy?: number) {
    setConflict(null);
    void run({ type: "focus/set", on: true, endBy });
  }

  return { conflict, toggle, start };
}

export function FocusSwitch(props: FocusSwitchProps) {
  const { surface, local, settings, now, run } = props;
  const { conflict, toggle, start } = useFocusToggle(props);
  const idle = local.timer.phase === "idle";

  const showBlockNow =
    surface === "buddy" && !local.focus.on && settings.blocklist.length > 0;

  return (
    <div
      className={"plover-card plover-toggle-card" + (idle ? "" : " is-compact")}
    >
      <ToggleRow
        label="Focus mode"
        description={focusDescription(local, idle)}
        checked={local.focus.on}
        onChange={toggle}
      />
      {conflict && (
        <ConflictOffer
          event={conflict}
          now={now}
          takeFocus
          onShorten={(endBy) => start(endBy)}
          onAnyway={() => start()}
        />
      )}
      {showBlockNow && (
        <ToggleRow
          label="Block sites now"
          checked={local.blockingOn}
          onChange={() =>
            void run({ type: "blocking/set", on: !local.blockingOn })
          }
        />
      )}
    </div>
  );
}
