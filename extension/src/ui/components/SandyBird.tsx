import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { useReducedMotion } from "@/ui/hooks/useReducedMotion";

export type SandyReaction = "peek" | "swoop" | "sneeze";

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
  reaction,
  cue,
}: {
  reaction: SandyReaction;
  cue: number;
}) {
  const reduced = useReducedMotion();
  const playing = useReactionPlaying(cue);
  if (reduced) {
    return <img src={sandyUrl("rest")} alt="Plover is resting" />;
  }
  return (
    <img
      key={playing ? cue : "idle"}
      src={sandyUrl(playing ? reaction : "idle")}
      alt=""
      draggable={false}
    />
  );
}
