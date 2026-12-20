import { Button } from "@/ui/buttons/Button";
import { useEffect, useRef, useState } from "react";
import type { Task } from "@/shared/types";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";
import { useCommand } from "@/ui/hooks/useCommand";

type OpenStep = Task["steps"][number];

function answerMessage(step: OpenStep, open: OpenStep[]): string {
  const next = open.find((other) => other.id !== step.id);
  return next
    ? `${step.title} done. Next: ${next.title}.`
    : `${step.title} done.`;
}

function useHeadingFocus(focused: boolean) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focused) headingRef.current?.focus();
  }, [focused]);
  return headingRef;
}

function CheckInSteps({
  open,
  answer,
}: {
  open: OpenStep[];
  answer: (stepId: string | null, message: string) => Promise<void>;
}) {
  const { ref: listRef, className: edgeClass } = useScrollEdges<HTMLDivElement>(
    open.length,
  );
  return (
    <div
      ref={listRef}
      className={"plover-checkin-steps plover-scroll" + edgeClass}
    >
      {open.map((step) => (
        <button
          key={step.id}
          type="button"
          className="plover-checkin-step"
          onClick={() => void answer(step.id, answerMessage(step, open))}
        >
          {step.title}
        </button>
      ))}
    </div>
  );
}

export function CheckIn({
  task,
  onAnswered,
}: {
  task: Task | undefined;
  onAnswered: (message: string) => void;
}) {
  const open = task?.steps.filter((step) => !step.done) ?? [];
  const [focused] = useState(() => document.hasFocus());
  const headingRef = useHeadingFocus(focused);
  const { run, error } = useCommand();
  async function answer(stepId: string | null, message: string) {
    if (await run({ type: "checkin/answer", stepId })) onAnswered(message);
  }
  return (
    <div className="plover-checkin" role="group" aria-label="Check-in">
      {!focused && (
        <p className="plover-sr" role="alert">
          Check-in: which step did you finish?
        </p>
      )}
      <h2 ref={headingRef} tabIndex={-1} className="plover-heading">
        Which step did you finish?
      </h2>
      <CheckInSteps open={open} answer={answer} />
      <Button
        variant="secondary"
        className="plover-checkin-none"
        onClick={() => void answer(null, "Check-in skipped.")}
      >
        None yet
      </Button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
