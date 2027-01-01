import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { STATE_PORT, type BuddySnapshot } from "@/features/buddy/buddy-state";
import { parseBuddySnapshot } from "@/shared/buddy-snapshot";
import { INITIAL_DELAY_MS, nextReconnect } from "@/shared/reconnect";

function watchSnapshots(
  onSnapshot: (message: unknown) => void,
  onExtensionGone: () => void,
): () => void {
  let alive = true;
  let port: ReturnType<typeof browser.runtime.connect> | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let delay = INITIAL_DELAY_MS;
  const scheduleRetry = () => {
    if (!alive) return;
    const next = nextReconnect(delay, browser.runtime?.id !== undefined);
    if (!next) return onExtensionGone();
    retry = setTimeout(connect, delay);
    delay = next.delayMs;
  };
  const connect = () => {
    try {
      port = browser.runtime.connect({ name: STATE_PORT });
    } catch {
      port = null;
      scheduleRetry();
      return;
    }
    port.onMessage.addListener((message) => {
      if (!alive) return;
      delay = INITIAL_DELAY_MS;
      onSnapshot(message);
    });
    port.onDisconnect.addListener(() => {
      port = null;
      scheduleRetry();
    });
  };
  connect();
  return () => {
    alive = false;
    clearTimeout(retry);
    port?.disconnect();
  };
}

export function useBuddySnapshot(
  onExtensionGone: () => void,
): BuddySnapshot | null {
  const [snap, setSnap] = useState<BuddySnapshot | null>(null);
  useEffect(
    () =>
      watchSnapshots(
        (message) =>
          setSnap((current) => parseBuddySnapshot(message) ?? current),
        onExtensionGone,
      ),
    [onExtensionGone],
  );
  return snap;
}
