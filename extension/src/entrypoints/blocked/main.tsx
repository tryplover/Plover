import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { remainingWaitMs } from "@/features/unlock/wait";
import type { Unlock } from "@/shared/types";
import { sendCommand } from "@/shared/messages";
import {
  blockedDestination,
  redirectedFromTab,
} from "@/features/blocking/rules";
import { Room } from "@/ui/components/Room";
import { SandyBird } from "@/ui/components/SandyBird";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { applyStoredTheme } from "@/ui/theme";
import { BlockingCard, FocusOverCard, unlockForPage } from "./BlockedCards";
import "@/ui/base.css";
import "./blocked.css";

const destination = blockedDestination(location.hash);
const site = destination ? new URL(destination).hostname : null;
// A tab Plover redirected still has the blocked site one entry back.
const backSteps = redirectedFromTab(location.hash) ? 2 : 1;
const canGoBack = history.length > backSteps;

async function leave(): Promise<void> {
  if (canGoBack) {
    history.go(-backSteps);
    return;
  }
  const tab = await browser.tabs.getCurrent();
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id);
}

const FLOOR_Y = 24 + 160;

function BlockedRoom({
  bird,
  children,
}: {
  bird: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="plover-page blocked">
      <div className="blocked-stage">
        <Room floorY={FLOOR_Y} className="blocked-room">
          <div className="blocked-wall">{bird}</div>
          {children}
        </Room>
      </div>
    </main>
  );
}

const WAIT_REACTIONS = ["sneeze", "butterfly"] as const;
const WAIT_REACTION_EVERY_MS = 15_000;

function WaitingBird({ unlock, now }: { unlock: Unlock; now: number }) {
  const waitedMs = Math.max(0, now - unlock.startedAt);
  const turn = Math.floor(waitedMs / WAIT_REACTION_EVERY_MS);
  const isOver = remainingWaitMs(unlock, now) === 0;
  return (
    <SandyBird
      reaction={WAIT_REACTIONS[turn % WAIT_REACTIONS.length]}
      cue={isOver ? 0 : turn + 1}
    />
  );
}

function Blocked() {
  const { local, now, ready } = useExtensionState();
  if (!ready) return null;
  if (!local.focus.on) {
    return (
      <BlockedRoom bird={<SandyBird key="over" reaction="swoop" cue={1} />}>
        <FocusOverCard destination={destination} site={site} />
      </BlockedRoom>
    );
  }
  const unlock = unlockForPage(local.focus, now, site);
  return (
    <BlockedRoom
      bird={
        unlock ? (
          <WaitingBird key="waiting" unlock={unlock} now={now} />
        ) : (
          <SandyBird key="blocked" reaction="butterfly" cue={1} />
        )
      }
    >
      <BlockingCard
        local={local}
        now={now}
        site={site}
        destination={destination}
        canGoBack={canGoBack}
        onLeave={() => void leave()}
      />
    </BlockedRoom>
  );
}

applyStoredTheme();
void sendCommand({ type: "usage/opened", surface: "blocked" });
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Blocked />);
}
