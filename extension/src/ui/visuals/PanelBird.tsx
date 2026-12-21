import { useEffect, useRef, useState, type RefObject } from "react";
import { browser } from "wxt/browser";

const reactions = ["peek", "swoop", "sneeze"] as const;
type Reaction = (typeof reactions)[number];
const REACTION_MS = 6000;

function pickReaction(previous: Reaction | null): Reaction {
  const choices = reactions.filter((reaction) => reaction !== previous);
  return choices[Math.floor(Math.random() * choices.length)] ?? "peek";
}

function useReducedMotion() {
  const [query] = useState(() =>
    matchMedia("(prefers-reduced-motion: reduce)"),
  );
  const [reduced, setReduced] = useState(query.matches);
  useEffect(() => {
    const sync = () => setReduced(query.matches);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [query]);
  return reduced;
}

export function PanelBird() {
  return useReducedMotion() ? (
    <div className="plover-panel-bird">
      <img
        src={browser.runtime.getURL("/sandy/rest.webp")}
        alt="Plover is resting"
      />
    </div>
  ) : (
    <AnimatedBird />
  );
}

function useReactionOnReveal(stage: RefObject<HTMLDivElement | null>) {
  const [reaction, setReaction] = useState<Reaction | null>(null);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let previous: Reaction | null = null;
    let wasVisible = false;
    let timeout: number | undefined;
    const observer = new IntersectionObserver((entries) => {
      const isVisible = entries.at(-1)?.isIntersecting ?? false;
      if (isVisible && !wasVisible) {
        previous = pickReaction(previous);
        setReaction(previous);
        window.clearTimeout(timeout);
        timeout = window.setTimeout(() => setReaction(null), REACTION_MS);
      }
      wasVisible = isVisible;
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [stage]);
  return reaction;
}

function AnimatedBird() {
  const stage = useRef<HTMLDivElement>(null);
  const scene = useReactionOnReveal(stage) ?? "idle";
  return (
    <div className="plover-panel-bird" ref={stage}>
      <img
        key={scene}
        src={browser.runtime.getURL(`/sandy/${scene}.webp`)}
        alt=""
        draggable={false}
      />
    </div>
  );
}
