import { useCallback, useEffect, useRef, useState } from "react";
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
  const { pending, setPending, setSent } = usePending(value);
  const waiting = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useLatest({ value, onChange });

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    waiting.current = null;
  }, []);
  useEffect(() => {
    if (pending === null) cancel();
  }, [pending, cancel]);

  async function flush() {
    const amount = waiting.current;
    cancel();
    if (amount === null) return;
    if (amount === latest.current.value) return setPending(null);
    setSent(amount);
    const outcome = await latest.current.onChange(amount);
    if (outcome !== "saved" && waiting.current === null) setPending(null);
  }
  useFlushOnLeave(flush);

  return {
    shown: pending ?? value,
    drop: () => setPending(null),
    flush: () => void flush(),
    change(amount: number) {
      cancel();
      setPending(amount);
      waiting.current = amount;
      if (delayMs === 0) void flush();
      else timer.current = setTimeout(() => void flush(), delayMs);
    },
  };
}

/** The number not stored yet. A change made elsewhere drops it; the echo of our own save doesn't. */
function usePending(value: number) {
  const [pending, setPending] = useState<number | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [known, setKnown] = useState(value);
  if (known !== value) {
    setKnown(value);
    setSent(null);
    if (value !== sent || value === pending) setPending(null);
  }
  return { pending, setPending, setSent };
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
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [latestFlush]);
}
