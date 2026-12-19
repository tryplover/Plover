import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { firstOpenStep } from "@/features/tasks/active-step";
import { sendCommand } from "@/shared/messages";
import type { Task } from "@/shared/types";

function onKeyDown(event: KeyboardEvent<HTMLUListElement>) {
  if (event.key === "Enter") {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === "checkbox") {
      event.preventDefault();
      active.click();
    }
    return;
  }
  const nav = ["ArrowDown", "ArrowUp", "Home", "End", "j", "k"];
  if (!nav.includes(event.key)) return;
  const boxes = Array.from(
    event.currentTarget.querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]',
    ),
  );
  if (boxes.length === 0) return;
  event.preventDefault();
  const index = boxes.findIndex((box) => box === document.activeElement);
  const last = boxes.length - 1;
  let next: number;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = last;
  else if (event.key === "ArrowDown" || event.key === "j")
    next = index < 0 ? 0 : Math.min(index + 1, last);
  else next = index < 0 ? last : Math.max(index - 1, 0);
  boxes[next]?.focus();
}

export function ActiveSteps({ task }: { task: Task }) {
  const nowRef = useRef<HTMLLIElement>(null);
  const currentId = firstOpenStep(task)?.id;
  const listRef = useRef<HTMLUListElement>(null);
  const [below, setBelow] = useState(0);
  const pinned = useRef(false);
  const measure = () => {
    const list = listRef.current;
    if (!list) return;
    const edge = list.scrollTop + list.clientHeight + 1;
    const hidden = Array.from(list.children).filter(
      (li) =>
        li instanceof HTMLElement && li.offsetTop + li.offsetHeight > edge,
    );
    setBelow(hidden.length);
  };
  const pin = () => {
    pinned.current = true;
  };
  function showNext() {
    const list = listRef.current;
    if (!list) return;
    const edge = list.scrollTop + list.clientHeight + 1;
    const next = Array.from(list.children).find(
      (li): li is HTMLElement =>
        li instanceof HTMLElement && li.offsetTop + li.offsetHeight > edge,
    );
    pinned.current = true;
    if (next)
      list.scrollTop = next.offsetTop + next.offsetHeight - list.clientHeight;
  }
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    pinned.current = false;
    const fit = () => {
      const now = nowRef.current;
      if (!now || pinned.current) return;
      // Not scrollIntoView: it would also scroll the page around the list.
      const top = now.offsetTop;
      const bottom = now.offsetTop + now.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight)
        list.scrollTop = Math.min(top, bottom - list.clientHeight);
    };
    const refresh = () => {
      fit();
      measure();
    };
    refresh();
    const ro = new ResizeObserver(refresh);
    ro.observe(list);
    for (const li of Array.from(list.children)) ro.observe(li);
    return () => ro.disconnect();
  }, [listRef, currentId, task.steps.length]);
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
        {task.steps.map((step) => {
          const current = step.id === currentId;
          return (
            <li
              key={step.id}
              ref={current ? nowRef : undefined}
              className={
                "plover-step" +
                (current ? " plover-step-current" : "") +
                (step.done ? " plover-step-done" : "")
              }
            >
              <label>
                <input
                  type="checkbox"
                  checked={step.done}
                  onChange={() =>
                    void sendCommand({
                      type: "step/toggle",
                      taskId: task.id,
                      stepId: step.id,
                    })
                  }
                />
                {step.title}
              </label>
              {current && <span className="plover-now">Now</span>}
            </li>
          );
        })}
      </ul>
      {below > 0 && (
        <button type="button" className="plover-steps-more" onClick={showNext}>
          {below} more {below === 1 ? "step" : "steps"} ↓
        </button>
      )}
    </>
  );
}
