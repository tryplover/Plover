import { useState } from "react";
import { liveUnlock, needsUnlock } from "@/features/unlock/wait";
import { EndFocusDialog } from "@/ui/components/EndFocusDialog";
import {
  END_FOCUS_WAIT_TARGET,
  EndFocusWait,
} from "@/ui/components/EndFocusWait";
import type { PanelContext } from "@/ui/components/panel-layout";
import { ToggleRow } from "@/ui/components/ToggleRow";

const FOCUS_DESCRIPTION = "Blocks your sites and keeps me quiet.";
const WAIT_DESCRIPTION = "Turning it off takes a 1-minute wait.";
const SWITCH_TARGET = "focus-mode";

function toggleDescription({ local, now }: PanelContext): string | undefined {
  if (!local.focus.on) return FOCUS_DESCRIPTION;
  return needsUnlock(local.focus, now) ? WAIT_DESCRIPTION : undefined;
}

interface FocusToggleProps {
  ctx: PanelContext;
  describe: boolean;
}

export function FocusToggle(props: FocusToggleProps) {
  const { local, now, announcer } = props.ctx;
  const unlock = liveUnlock(local.focus, now);
  if (unlock?.goal.kind !== "endFocus") return <ToggleWithConfirm {...props} />;
  return (
    <EndFocusWait
      unlock={unlock}
      now={now}
      onDone={(message) => announcer.announce(message, SWITCH_TARGET)}
    />
  );
}

function ToggleWithConfirm({ ctx, describe }: FocusToggleProps) {
  const { local, run, announcer } = ctx;
  const [confirming, setConfirming] = useState(false);
  const on = local.focus.on;
  if (confirming && !on) setConfirming(false);
  const toggle = () => {
    if (on && needsUnlock(local.focus, Date.now())) setConfirming(true);
    else void run({ type: "focus/set", on: !on });
  };
  const close = (focusTarget: string) => {
    setConfirming(false);
    announcer.requestFocus(focusTarget);
  };
  return (
    <>
      <ToggleRow
        label="Focus mode"
        description={describe ? toggleDescription(ctx) : undefined}
        checked={on}
        onChange={toggle}
        focusTarget={SWITCH_TARGET}
      />
      {confirming && (
        <EndFocusDialog
          onKeep={() => close(SWITCH_TARGET)}
          onStarted={() => close(END_FOCUS_WAIT_TARGET)}
        />
      )}
    </>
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
