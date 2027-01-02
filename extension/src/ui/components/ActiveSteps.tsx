import { useEffect, useRef, useState } from "react";
import type {
  CSSProperties,
  FocusEvent,
  KeyboardEvent,
  RefObject,
} from "react";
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

interface CutRows {
  count: number;
  spare: number;
}

const NOTHING_CUT: CutRows = { count: 0, spare: 0 };

function rowsCutFrom(list: HTMLUListElement): CutRows {
  const hidden = hiddenBelow(list);
  const first = hidden[0];
  if (!first || first.offsetTop <= list.scrollTop)
    return { count: hidden.length, spare: 0 };
  const spare = list.scrollTop + list.clientHeight - first.offsetTop;
  return { count: hidden.length, spare: Math.max(0, spare) };
}

function wholeRowOffset(list: HTMLUListElement, row: HTMLElement): number {
  const top = Math.min(
    row.offsetTop,
    row.offsetTop + row.offsetHeight - list.clientHeight,
  );
  const first = Array.from(list.children).find(
    (item) => item instanceof HTMLElement && item.offsetTop >= top,
  );
  return first instanceof HTMLElement ? first.offsetTop : top;
}

function keepVisible(list: HTMLUListElement | null, row: HTMLElement | null) {
  if (!list || !row) return;
  // Not scrollIntoView: it would also scroll the page around the list.
  if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
  else if (hiddenBelow(list).includes(row))
    list.scrollTop = wholeRowOffset(list, row);
}

// The list grows when its "more steps" line goes, which can push the focused step out of the panel.
function keepFocusVisible(list: HTMLUListElement | null) {
  const focused = document.activeElement;
  if (list?.contains(focused)) focused?.scrollIntoView({ block: "nearest" });
}

function nextOffset(list: HTMLUListElement): number {
  const next = hiddenBelow(list)[0];
  if (next && next.offsetTop > list.scrollTop)
    return wholeRowOffset(list, next);
  return list.scrollTop + list.clientHeight;
}

function useRefitOnResize(
  listRef: RefObject<HTMLUListElement | null>,
  rowsKey: string,
  refit: (fresh: boolean) => void,
) {
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    refit(true);
    const observer = new ResizeObserver(() => refit(false));
    observer.observe(list);
    for (const item of Array.from(list.children)) observer.observe(item);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-fit only when the current step or the step count changes
  }, [listRef, rowsKey]);
}

function useStepsViewport(
  listRef: RefObject<HTMLUListElement | null>,
  currentRef: RefObject<HTMLLIElement | null>,
  currentId: string | undefined,
  stepCount: number,
) {
  const [cut, setCut] = useState(NOTHING_CUT);
  const follows = useRef<"current" | "focus" | "nothing">("current");
  const measure = () => {
    if (listRef.current) setCut(rowsCutFrom(listRef.current));
  };
  const pin = () => {
    follows.current = "nothing";
  };
  function reveal(target: Element) {
    follows.current = "focus";
    keepVisible(listRef.current, target.closest("li"));
  }
  function showNext() {
    pin();
    if (listRef.current)
      listRef.current.scrollTop = nextOffset(listRef.current);
  }
  useRefitOnResize(listRef, `${currentId} ${stepCount}`, (fresh) => {
    if (fresh) follows.current = "current";
    if (follows.current === "focus") keepFocusVisible(listRef.current);
    if (follows.current === "current")
      keepVisible(listRef.current, currentRef.current);
    measure();
  });
  const listHandlers = {
    onFocus: (event: FocusEvent) => reveal(event.target),
    onScroll: measure,
    onWheel: pin,
    onPointerDown: pin,
    onTouchMove: pin,
  };
  return { cut, listHandlers, showNext };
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

function spareStyle({
  spare,
}: CutRows): CSSProperties & { "--steps-spare": string } {
  return { "--steps-spare": `${spare}px` };
}

function MoreSteps({ cut, onClick }: { cut: CutRows; onClick: () => void }) {
  return (
    <button
      type="button"
      className="plover-steps-more"
      style={spareStyle(cut)}
      onClick={onClick}
    >
      {cut.count} more {cut.count === 1 ? "step" : "steps"} ↓
    </button>
  );
}

export function ActiveSteps({ task }: { task: Task }) {
  const currentRef = useRef<HTMLLIElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const currentId = firstOpenStep(task)?.id;
  const { run, error } = useCommand();
  const { cut, listHandlers, showNext } = useStepsViewport(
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
        style={spareStyle(cut)}
        onKeyDown={onKeyDown}
        {...listHandlers}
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
      {cut.count > 0 && <MoreSteps cut={cut} onClick={showNext} />}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
