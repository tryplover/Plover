import { useEffect, useRef, useState } from "react";
import type { SaveOutcome } from "@/ui/hooks/useSaveSettings";

const SAVE_DELAY_MS = 500;

export type ChangeAmount = (amount: number) => Promise<SaveOutcome>;

/**
 * Shows a changed number at once but reports only the last one of a burst: Chrome allows 120
 * settings writes a minute, and a held arrow key makes more than that.
 */
export function useDelayedChange(
  value: number,
  onChange: ChangeAmount,
  delayMs = SAVE_DELAY_MS,
) {
  const [shown, setShown] = useState(value);
  const [reported, setReported] = useState(value);
  const waiting = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useLatest({ value, onChange });
  if (reported !== value) {
    setReported(value);
    setShown(value);
  }

  function drop() {
    clearTimeout(timer.current);
    waiting.current = null;
  }

  async function flush() {
    const amount = waiting.current;
    drop();
    if (amount === null || amount === latest.current.value) return;
    const outcome = await latest.current.onChange(amount);
    if (outcome !== "saved" && waiting.current === null)
      setShown(latest.current.value);
  }

  useFlushOnLeave(flush);

  return {
    shown,
    drop,
    flush: () => void flush(),
    change(amount: number) {
      drop();
      setShown(amount);
      waiting.current = amount;
      if (delayMs === 0) void flush();
      else timer.current = setTimeout(() => void flush(), delayMs);
    },
  };
}

function useLatest<T>(current: T) {
  const latest = useRef(current);
  useEffect(() => {
    latest.current = current;
  });
  return latest;
}

function useFlushOnLeave(flush: () => Promise<void>) {
  const latestFlush = useLatest(flush);
  useEffect(() => {
    const leave = () => void latestFlush.current();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") leave();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      leave();
    };
  }, [latestFlush]);
}
