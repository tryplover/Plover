import { browser } from "wxt/browser";
import {
  EXTEND_OFFER_TEXT,
  STATE_PORT,
  deriveBuddyState,
  type BuddySnapshot,
} from "@/features/buddy/buddy-state";
import { getLocal } from "@/shared/storage";

import { INSIGHTS_PORT, insights } from "@/features/stats/insights";

export { STATE_PORT };

async function readInsights(page: number) {
  const [plan, sessions, tasks] = await Promise.all([
    getLocal("plan"),
    getLocal("sessions"),
    getLocal("tasks"),
  ]);
  return insights(plan.plan, sessions, tasks, Date.now(), page);
}

async function snapshotAt(
  now: number,
): Promise<{ snap: BuddySnapshot; expiresIn: number | null }> {
  const [timer, focus, transient, dragHintSeen] = await Promise.all([
    getLocal("timer"),
    getLocal("focus"),
    getLocal("transient"),
    getLocal("dragHintSeen"),
  ]);
  const windows = [transient.nudgeUntil, transient.celebrateUntil].filter(
    (t) => t > now,
  );
  return {
    snap: {
      buddyState: deriveBuddyState({ timer, focus, transient }, now),
      nudgeText: transient.extendOffer
        ? EXTEND_OFFER_TEXT
        : transient.nudgeUntil > now
          ? transient.nudgeText
          : null,
      checkInPending: transient.checkInPending,
      awaitingStart: transient.awaitingStart,
      dragHintSeen,
      clock:
        timer.phase === "idle" || transient.awaitingStart
          ? null
          : {
              phase: timer.phase,
              phaseEndsAt: timer.phaseEndsAt,
              pausedAt: timer.pausedAt,
            },
    },
    expiresIn: windows.length ? Math.min(...windows) - now : null,
  };
}

export async function buildSnapshot(): Promise<BuddySnapshot> {
  return (await snapshotAt(Date.now())).snap;
}

export function registerStatePort(): void {
  browser.runtime.onConnect.addListener((port) => {
    // The buddy port also serves content scripts. Keep history private to its page.
    if (port.name === INSIGHTS_PORT) {
      if (
        import.meta.env.WXT_PRO_PREVIEW !== "true" ||
        port.sender?.url !== browser.runtime.getURL("/task-history.html")
      ) {
        port.disconnect();
        return;
      }
      let connected = true;
      port.onDisconnect.addListener(() => {
        connected = false;
      });
      port.onMessage.addListener((page: unknown) => {
        if (
          typeof page !== "number" ||
          !Number.isSafeInteger(page) ||
          page < 0 ||
          page > 100000
        ) {
          port.disconnect();
          return;
        }
        void readInsights(page).then(
          (snapshot) => {
            if (connected) port.postMessage(snapshot);
          },
          () => {
            if (connected) port.disconnect();
          },
        );
      });
      return;
    }
    if (port.name !== STATE_PORT) return;
    let open = true;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const push = () => {
      void snapshotAt(Date.now()).then(({ snap, expiresIn }) => {
        if (!open) return;
        port.postMessage(snap);
        clearTimeout(expiry);
        if (expiresIn !== null) expiry = setTimeout(push, expiresIn);
      });
    };
    const onChanged = (_changes: unknown, area: string) => {
      if (area === "local") push();
    };
    port.onDisconnect.addListener(() => {
      open = false;
      clearTimeout(expiry);
      browser.storage.onChanged.removeListener(onChanged);
    });
    browser.storage.onChanged.addListener(onChanged);
    push();
  });
}
