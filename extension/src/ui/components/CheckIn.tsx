import { useEffect, useRef, useState } from "react";
import { sendCommand } from "@/shared/messages";
import type { Task } from "@/shared/types";
import { useScrollEdges } from "@/ui/hooks/useScrollEdges";

export function CheckIn({
  task,
  onAnswered,
}: {
  task: Task | undefined;
  onAnswered: (message: string) => void;
}) {
  const open = task?.steps.filter((step) => !step.done) ?? [];
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [focused] = useState(() => document.hasFocus());
  const { ref: listRef, className: edgeClass } = useScrollEdges<HTMLDivElement>(
    open.length,
  );
  useEffect(() => {
    if (focused) headingRef.current?.focus();
  }, [focused]);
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
      <div
        ref={listRef}
        className={"plover-checkin-steps plover-scroll" + edgeClass}
      >
        {open.map((step) => (
          <button
            key={step.id}
            type="button"
            className="plover-checkin-step"
            onClick={() => {
              const next = open.find((other) => other.id !== step.id);
              onAnswered(
                next
                  ? `${step.title} done. Next: ${next.title}.`
                  : `${step.title} done.`,
              );
              void sendCommand({ type: "checkin/answer", stepId: step.id });
            }}
          >
            {step.title}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="plover-btn-secondary plover-checkin-none"
        onClick={() => {
          onAnswered("Check-in skipped.");
          void sendCommand({ type: "checkin/answer", stepId: null });
        }}
      >
        None yet
      </button>
    </div>
  );
}
