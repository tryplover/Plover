import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { sendCommand } from "@/shared/messages";
import {
  blockedDestination,
  redirectedFromTab,
} from "@/features/blocking/rules";
import { Buddy } from "@/ui/components/Buddy";
import { Room } from "@/ui/components/Room";
import { deriveBuddyState } from "@/features/buddy/buddy-state";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { applyStoredTheme } from "@/ui/theme";
import { BlockingCard, FocusOverCard } from "./BlockedCards";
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

function NoddingBird() {
  return (
    <div className="blocked-nod">
      <Buddy state="nudging" still />
    </div>
  );
}

function Blocked() {
  const { local, now, ready } = useExtensionState();
  if (!ready) return null;
  if (!local.focus.on) {
    return (
      <BlockedRoom bird={<Buddy state={deriveBuddyState(local, now)} />}>
        <FocusOverCard destination={destination} site={site} />
      </BlockedRoom>
    );
  }
  return (
    <BlockedRoom bird={<NoddingBird />}>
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
