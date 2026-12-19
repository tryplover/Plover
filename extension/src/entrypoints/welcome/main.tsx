import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { PRIVACY_POLICY_URL } from "@/shared/links";
import { sendCommand } from "@/shared/messages";
import { Buddy } from "@/ui/components/Buddy";
import { Room } from "@/ui/components/Room";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useSiteAccess } from "@/ui/hooks/useSiteAccess";
import { applyStoredTheme } from "@/ui/theme";
import { BlockStep, PinStep, SignInStep } from "./steps";
import "@/ui/base.css";
import "./welcome.css";

const STEP_COUNT = 3;
const CELEBRATE_MS = 1800;
const FLOOR_Y = 24 + 160;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const SLIDE_MS = 300;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Progress({ step }: { step: number }) {
  return (
    <div
      className="welcome-progress"
      role="group"
      aria-label={`Step ${step + 1} of ${STEP_COUNT}`}
    >
      {Array.from({ length: STEP_COUNT }, (_, index) => (
        <span
          key={index === step ? `now-${step}` : index}
          aria-hidden="true"
          className={
            "welcome-seg" +
            (index <= step ? " welcome-seg--on" : "") +
            (index === step ? " welcome-seg--now" : "")
          }
        >
          <span className="welcome-seg__fill" />
        </span>
      ))}
    </div>
  );
}

function useCelebration() {
  const [party, setParty] = useState(0);
  const [active, setActive] = useState(false);
  const celebrate = useCallback(() => {
    setParty((count) => count + 1);
    setActive(true);
  }, []);
  useEffect(() => {
    if (party === 0) return;
    const id = setTimeout(() => setActive(false), CELEBRATE_MS);
    return () => clearTimeout(id);
  }, [party]);
  return { party, active, celebrate };
}

function useBecameTrue(value: boolean, onTrue: () => void) {
  const prev = useRef(value);
  useEffect(() => {
    if (value && !prev.current) onTrue();
    prev.current = value;
  }, [value, onTrue]);
}

function Welcome() {
  const { settings, local, ready } = useExtensionState();
  const siteAccess = useSiteAccess();
  const [step, setStep] = useState(0);
  const { party, active, celebrate } = useCelebration();
  const buddyRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const cardHeight = useRef<number | null>(null);
  const stepNo = useRef(0);
  const busy = useRef(false);
  const leaving = useRef<{
    node: HTMLElement;
    dir: 1 | -1;
    from: number;
  } | null>(null);
  const sliding = useRef(false);

  const go = useCallback((dir: 1 | -1) => {
    const to = stepNo.current + dir;
    const old = stepRef.current;
    if (busy.current || !old || to < 0 || to >= STEP_COUNT) return;
    const node = old.cloneNode(true) as HTMLElement;
    node.setAttribute("inert", "");
    node.setAttribute("aria-hidden", "true");
    leaving.current = { node, dir, from: cardRef.current?.offsetHeight ?? 0 };
    busy.current = true;
    stepNo.current = to;
    setStep(to);
  }, []);
  const next = useCallback(() => go(1), [go]);
  const back = useCallback(() => go(-1), [go]);

  useBecameTrue(ready && !local.needsSignIn, celebrate);
  useBecameTrue(siteAccess, celebrate);

  useEffect(() => {
    celebrate();
  }, [celebrate]);

  useLayoutEffect(() => {
    const out = leaving.current;
    const card = cardRef.current;
    const stepEl = stepRef.current;
    if (!out || !card || !stepEl) return;
    leaving.current = null;
    const track = stepEl.parentElement;
    const to = card.offsetHeight;
    cardHeight.current = to;
    if (!track) {
      busy.current = false;
      return;
    }
    const anims: Animation[] = [];
    if (reducedMotion()) {
      out.node.classList.add("welcome-step--leaving");
      track.append(out.node);
      anims.push(
        out.node.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 60,
          fill: "forwards",
        }),
        stepEl.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 120,
          delay: 60,
          fill: "backwards",
        }),
      );
    } else {
      sliding.current = true;
      viewRef.current?.classList.add("welcome-viewport--sliding");
      if (out.dir > 0) stepEl.before(out.node);
      else stepEl.after(out.node);
      const shift = out.dir > 0 ? ["0", "-100%"] : ["-100%", "0"];
      const timing = {
        duration: SLIDE_MS,
        easing: EASE,
        fill: "forwards" as const,
      };
      anims.push(
        track.animate(
          [
            { transform: `translateX(${shift[0]})` },
            { transform: `translateX(${shift[1]})` },
          ],
          timing,
        ),
      );
      if (out.from && out.from !== to) {
        anims.push(
          card.animate(
            [{ height: `${out.from}px` }, { height: `${to}px` }],
            timing,
          ),
        );
      }
    }
    let live = true;
    const done = () => {
      if (!live) return;
      live = false;
      out.node.remove();
      for (const animation of anims) animation.cancel();
      viewRef.current?.classList.remove("welcome-viewport--sliding");
      sliding.current = false;
      busy.current = false;
    };
    void Promise.allSettled(anims.map((animation) => animation.finished)).then(
      done,
    );
    return done;
  }, [step]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el || sliding.current) return;
    const to = el.offsetHeight;
    const from = cardHeight.current;
    cardHeight.current = to;
    if (from === null || from === to || reducedMotion()) return;
    el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: SLIDE_MS,
      easing: EASE,
    });
  }, [ready, local.needsSignIn, settings.blocklist.length, siteAccess]);

  if (!ready) return null;

  return (
    <main className="plover-page welcome">
      <div className="welcome-stage">
        <Progress step={step} />
        <Room floorY={FLOOR_Y} className="welcome-room">
          <div className="welcome-wall">
            <div ref={buddyRef} className="welcome-buddy">
              <Buddy
                key={party}
                state={active ? "celebrating" : "working"}
                placement="stand"
              />
            </div>
          </div>
          <section ref={cardRef} className="plover-card welcome-card">
            <div ref={viewRef} className="welcome-viewport">
              <div className="welcome-track">
                <div key={step} ref={stepRef} className="welcome-step">
                  {step === 0 && (
                    <SignInStep needsSignIn={local.needsSignIn} onNext={next} />
                  )}
                  {step === 1 && (
                    <BlockStep
                      blocklist={settings.blocklist}
                      onNext={next}
                      onCelebrate={celebrate}
                    />
                  )}
                  {step === 2 && (
                    <PinStep buddyRef={buddyRef} onCelebrate={celebrate} />
                  )}
                </div>
              </div>
            </div>
            {step > 0 && (
              <button
                type="button"
                className="plover-btn-secondary welcome-back"
                onClick={back}
              >
                Back
              </button>
            )}
          </section>
        </Room>
        {step === STEP_COUNT - 1 && (
          <p className="welcome-privacy">
            I keep your tasks on this device.{" "}
            <a href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">
              Privacy policy
            </a>
          </p>
        )}
      </div>
    </main>
  );
}

applyStoredTheme();
void sendCommand({ type: "usage/opened", surface: "welcome" });
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Welcome />);
}
