import { useLayoutEffect, useRef } from "react";

/**
 * Places a sliding highlight under the chosen item of a container. Writes
 * the item's box to `--thumb-x/-y/-w/-h` on the container (relative to its
 * padding edge, which is where an absolute child's 0,0 sits) and sets
 * `data-placed` once there is something to sit under.
 */
export function useSlidingThumb<E extends HTMLElement>(
  selector: string,
  deps: readonly unknown[],
) {
  const track = useRef<E>(null);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>(selector);
      el.style.setProperty("--thumb-x", `${on?.offsetLeft ?? 0}px`);
      el.style.setProperty("--thumb-y", `${on?.offsetTop ?? 0}px`);
      el.style.setProperty("--thumb-w", `${on?.offsetWidth ?? 0}px`);
      el.style.setProperty("--thumb-h", `${on?.offsetHeight ?? 0}px`);
      el.dataset.placed = on ? "true" : "false";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps are the caller's
  }, [selector, ...deps]);
  return track;
}
