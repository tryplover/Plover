import { browser } from "wxt/browser";
import {
  EXTEND_OFFER_TEXT,
  STATE_PORT,
  deriveBuddyState,
  type BuddySnapshot,
} from "@/features/buddy/buddy-state";
import { getLocal, pickLocal } from "@/shared/storage";

import { INSIGHTS_PORT, insights } from "@/features/stats/insights";

async function readInsights(page: number) {
  const [plan, sessions, tasks] = await Promise.all([
    getLocal("plan"),
    getLocal("sessions"),
    getLocal("tasks"),
  ]);
  return insights({
    plan: plan.plan,
    sessions,
    tasks,
    now: Date.now(),
    page,
  });
}

const SNAPSHOT_KEYS = [
  "timer",
  "focus",
  "transient",
  "dragHintSeen",
  "stopwatch",
] as const;

async function snapshotAt(
  now: number,
): Promise<{ snap: BuddySnapshot; expiresIn: number | null }> {
  const { timer, focus, transient, dragHintSeen, stopwatch } =
    await pickLocal(SNAPSHOT_KEYS);
  const windows = [transient.nudgeUntil, transient.celebrateUntil].filter(
    (until) => until > now,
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
      stopwatch: stopwatch && {
        startedAt: stopwatch.startedAt,
        pausedAt: stopwatch.pausedAt,
        pausedMs: stopwatch.pausedMs,
      },
    },
    expiresIn: windows.length ? Math.min(...windows) - now : null,
  };
}

export async function buildSnapshot(): Promise<BuddySnapshot> {
  return (await snapshotAt(Date.now())).snap;
}

const MAX_INSIGHTS_PAGE = 100000;

function isInsightsPage(page: unknown): page is number {
  return (
    typeof page === "number" &&
    Number.isSafeInteger(page) &&
    page >= 0 &&
    page <= MAX_INSIGHTS_PAGE
  );
}

function isHistoryPage(port: chrome.runtime.Port): boolean {
  return port.sender?.url === browser.runtime.getURL("/task-history.html");
}

function serveInsights(port: chrome.runtime.Port): void {
  // The buddy port also serves content scripts. Keep history private to its page.
  if (!isHistoryPage(port)) {
    port.disconnect();
    return;
  }
  let connected = true;
  port.onDisconnect.addListener(() => {
    connected = false;
  });
  port.onMessage.addListener((page: unknown) => {
    if (!isInsightsPage(page)) {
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
}

function serveBuddyState(port: chrome.runtime.Port): void {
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
  const onChanged = (changes: Record<string, unknown>, area: string) => {
    if (area === "local" && SNAPSHOT_KEYS.some((key) => key in changes)) push();
  };
  port.onDisconnect.addListener(() => {
    open = false;
    clearTimeout(expiry);
    browser.storage.onChanged.removeListener(onChanged);
  });
  browser.storage.onChanged.addListener(onChanged);
  push();
}

export function registerStatePort(): void {
  browser.runtime.onConnect.addListener((port) => {
    if (port.name === INSIGHTS_PORT) serveInsights(port);
    else if (port.name === STATE_PORT) serveBuddyState(port);
  });
}
