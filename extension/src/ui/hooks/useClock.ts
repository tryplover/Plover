import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";

const TICK_MS = 1000;

// The browser runs no animation frames in a hidden tab or a display:none frame, so a page nobody
// can see stops re-rendering. flushSync commits the new time before that first frame paints;
// without it a reopened page flashes the time from when it was hidden.
function onVisibleTick(callback: () => void): () => void {
  let frame = 0;
  const interval = setInterval(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(callback);
  }, TICK_MS);
  return () => {
    clearInterval(interval);
    cancelAnimationFrame(frame);
  };
}

export function useRefreshableClock(read: () => number): {
  now: number;
  refresh: () => void;
} {
  const [now, setNow] = useState(read);
  const refresh = useCallback(() => setNow(read()), [read]);
  useEffect(() => onVisibleTick(() => flushSync(refresh)), [refresh]);
  return { now, refresh };
}

export function useClock(read: () => number = Date.now): number {
  return useRefreshableClock(read).now;
}
