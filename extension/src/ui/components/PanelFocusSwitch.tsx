import { conflictDuring } from "@/features/calendar/events";
import { ConflictOffer } from "@/ui/components/CalendarNext";
import {
  showsSandyBird,
  type PanelContext,
} from "@/ui/components/panel-layout";
import { ToggleRow } from "@/ui/components/ToggleRow";

function focusDescription(ctx: PanelContext) {
  if (!ctx.facts.idle || ctx.local.focus.on || ctx.local.stopwatch)
    return undefined;
  return showsSandyBird(ctx)
    ? "Block your sites and focus."
    : "Runs the timer, blocks your sites and keeps me quiet.";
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
        description={focusDescription(ctx)}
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
