import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { browser } from "wxt/browser";
import { reducedMotion } from "./motion";

export type PinPhase = "wait" | "menu" | "hover" | "click" | "pinned" | "done";

const PIN_STEPS: [PinPhase, number][] = [
  ["hover", 550],
  ["click", 900],
  ["pinned", 250],
  ["done", 1100],
];

const LANDED_PUZZLE_RATIO = 1.4;

function flightFrames(
  offsetX: number,
  offsetY: number,
  endScale: number,
): Keyframe[] {
  const at = (dx: number, dy: number, scale: number, turn = 0) =>
    `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${turn}deg)`;
  return [
    { transform: at(0, 0, 1) },
    { transform: at(0, 6, 1.04), offset: 0.1 },
    {
      transform: at(offsetX / 2 + 30, Math.min(0, offsetY) - 10, 0.6, -8),
      offset: 0.55,
    },
    { transform: at(offsetX, offsetY, endScale), opacity: 1, offset: 0.92 },
    { transform: at(offsetX, offsetY, endScale * 0.6), opacity: 0 },
  ];
}

function cloneFlier(from: HTMLElement, box: DOMRect) {
  const flier = from.cloneNode(true) as HTMLElement;
  flier.classList.add("welcome-flier");
  Object.assign(flier.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  });
  document.body.append(flier);
  return flier;
}

function flyInto(from: HTMLElement, to: HTMLElement) {
  const fromBox = from.getBoundingClientRect();
  const toBox = to.getBoundingClientRect();
  const flier = cloneFlier(from, fromBox);
  from.style.visibility = "hidden";
  const endScale = (toBox.width * LANDED_PUZZLE_RATIO) / fromBox.width;
  const offsetX =
    toBox.left +
    toBox.width / 2 -
    (fromBox.width * endScale) / 2 -
    fromBox.left;
  const offsetY =
    toBox.top +
    toBox.height / 2 -
    (fromBox.height * endScale) / 2 -
    fromBox.top;
  const flight = flier.animate(flightFrames(offsetX, offsetY, endScale), {
    duration: 820,
    easing: "cubic-bezier(0.45, 0, 0.35, 1)",
    fill: "forwards",
  });
  // The puzzle piece moves when the page does, so the bird lands instead of missing it.
  const land = () => flight.finish();
  window.addEventListener("resize", land);
  window.addEventListener("scroll", land, true);
  return {
    landed: flight.finished,
    cleanup() {
      window.removeEventListener("resize", land);
      window.removeEventListener("scroll", land, true);
      flier.remove();
    },
  };
}

function comeBack(buddy: HTMLElement) {
  buddy.style.visibility = "";
  buddy.animate(
    [
      { transform: "translateY(-24px)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 360, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  );
}

function playPinDemo(
  buddy: HTMLElement,
  puzzle: HTMLElement,
  setPhase: (phase: PinPhase) => void,
) {
  let alive = true;
  const timers: ReturnType<typeof setTimeout>[] = [];
  let flight: ReturnType<typeof flyInto> | null = null;
  const later = (ms: number, fn: () => void) => {
    timers.push(setTimeout(() => alive && fn(), ms));
  };
  const showMenu = () => {
    setPhase("menu");
    let at = 0;
    for (const [next, ms] of PIN_STEPS) {
      at += ms;
      later(at, () => setPhase(next));
    }
    later(at + 200, () => comeBack(buddy));
  };
  timers.push(setTimeout(() => setPhase("wait"), 0));
  later(650, () => {
    flight = flyInto(buddy, puzzle);
    void flight.landed.then(() => {
      flight?.cleanup();
      if (alive) showMenu();
    });
  });
  return () => {
    alive = false;
    timers.forEach(clearTimeout);
    flight?.cleanup();
    buddy.style.visibility = "";
  };
}

export function usePinnedToToolbar() {
  const [pinned, setPinned] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void browser.action.getUserSettings().then((settings) => {
        if (alive) setPinned(settings.isOnToolbar);
      });
    };
    refresh();
    browser.action.onUserSettingsChanged.addListener(refresh);
    return () => {
      alive = false;
      browser.action.onUserSettingsChanged.removeListener(refresh);
    };
  }, []);
  return pinned;
}

export function usePinDemo(
  buddyRef: RefObject<HTMLDivElement | null>,
  replay: number,
  pinned: boolean | null,
) {
  const [phase, setPhase] = useState<PinPhase>("wait");
  const puzzleRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (pinned !== false) return;
    const buddy = buddyRef.current;
    const puzzle = puzzleRef.current;
    if (!buddy || !puzzle) return;
    if (reducedMotion()) {
      const id = setTimeout(() => setPhase("done"), 0);
      return () => clearTimeout(id);
    }
    return playPinDemo(buddy, puzzle, setPhase);
  }, [buddyRef, replay, pinned]);
  return { phase: pinned ? ("done" as const) : phase, puzzleRef };
}
