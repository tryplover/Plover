import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { useReducedMotion } from "@/ui/hooks/useReducedMotion";

export type SandyReaction = "peek" | "swoop" | "sneeze" | "butterfly";

const REACTION_MS = 6000;

function sandyUrl(scene: SandyReaction | "idle" | "rest") {
  return browser.runtime.getURL(`/sandy/${scene}.webp`);
}

function useReactionPlaying(cue: number) {
  const [finished, setFinished] = useState(0);
  useEffect(() => {
    if (cue === 0) return;
    const id = setTimeout(() => setFinished(cue), REACTION_MS);
    return () => clearTimeout(id);
  }, [cue]);
  return cue > 0 && finished !== cue;
}

export function SandyBird({
  reaction = "peek",
  cue = 0,
}: {
  reaction?: SandyReaction;
  cue?: number;
}) {
  const reduced = useReducedMotion();
  const playing = useReactionPlaying(cue);
  const [mountedAt] = useState(() => Date.now());
  if (reduced) {
    return <img src={sandyUrl("rest")} alt="Plover is resting" />;
  }
  // Chrome shares one playback position per address, so a clip that has ended only replays from a new one.
  const replay = `?play=${mountedAt}-${cue}`;
  return (
    <img
      key={playing ? cue : "idle"}
      src={playing ? sandyUrl(reaction) + replay : sandyUrl("idle")}
      alt=""
      draggable={false}
    />
  );
}

export function SandyStage(props: { reaction?: SandyReaction; cue?: number }) {
  return (
    <div className="plover-sandy-stage">
      <SandyBird {...props} />
    </div>
  );
}
