import { useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import type { BuddyAnimationState } from "@/shared/types";
import { moodFor, type BirdMood } from "@/ui/bird/motion";
import { startBird, type BirdHandle } from "@/ui/bird/renderer";
import "./Buddy.css";

const LABEL: Record<BuddyAnimationState, string> = {
  idle: "Plover is resting",
  working: "Plover is working with you",
  focus: "Plover is focusing",
  break: "Plover is on a break",
  nudging: "Plover has something for you",
  celebrating: "Plover is celebrating",
};

export type BuddyPlacement = "stand" | "peek" | "face";

function startOrNull(
  canvas: HTMLCanvasElement,
  placement: BuddyPlacement,
  mood: () => BirdMood,
  still: boolean,
): BirdHandle | null {
  try {
    return startBird(canvas, {
      mood,
      framing: placement === "face" ? "face" : "full",
      still: still || placement === "face" ? true : undefined,
    });
  } catch (error) {
    console.warn("Plover could not start the animated buddy", error);
    return null;
  }
}

function useBird(placement: BuddyPlacement, mood: BirdMood, still: boolean) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<BirdHandle | null>(null);
  const [fallback, setFallback] = useState(false);
  const moodRef = useRef(mood);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = startOrNull(canvas, placement, () => moodRef.current, still);
    if (!handle) {
      setFallback(true);
      return;
    }
    const lost = () => {
      handle.stop();
      setFallback(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    handleRef.current = handle;
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      handle.stop();
      handleRef.current = null;
    };
  }, [placement, still]);

  useEffect(() => {
    moodRef.current = mood;
    handleRef.current?.redraw();
  }, [mood]);

  return { canvasRef, handleRef, fallback };
}

export function Buddy({
  state,
  onClick,
  placement = "stand",
  still = false,
}: {
  state: BuddyAnimationState;
  onClick?: () => void;
  placement?: BuddyPlacement;
  still?: boolean;
}) {
  const mood: BirdMood = placement === "peek" ? "peek" : moodFor(state);
  const { canvasRef, handleRef, fallback } = useBird(placement, mood, still);

  return (
    <div
      className={`plover-buddy plover-buddy--${state} is-${placement}`}
      onClick={() => {
        handleRef.current?.poke();
        onClick?.();
      }}
      role="img"
      aria-label={LABEL[state]}
      title={LABEL[state]}
    >
      {fallback ? (
        <img
          src={browser.runtime.getURL(
            placement === "face" ? "/bird-face-still.png" : "/bird-still.png",
          )}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      ) : (
        <canvas key={placement} ref={canvasRef} aria-hidden="true" />
      )}
    </div>
  );
}
