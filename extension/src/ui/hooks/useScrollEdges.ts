import { useEffect, useRef, useState } from "react";

export function useScrollEdges<T extends HTMLElement>(deps: unknown) {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ above: false, below: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const above = el.scrollTop > 1;
      const below = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      setEdges((previous) =>
        previous.above === above && previous.below === below
          ? previous
          : { above, below },
      );
    };
    update();
    // The frame and the web font settle after first paint and change the row heights.
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [deps]);
  const className =
    (edges.above ? " plover-scroll-above" : "") +
    (edges.below ? " plover-scroll-below" : "");
  return { ref, className };
}
