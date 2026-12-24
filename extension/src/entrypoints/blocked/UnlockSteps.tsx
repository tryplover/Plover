import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { parseUnlockGoal, waitEndsAt } from "@/features/unlock/steps";
import { sendCommand, type CommandResult } from "@/shared/messages";
import { isRecord } from "@/shared/parse";
import type { Unlock, UnlockStep } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";

function finishedPeek(result: CommandResult): boolean {
  if (!result.ok || !isRecord(result.data)) return false;
  return parseUnlockGoal(result.data.unlocked)?.kind === "peek";
}

// Only the tab that answered the last step opens the site; other tabs stay.
function useAnswer(destination: string | null) {
  const { send, error } = useCommand();
  const sending = useRef(false);
  async function answer(text: string) {
    if (sending.current) return;
    sending.current = true;
    const result = await send({ type: "unlock/answer", text });
    sending.current = false;
    if (destination && finishedPeek(result)) location.replace(destination);
  }
  return { error, answer: (text: string) => void answer(text) };
}

interface Exit {
  leaveLabel: string;
  onLeave: () => void;
}

function StepActions({
  canContinue,
  leaveLabel,
  onLeave,
}: Exit & { canContinue: boolean }) {
  async function cancelAndLeave() {
    await sendCommand({ type: "unlock/cancel" });
    onLeave();
  }
  return (
    <div className="blocked-actions">
      {canContinue && (
        <button type="submit" className="plover-btn-secondary">
          Continue
        </button>
      )}
      <button
        type="button"
        className="plover-btn-brand"
        onClick={() => void cancelAndLeave()}
      >
        {leaveLabel}
      </button>
    </div>
  );
}

interface StepFrameProps extends Exit {
  title: string;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  canContinue?: boolean;
  error: string;
  onContinue: () => void;
  children: ReactNode;
}

function StepFrame({
  title,
  headingRef,
  canContinue = true,
  error,
  onContinue,
  leaveLabel,
  onLeave,
  children,
}: StepFrameProps) {
  return (
    <form
      className="blocked-step"
      onSubmit={(event) => {
        event.preventDefault();
        onContinue();
      }}
    >
      <h2 ref={headingRef} tabIndex={-1}>
        {title}
      </h2>
      {children}
      {error && <p role="alert">{error}</p>}
      <StepActions
        canContinue={canContinue}
        leaveLabel={leaveLabel}
        onLeave={onLeave}
      />
    </form>
  );
}

interface StepProps extends Exit {
  error: string;
  answer: (text: string) => void;
}

function useFocusOnMount<Target extends HTMLElement>() {
  const ref = useRef<Target>(null);
  useEffect(() => ref.current?.focus(), []);
  return ref;
}

function minutesAndSeconds(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function WaitStep({
  remainingMs,
  answer,
  ...frame
}: StepProps & { remainingMs: number }) {
  const headingRef = useFocusOnMount<HTMLHeadingElement>();
  const isOver = remainingMs <= 0;
  return (
    <StepFrame
      {...frame}
      title="Wait a moment"
      headingRef={headingRef}
      canContinue={isOver}
      onContinue={() => answer("")}
    >
      <p>Take a breath. You can carry on when the time is up.</p>
      <p className="blocked-countdown" role="timer">
        {minutesAndSeconds(remainingMs)}
      </p>
      <p className="plover-sr" role="status">
        {isOver ? "You can continue now." : ""}
      </p>
    </StepFrame>
  );
}

// The second click of a double click lands on the next step, whose field is empty.
function answerOrFocus(
  field: HTMLInputElement | HTMLTextAreaElement | null,
  answer: (text: string) => void,
): void {
  if (field?.value.trim()) answer(field.value);
  else field?.focus();
}

function CopyStep({
  passage,
  answer,
  ...frame
}: StepProps & { passage: string }) {
  const inputId = useId();
  const hintId = useId();
  const passageId = useId();
  const inputRef = useFocusOnMount<HTMLTextAreaElement>();
  const [text, setText] = useState("");
  return (
    <StepFrame
      {...frame}
      title="Copy this passage"
      onContinue={() => answerOrFocus(inputRef.current, answer)}
    >
      <blockquote className="blocked-passage" id={passageId}>
        {passage}
      </blockquote>
      <label htmlFor={inputId}>Type the passage here</label>
      <textarea
        ref={inputRef}
        id={inputId}
        aria-describedby={`${passageId} ${hintId}`}
        rows={4}
        value={text}
        spellCheck={false}
        autoComplete="off"
        onChange={(event) => setText(event.target.value)}
        onPaste={(event) => event.preventDefault()}
        onDrop={(event) => event.preventDefault()}
      />
      <p className="blocked-hint" id={hintId}>
        Pasting is off. Capitals and punctuation don&apos;t matter.
      </p>
    </StepFrame>
  );
}

function SumStep({
  left,
  right,
  answer,
  ...frame
}: StepProps & { left: number; right: number }) {
  const inputId = useId();
  const inputRef = useFocusOnMount<HTMLInputElement>();
  const [text, setText] = useState("");
  return (
    <StepFrame
      {...frame}
      title="Add these up"
      onContinue={() => answerOrFocus(inputRef.current, answer)}
    >
      <label className="blocked-sum" htmlFor={inputId}>
        {left} + {right}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </StepFrame>
  );
}

function CurrentStep({
  step,
  remainingMs,
  ...props
}: StepProps & { step: UnlockStep; remainingMs: number }) {
  switch (step.kind) {
    case "wait":
      return <WaitStep {...props} remainingMs={remainingMs} />;
    case "copy":
      return <CopyStep {...props} passage={step.text} />;
    case "sum":
      return <SumStep {...props} left={step.left} right={step.right} />;
  }
}

// A new key remounts the step, which empties its field and moves focus there.
function stepKey(number: number, step: UnlockStep): string {
  return step.kind === "sum"
    ? `${number}:${step.left}+${step.right}`
    : String(number);
}

export function UnlockSteps({
  unlock,
  now,
  destination,
  ...exit
}: Exit & { unlock: Unlock; now: number; destination: string | null }) {
  const { error, answer } = useAnswer(destination);
  const [step] = unlock.steps;
  if (!step) return null;
  const number = unlock.total - unlock.steps.length + 1;
  // The page clock can lag a step that has just started.
  const remainingMs = Math.min(
    waitEndsAt(unlock) - now,
    waitEndsAt(unlock) - unlock.stepStartedAt,
  );
  return (
    <>
      <p className="plover-eyebrow">
        Step {number} of {unlock.total}
      </p>
      <CurrentStep
        key={stepKey(number, step)}
        step={step}
        remainingMs={Math.max(0, remainingMs)}
        error={error}
        answer={answer}
        {...exit}
      />
    </>
  );
}
