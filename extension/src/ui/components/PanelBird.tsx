import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { browser } from "wxt/browser";
import { useReducedMotion } from "@/ui/hooks/useReducedMotion";

const reactions = [
  "peek",
  "swoop",
  "sneeze",
  "paper-plane",
  "butterfly",
  "puddle-jump",
] as const;
type Reaction = (typeof reactions)[number];
interface Playing {
  reaction: Reaction;
  startedAt: number;
}

const REACTION_MS = 6000;
const CELEBRATION: Reaction = "swoop";

function pickReaction(previous: Reaction | null): Reaction {
  const choices = reactions.filter((reaction) => reaction !== previous);
  return choices[Math.floor(Math.random() * choices.length)] ?? "peek";
}

export function PanelBird({ celebrating }: { celebrating: boolean }) {
  return useReducedMotion() ? (
    <div className="plover-panel-bird">
      <img
        src={browser.runtime.getURL("/sandy/rest.webp")}
        alt="Plover is resting"
      />
    </div>
  ) : (
    <AnimatedBird celebrating={celebrating} />
  );
}

function usePlayback() {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const previous = useRef<Reaction | null>(null);
  const timeout = useRef<number | undefined>(undefined);
  const play = useCallback((next: Reaction) => {
    previous.current = next;
    setPlaying({ reaction: next, startedAt: Date.now() });
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setPlaying(null), REACTION_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(timeout.current), []);
  return { playing, previous, play };
}

function useReaction(
  stage: RefObject<HTMLDivElement | null>,
  celebrating: boolean,
) {
  const { playing, previous, play } = usePlayback();
  const celebratingRef = useRef(celebrating);
  useEffect(() => {
    celebratingRef.current = celebrating;
    if (celebrating) play(CELEBRATION);
  }, [celebrating, play]);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let wasVisible = false;
    const observer = new IntersectionObserver((entries) => {
      const isVisible = entries.at(-1)?.isIntersecting ?? false;
      if (isVisible && !wasVisible)
        play(
          celebratingRef.current ? CELEBRATION : pickReaction(previous.current),
        );
      wasVisible = isVisible;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [stage, play, previous]);
  return playing;
}

function AnimatedBird({ celebrating }: { celebrating: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const playing = useReaction(stage, celebrating);
  // Chrome shares one playback position per address, so a clip that has ended only replays from a new one.
  const replay = playing ? `?play=${playing.startedAt}` : "";
  const clip = browser.runtime.getURL(
    `/sandy/${playing?.reaction ?? "idle"}.webp`,
  );
  return (
    <div className="plover-panel-bird" ref={stage}>
      <img key={clip + replay} src={clip + replay} alt="" draggable={false} />
    </div>
  );
}
