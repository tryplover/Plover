import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { reducedMotion } from "./motion";

export const STEP_COUNT = 4;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const SLIDE_MS = 300;

interface Leaving {
  node: HTMLElement;
  dir: 1 | -1;
  from: number;
}

interface Stage {
  card: HTMLElement;
  stepEl: HTMLElement;
  track: HTMLElement;
  view: HTMLElement | null;
}

function fadeAnimations(out: Leaving, stage: Stage): Animation[] {
  out.node.classList.add("welcome-step--leaving");
  stage.track.append(out.node);
  return [
    out.node.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 60,
      fill: "forwards",
    }),
    stage.stepEl.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 120,
      delay: 60,
      fill: "backwards",
    }),
  ];
}

function slideAnimations(out: Leaving, stage: Stage, to: number): Animation[] {
  stage.view?.classList.add("welcome-viewport--sliding");
  if (out.dir > 0) stage.stepEl.before(out.node);
  else stage.stepEl.after(out.node);
  const shift = out.dir > 0 ? ["0", "-100%"] : ["-100%", "0"];
  const timing = {
    duration: SLIDE_MS,
    easing: EASE,
    fill: "forwards" as const,
  };
  const anims = [
    stage.track.animate(
      [
        { transform: `translateX(${shift[0]})` },
        { transform: `translateX(${shift[1]})` },
      ],
      timing,
    ),
  ];
  if (out.from && out.from !== to) {
    anims.push(
      stage.card.animate(
        [{ height: `${out.from}px` }, { height: `${to}px` }],
        timing,
      ),
    );
  }
  return anims;
}

interface Flags {
  sliding: RefObject<boolean>;
  busy: RefObject<boolean>;
}

function playTransition(
  out: Leaving,
  parts: Omit<Stage, "track">,
  flags: Flags,
) {
  const { card, stepEl, view } = parts;
  const to = card.offsetHeight;
  const track = stepEl.parentElement;
  if (!track) {
    flags.busy.current = false;
    return undefined;
  }
  const stage = { card, stepEl, track, view };
  const slide = !reducedMotion();
  flags.sliding.current = slide;
  const anims = slide
    ? slideAnimations(out, stage, to)
    : fadeAnimations(out, stage);
  let live = true;
  const done = () => {
    if (!live) return;
    live = false;
    out.node.remove();
    for (const animation of anims) animation.cancel();
    view?.classList.remove("welcome-viewport--sliding");
    flags.sliding.current = false;
    flags.busy.current = false;
  };
  void Promise.allSettled(anims.map((animation) => animation.finished)).then(
    done,
  );
  return done;
}

function captureLeaving(
  old: HTMLElement,
  card: HTMLElement | null,
  dir: 1 | -1,
): Leaving {
  const node = old.cloneNode(true) as HTMLElement;
  node.setAttribute("inert", "");
  node.setAttribute("aria-hidden", "true");
  return { node, dir, from: card?.offsetHeight ?? 0 };
}

function animateCardHeight(card: HTMLElement, from: number | null) {
  const to = card.offsetHeight;
  if (from === null || from === to || reducedMotion()) return to;
  card.animate([{ height: `${from}px` }, { height: `${to}px` }], {
    duration: SLIDE_MS,
    easing: EASE,
  });
  return to;
}

export function useStepSlide(layoutKey: string) {
  const [step, setStep] = useState(0);
  const cardRef = useRef<HTMLElement>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const cardHeight = useRef<number | null>(null);
  const stepNo = useRef(0);
  const busy = useRef(false);
  const leaving = useRef<Leaving | null>(null);
  const sliding = useRef(false);
  const go = useCallback((dir: 1 | -1) => {
    const to = stepNo.current + dir;
    const old = stepRef.current;
    if (busy.current || !old || to < 0 || to >= STEP_COUNT) return;
    leaving.current = captureLeaving(old, cardRef.current, dir);
    busy.current = true;
    stepNo.current = to;
    setStep(to);
  }, []);
  const next = useCallback(() => go(1), [go]);
  const back = useCallback(() => go(-1), [go]);
  useLayoutEffect(() => {
    const out = leaving.current;
    const card = cardRef.current;
    const stepEl = stepRef.current;
    if (!out || !card || !stepEl) return;
    leaving.current = null;
    cardHeight.current = card.offsetHeight;
    const parts = { card, stepEl, view: viewRef.current };
    return playTransition(out, parts, { sliding, busy });
  }, [step]);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card || sliding.current) return;
    cardHeight.current = animateCardHeight(card, cardHeight.current);
  }, [layoutKey]);
  return { step, next, back, cardRef, stepRef, viewRef };
}
