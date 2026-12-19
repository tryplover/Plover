import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

const nextReaction = {
  sneeze: "peek",
  peek: "swoop",
  swoop: "sneeze",
} as const;
const REACTION_MS = 6000;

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

function AnimatedBird() {
  const [reaction, setReaction] = useState<keyof typeof nextReaction>("sneeze");
  const [playing, setPlaying] = useState(false);
  const scene = playing ? reaction : "idle";

  useEffect(() => {
    if (!playing) return;
    const timeout = window.setTimeout(() => setPlaying(false), REACTION_MS);
    return () => window.clearTimeout(timeout);
  }, [playing, reaction]);

  function playNext() {
    setReaction((previous) => nextReaction[previous]);
    setPlaying(true);
  }

  return (
    <button
      type="button"
      className="plover-panel-bird"
      aria-label="Play a Plover animation"
      onClick={playNext}
    >
      <img
        key={scene}
        src={browser.runtime.getURL(`/sandy/${scene}.webp`)}
        alt=""
        draggable={false}
      />
    </button>
  );
}
