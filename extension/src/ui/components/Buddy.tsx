import { useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import type { BuddyAnimationState } from "@/shared/types";
import { moodFor, type BirdMood } from "@/ui/bird/motion";
import { startBird, type BirdHandle } from "@/ui/bird/renderer";
import { BUDDY_LABEL } from "@/ui/components/buddy-label";
import "./Buddy.css";

function startOrNull(
  canvas: HTMLCanvasElement,
  mood: () => BirdMood,
): BirdHandle | null {
  try {
    return startBird(canvas, { mood, framing: "face", still: true });
  } catch (error) {
    console.warn("Plover could not start the animated buddy", error);
    return null;
  }
}

function useBird(mood: BirdMood) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<BirdHandle | null>(null);
  const [fallback, setFallback] = useState(false);
  const moodRef = useRef(mood);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = startOrNull(canvas, () => moodRef.current);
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
  }, []);

  useEffect(() => {
    moodRef.current = mood;
    handleRef.current?.redraw();
  }, [mood]);

  return { canvasRef, handleRef, fallback };
}

export function Buddy({ state }: { state: BuddyAnimationState }) {
  const { canvasRef, handleRef, fallback } = useBird(moodFor(state));

  return (
    <div
      className={`plover-buddy plover-buddy--${state}`}
      onClick={() => handleRef.current?.poke()}
      role="img"
      aria-label={BUDDY_LABEL[state]}
      title={BUDDY_LABEL[state]}
    >
      {fallback ? (
        <img
          src={browser.runtime.getURL("/bird-face-still.png")}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      ) : (
        <canvas ref={canvasRef} aria-hidden="true" />
      )}
    </div>
  );
}
