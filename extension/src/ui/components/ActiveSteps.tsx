import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { firstOpenStep } from "@/features/tasks/active-step";
import { sendCommand } from "@/shared/messages";
import type { Task } from "@/shared/types";

function onKeyDown(e: KeyboardEvent<HTMLUListElement>) {
  if (e.key === "Enter") {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === "checkbox") {
      e.preventDefault();
      active.click();
    }
    return;
  }
  const nav = ["ArrowDown", "ArrowUp", "Home", "End", "j", "k"];
  if (!nav.includes(e.key)) return;
  const boxes = Array.from(
    e.currentTarget.querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]',
    ),
  );
  if (boxes.length === 0) return;
  e.preventDefault();
  const i = boxes.findIndex((b) => b === document.activeElement);
  const last = boxes.length - 1;
  let next: number;
  if (e.key === "Home") next = 0;
  else if (e.key === "End") next = last;
  else if (e.key === "ArrowDown" || e.key === "j")
    next = i < 0 ? 0 : Math.min(i + 1, last);
  else next = i < 0 ? last : Math.max(i - 1, 0);
  boxes[next]?.focus();
}

export function ActiveSteps({ task }: { task: Task }) {
  const listRef = useRef<HTMLUListElement>(null);
  const nowRef = useRef<HTMLLIElement>(null);
  const currentId = firstOpenStep(task)?.id;
  const [edges, setEdges] = useState({ above: false, below: false });
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () =>
      setEdges({
        above: list.scrollTop > 1,
        below: list.scrollTop + list.clientHeight < list.scrollHeight - 1,
      });
    const fit = () => {
      const now = nowRef.current;
      if (now) {
        // Not scrollIntoView: it would also scroll the page around the list.
        // FADE keeps the row clear of the 24px edge fades.
        const FADE = 24;
        const top = now.offsetTop - FADE;
        const bottom = now.offsetTop + now.offsetHeight + FADE;
        if (top < list.scrollTop) list.scrollTop = top;
        else if (bottom > list.scrollTop + list.clientHeight)
          list.scrollTop = Math.min(top, bottom - list.clientHeight);
      }
      update();
    };
    fit();
    // The frame and the web font settle after first paint and change the row heights.
    const ro = new ResizeObserver(fit);
    ro.observe(list);
    for (const li of Array.from(list.children)) ro.observe(li);
    list.addEventListener("scroll", update, { passive: true });
    return () => {
      ro.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, [currentId, task.steps.length]);
  if (task.steps.length === 0) return null;
  return (
    <ul
      ref={listRef}
      className={
        "plover-steps plover-steps-active" +
        (edges.above ? " plover-steps-more-above" : "") +
        (edges.below ? " plover-steps-more-below" : "")
      }
      onKeyDown={onKeyDown}
    >
      {task.steps.map((s) => {
        const current = s.id === currentId;
        return (
          <li
            key={s.id}
            ref={current ? nowRef : undefined}
            className={
              "plover-step" +
              (current ? " plover-step-current" : "") +
              (s.done ? " plover-step-done" : "")
            }
          >
            <label>
              <input
                type="checkbox"
                checked={s.done}
                onChange={() =>
                  void sendCommand({
                    type: "step/toggle",
                    taskId: task.id,
                    stepId: s.id,
                  })
                }
              />
              {s.title}
            </label>
            {current && <span className="plover-now">Now</span>}
          </li>
        );
      })}
    </ul>
  );
}
