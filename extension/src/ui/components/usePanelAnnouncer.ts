import { useEffect, useRef, useState, type RefObject } from "react";
import type { LocalState } from "@/shared/types";
import type { PanelView } from "@/ui/components/NavBar";
import { useTimerAnnouncement } from "@/ui/hooks/useTimerAnnouncement";

const NOTE_MS = 5000;
const REPEAT_GAP_MS = 100;
const FOCUS_WAIT_MS = 2000;

function timerKeyOf(local: LocalState): string {
  return `${local.timer.phase}:${local.timer.pausedAt !== null}`;
}

function useNote(timerKey: string) {
  const [note, setNote] = useState("");
  const repeatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [prevTimerKey, setPrevTimerKey] = useState(timerKey);
  if (prevTimerKey !== timerKey) {
    setPrevTimerKey(timerKey);
    setNote("");
  }

  useEffect(() => {
    if (!note) return;
    const timeoutId = setTimeout(() => setNote(""), NOTE_MS);
    return () => clearTimeout(timeoutId);
  }, [note]);

  useEffect(
    () => () => {
      if (repeatTimer.current) clearTimeout(repeatTimer.current);
    },
    [],
  );

  function say(message: string) {
    if (repeatTimer.current) clearTimeout(repeatTimer.current);
    if (message !== note) {
      setNote(message);
      return;
    }
    setNote("");
    repeatTimer.current = setTimeout(() => setNote(message), REPEAT_GAP_MS);
  }

  return { note, say };
}

function useFocusRequest(
  local: LocalState,
  activeView: PanelView,
  panelRef: RefObject<HTMLDivElement | null>,
) {
  const target = useRef<{ name: string; expiresAt: number } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const wanted = target.current;
    if (!wanted) return;
    if (Date.now() >= wanted.expiresAt) {
      target.current = null;
      return;
    }
    const element = panelRef.current?.querySelector<HTMLElement>(
      `[data-focus-target="${wanted.name}"]`,
    );
    // The target can take several updates to appear, so a miss keeps the request.
    if (!element) return;
    element.focus();
    target.current = null;
  }, [tick, local, activeView, panelRef]);

  function requestFocus(name: string) {
    target.current = { name, expiresAt: Date.now() + FOCUS_WAIT_MS };
    setTick((count) => count + 1);
  }

  return requestFocus;
}

export function usePanelAnnouncer(
  local: LocalState,
  activeView: PanelView,
  panelRef: RefObject<HTMLDivElement | null>,
) {
  const timerKey = timerKeyOf(local);
  const timerAnnouncement = useTimerAnnouncement(
    local.timer,
    true,
    local.transient.awaitingStart,
  );
  const { note, say } = useNote(timerKey);
  const requestFocus = useFocusRequest(local, activeView, panelRef);

  function announce(message: string, target: string) {
    say(message);
    requestFocus(target);
  }

  return {
    announcement: note || timerAnnouncement,
    say,
    announce,
    requestFocus,
  };
}

export type PanelAnnouncer = ReturnType<typeof usePanelAnnouncer>;
