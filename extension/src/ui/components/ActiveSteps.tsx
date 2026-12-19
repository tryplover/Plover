import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";
import { firstOpenStep } from "@/features/tasks/active-step";
import type { Task } from "@/shared/types";
import { useCommand } from "@/ui/hooks/useCommand";

const NAV_KEYS = ["ArrowDown", "ArrowUp", "Home", "End", "j", "k"];

function targetIndex(key: string, index: number, last: number): number {
  if (key === "Home") return 0;
  if (key === "End") return last;
  if (key === "ArrowDown" || key === "j")
    return index < 0 ? 0 : Math.min(index + 1, last);
  return index < 0 ? last : Math.max(index - 1, 0);
}

function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
  if (event.key === "Enter") {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === "checkbox") {
      event.preventDefault();
      active.click();
    }
    return;
  }
  if (!NAV_KEYS.includes(event.key)) return;
  const boxes = Array.from(
    event.currentTarget.querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]',
    ),
  );
  if (boxes.length === 0) return;
  event.preventDefault();
  const index = boxes.findIndex((box) => box === document.activeElement);
  boxes[targetIndex(event.key, index, boxes.length - 1)]?.focus();
}

function hiddenBelow(list: HTMLUListElement): HTMLElement[] {
  const edge = list.scrollTop + list.clientHeight + 1;
  return Array.from(list.children).filter(
    (item): item is HTMLElement =>
      item instanceof HTMLElement && item.offsetTop + item.offsetHeight > edge,
  );
}

function keepCurrentVisible(list: HTMLUListElement, current: HTMLElement) {
  // Not scrollIntoView: it would also scroll the page around the list.
  const top = current.offsetTop;
  const bottom = current.offsetTop + current.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight)
    list.scrollTop = Math.min(top, bottom - list.clientHeight);
}

function useStepsViewport(
  listRef: RefObject<HTMLUListElement | null>,
  currentRef: RefObject<HTMLLIElement | null>,
  currentId: string | undefined,
  stepCount: number,
) {
  const [below, setBelow] = useState(0);
  const pinned = useRef(false);
  const measure = () => {
    if (listRef.current) setBelow(hiddenBelow(listRef.current).length);
  };
  const pin = () => {
    pinned.current = true;
  };
  function showNext() {
    const list = listRef.current;
    if (!list) return;
    const next = hiddenBelow(list)[0];
    pinned.current = true;
    if (next)
      list.scrollTop = next.offsetTop + next.offsetHeight - list.clientHeight;
  }
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    pinned.current = false;
    const refresh = () => {
      if (currentRef.current && !pinned.current)
        keepCurrentVisible(list, currentRef.current);
      measure();
    };
    refresh();
    const observer = new ResizeObserver(refresh);
    observer.observe(list);
    for (const item of Array.from(list.children)) observer.observe(item);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-fit only when the current step or the step count changes
  }, [listRef, currentRef, currentId, stepCount]);
  return { below, measure, pin, showNext };
}

function StepItem({
  task,
  step,
  current,
  currentRef,
  run,
}: {
  task: Task;
  step: Task["steps"][number];
  current: boolean;
  currentRef: RefObject<HTMLLIElement | null>;
  run: ReturnType<typeof useCommand>["run"];
}) {
  const classes = ["plover-step"];
  if (current) classes.push("plover-step-current");
  if (step.done) classes.push("plover-step-done");
  return (
    <li ref={current ? currentRef : undefined} className={classes.join(" ")}>
      <label>
        <input
          type="checkbox"
          checked={step.done}
          onChange={() =>
            void run({ type: "step/toggle", taskId: task.id, stepId: step.id })
          }
        />
        {step.title}
      </label>
      {current && <span className="plover-now">Now</span>}
    </li>
  );
}

function MoreSteps({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button type="button" className="plover-steps-more" onClick={onClick}>
      {count} more {count === 1 ? "step" : "steps"} ↓
    </button>
  );
}

export function ActiveSteps({ task }: { task: Task }) {
  const currentRef = useRef<HTMLLIElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const currentId = firstOpenStep(task)?.id;
  const { run, error } = useCommand();
  const { below, measure, pin, showNext } = useStepsViewport(
    listRef,
    currentRef,
    currentId,
    task.steps.length,
  );
  if (task.steps.length === 0) return null;
  return (
    <>
      <ul
        ref={listRef}
        className="plover-steps plover-steps-active plover-scroll"
        onKeyDown={onKeyDown}
        onScroll={measure}
        onWheel={pin}
        onPointerDown={pin}
        onTouchMove={pin}
      >
        {task.steps.map((step) => (
          <StepItem
            key={step.id}
            task={task}
            step={step}
            current={step.id === currentId}
            currentRef={currentRef}
            run={run}
          />
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
      {below > 0 && <MoreSteps count={below} onClick={showNext} />}
    </>
  );
}
