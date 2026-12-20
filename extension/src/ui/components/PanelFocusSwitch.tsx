import { conflictDuring } from "@/features/calendar/events";
import type { LocalState } from "@/shared/types";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import type { PanelContext } from "@/ui/components/panel-layout";
import { ToggleRow } from "@/ui/components/ToggleRow";

function focusDescription(local: LocalState, idle: boolean) {
  return idle && !local.focus.on && !local.stopwatch
    ? "Runs the timer, blocks your sites and keeps me quiet."
    : undefined;
}

function useFocusToggle(ctx: PanelContext) {
  const { local, now, workMinutes, run, focusConflict, setFocusConflict } = ctx;

  function toggle() {
    const idle = local.timer.phase === "idle";
    if (!local.focus.on && idle && !local.stopwatch) {
      const clash = conflictDuring(
        local.calendar.events,
        now,
        now + workMinutes * 60_000,
      );
      if (clash) {
        setFocusConflict(clash);
        return;
      }
    }
    setFocusConflict(null);
    void run({ type: "focus/set", on: !local.focus.on });
  }

  function start(endBy?: number) {
    setFocusConflict(null);
    void run({ type: "focus/set", on: true, endBy });
  }

  return { conflict: focusConflict, toggle, start };
}

export function FocusSwitch({ ctx }: { ctx: PanelContext }) {
  const { surface, local, settings, now, run } = ctx;
  const { conflict, toggle, start } = useFocusToggle(ctx);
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

/** Idle: the Focus mode switch sits in the room's top-right corner, its
 * label under it. Its explanation stays as the switch's description. */
export function FocusCorner({ ctx }: { ctx: PanelContext }) {
  const { local } = ctx;
  const { toggle } = useFocusToggle(ctx);
  return (
    <div className="plover-focus-corner">
      <ToggleRow
        className="is-corner"
        label="Focus mode"
        description={focusDescription(local, true)}
        checked={local.focus.on}
        onChange={toggle}
      />
    </div>
  );
}

/** Idle: a calendar clash found by the corner switch, shown in the flow. */
export function FocusConflictCard({ ctx }: { ctx: PanelContext }) {
  const { conflict, start } = useFocusToggle(ctx);
  if (!conflict) return null;
  return (
    <div className="plover-card plover-toggle-card">
      <ConflictOffer
        event={conflict}
        now={ctx.now}
        takeFocus
        onShorten={(endBy) => start(endBy)}
        onAnyway={() => start()}
      />
    </div>
  );
}
