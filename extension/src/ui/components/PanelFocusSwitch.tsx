import type { PanelContext } from "@/ui/components/panel-layout";
import { ToggleRow } from "@/ui/components/ToggleRow";

const FOCUS_DESCRIPTION = "Blocks your sites and keeps me quiet.";

export function FocusToggle({
  ctx,
  describe,
}: {
  ctx: PanelContext;
  describe: boolean;
}) {
  const { local, run } = ctx;
  const on = local.focus.on;
  return (
    <ToggleRow
      label="Focus mode"
      description={describe && !on ? FOCUS_DESCRIPTION : undefined}
      checked={on}
      onChange={() => void run({ type: "focus/set", on: !on })}
    />
  );
}

export function FocusSwitch({ ctx }: { ctx: PanelContext }) {
  const roomy = ctx.facts.idle && !ctx.local.stopwatch;
  return (
    <div
      className={
        "plover-card plover-toggle-card" + (ctx.facts.idle ? "" : " is-compact")
      }
    >
      <FocusToggle ctx={ctx} describe={roomy} />
    </div>
  );
}
