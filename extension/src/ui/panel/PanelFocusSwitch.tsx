import { Card } from "@/ui/cards/Card";
import { conflictDuring } from "@/features/calendar/events";
import { ConflictOffer } from "@/ui/calendar/CalendarNext";
import { showsSandyBird, type PanelContext } from "@/ui/panel/panel-layout";
import { ToggleRow } from "@/ui/controls/ToggleRow";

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

/** In-page panel only: block the list without starting Focus mode. */
export function BlockNowCard({ ctx }: { ctx: PanelContext }) {
  const { surface, local, settings, run } = ctx;
  if (surface !== "buddy" || local.focus.on || settings.blocklist.length === 0)
    return null;
  return (
    <Card className="plover-toggle-card is-compact">
      <ToggleRow
        label="Block sites now"
        checked={local.blockingOn}
        onChange={() =>
          void run({ type: "blocking/set", on: !local.blockingOn })
        }
      />
    </Card>
  );
}

/** Every Now state: the Focus mode switch sits in the room's top-right
 * corner, its label under it. Its explanation stays as its description. */
export function FocusCorner({ ctx }: { ctx: PanelContext }) {
  const { local } = ctx;
  const { toggle } = useFocusToggle(ctx);
  return (
    <div className="plover-focus-corner">
      <ToggleRow
        className="is-corner"
        label="Focus mode"
        description={focusDescription(ctx)}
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
    <Card className="plover-toggle-card">
      <ConflictOffer
        event={conflict}
        now={ctx.now}
        takeFocus
        onShorten={(endBy) => start(endBy)}
        onAnyway={() => start()}
      />
    </Card>
  );
}
