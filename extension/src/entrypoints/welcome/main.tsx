import { SectionCard } from "@/ui/cards/SectionCard";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { createRoot } from "react-dom/client";
import { PRIVACY_POLICY_URL } from "@/shared/links";
import type { Settings } from "@/shared/types";
import { Button } from "@/ui/buttons/Button";
import { Buddy } from "@/ui/visuals/Buddy";
import { Room } from "@/ui/visuals/Room";
import { useCommand } from "@/ui/hooks/useCommand";
import { useExtensionState } from "@/ui/hooks/useExtensionState";
import { useSiteAccess } from "@/ui/hooks/useSiteAccess";
import { applyStoredTheme } from "@/ui/theme";
import { BlockStep } from "./BlockStep";
import { PinStep } from "./PinStep";
import { SignInStep } from "./steps";
import { STEP_COUNT, useStepSlide } from "./useStepSlide";
import "@/ui/base.css";
import "./welcome.css";

const CELEBRATE_MS = 1800;
const FLOOR_Y = 24 + 160;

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

function StepContent({
  step,
  needsSignIn,
  blocklist,
  next,
  celebrate,
  buddyRef,
}: {
  step: number;
  needsSignIn: boolean;
  blocklist: Settings["blocklist"];
  next: () => void;
  celebrate: () => void;
  buddyRef: RefObject<HTMLDivElement | null>;
}) {
  if (step === 0) return <SignInStep needsSignIn={needsSignIn} onNext={next} />;
  if (step === 1) {
    return (
      <BlockStep blocklist={blocklist} onNext={next} onCelebrate={celebrate} />
    );
  }
  return <PinStep buddyRef={buddyRef} onCelebrate={celebrate} />;
}

function WelcomeCard({
  step,
  cardRef,
  viewRef,
  stepRef,
  onBack,
  children,
}: {
  step: number;
  cardRef: RefObject<HTMLElement | null>;
  viewRef: RefObject<HTMLDivElement | null>;
  stepRef: RefObject<HTMLDivElement | null>;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <SectionCard ref={cardRef} className="welcome-card">
      <div ref={viewRef} className="welcome-viewport">
        <div className="welcome-track">
          <div key={step} ref={stepRef} className="welcome-step">
            {children}
          </div>
        </div>
      </div>
      {step > 0 && (
        <Button variant="secondary" className="welcome-back" onClick={onBack}>
          Back
        </Button>
      )}
    </SectionCard>
  );
}

function PrivacyNote() {
  return (
    <p className="welcome-privacy">
      I keep your tasks on this device.{" "}
      <a href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">
        Privacy policy
      </a>
    </p>
  );
}

function useWelcomeEvents(celebrate: () => void) {
  const { run } = useCommand();
  useEffect(() => {
    celebrate();
  }, [celebrate]);
  useEffect(() => {
    void run({ type: "usage/opened", surface: "welcome" });
  }, [run]);
}

function WelcomeBuddy({
  buddyRef,
  party,
  active,
}: {
  buddyRef: RefObject<HTMLDivElement | null>;
  party: number;
  active: boolean;
}) {
  return (
    <div className="welcome-wall">
      <div ref={buddyRef} className="welcome-buddy">
        <Buddy
          key={party}
          state={active ? "celebrating" : "working"}
          placement="stand"
        />
      </div>
    </div>
  );
}

function Welcome() {
  const { settings, local, ready } = useExtensionState();
  const siteAccess = useSiteAccess();
  const { party, active, celebrate } = useCelebration();
  const buddyRef = useRef<HTMLDivElement>(null);
  const { step, next, back, cardRef, stepRef, viewRef } = useStepSlide(
    `${ready}|${local.needsSignIn}|${settings.blocklist.length}|${siteAccess}`,
  );
  useBecameTrue(ready && !local.needsSignIn, celebrate);
  useBecameTrue(siteAccess, celebrate);
  useWelcomeEvents(celebrate);

  if (!ready) return null;

  return (
    <main className="plover-page welcome">
      <div className="welcome-stage">
        <Progress step={step} />
        <Room floorY={FLOOR_Y} className="welcome-room">
          <WelcomeBuddy buddyRef={buddyRef} party={party} active={active} />
          <WelcomeCard
            step={step}
            cardRef={cardRef}
            viewRef={viewRef}
            stepRef={stepRef}
            onBack={back}
          >
            <StepContent
              step={step}
              needsSignIn={local.needsSignIn}
              blocklist={settings.blocklist}
              next={next}
              celebrate={celebrate}
              buddyRef={buddyRef}
            />
          </WelcomeCard>
        </Room>
        {step === STEP_COUNT - 1 && <PrivacyNote />}
      </div>
    </main>
  );
}

applyStoredTheme();
const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<Welcome />);
}
