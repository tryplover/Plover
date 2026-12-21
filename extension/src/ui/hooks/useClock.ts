import { useEffect, useState } from "react";

const TICK_MS = 1000;

// The browser runs no animation frames in a hidden tab or a display:none frame, so a page nobody
// can see stops re-rendering, and catches up in the first frame it shows.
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

export function useClock(read: () => number = Date.now): number {
  const [now, setNow] = useState(read);
  useEffect(() => onVisibleTick(() => setNow(read())), [read]);
  return now;
}
