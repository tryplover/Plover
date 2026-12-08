import { useEffect, useRef } from "react";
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

export function Buddy({
  state,
  onClick,
  placement = "stand",
}: {
  state: BuddyAnimationState;
  onClick?: () => void;
  placement?: BuddyPlacement;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<BirdHandle | null>(null);
  const mood: BirdMood = placement === "peek" ? "peek" : moodFor(state);
  const moodRef = useRef(mood);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = startBird(canvas, {
      mood: () => moodRef.current,
      framing: placement === "face" ? "face" : "full",
    });
    handleRef.current = handle;
    return () => {
      handle.stop();
      handleRef.current = null;
    };
  }, [placement]);

  useEffect(() => {
    moodRef.current = mood;
    handleRef.current?.redraw();
  }, [mood]);

  return (
    <div
      className={"plover-buddy plover-buddy--" + state}
      onClick={() => {
        handleRef.current?.poke();
        onClick?.();
      }}
      role="img"
      aria-label={LABEL[state]}
      title={LABEL[state]}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
