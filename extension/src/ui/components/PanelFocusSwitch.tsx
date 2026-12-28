import { browser } from "wxt/browser";
import { unlockPagePath } from "@/features/blocking/rules";
import { needsUnlock } from "@/features/unlock/wait";
import type { PanelContext } from "@/ui/components/panel-layout";
import { ToggleRow } from "@/ui/components/ToggleRow";

const FOCUS_DESCRIPTION = "Blocks your sites and keeps me quiet.";
const WAIT_DESCRIPTION = "Turning it off takes a 1-minute wait.";

function openUnlockPage(): void {
  void browser.tabs.create({
    url: browser.runtime.getURL(unlockPagePath()),
  });
}

function toggleDescription({ local, now }: PanelContext): string | undefined {
  if (!local.focus.on) return FOCUS_DESCRIPTION;
  return needsUnlock(local.focus, now) ? WAIT_DESCRIPTION : undefined;
}

export function FocusToggle({
  ctx,
  describe,
}: {
  ctx: PanelContext;
  describe: boolean;
}) {
  const { local, run } = ctx;
  const on = local.focus.on;
  const toggle = () => {
    if (on && needsUnlock(local.focus, Date.now())) openUnlockPage();
    else void run({ type: "focus/set", on: !on });
  };
  return (
    <ToggleRow
      label="Focus mode"
      description={describe ? toggleDescription(ctx) : undefined}
      checked={on}
      onChange={toggle}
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
