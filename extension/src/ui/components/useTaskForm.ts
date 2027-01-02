import { useState } from "react";
import type { TaskDraft } from "@/features/tasks/draft";
import type { PanelContext } from "@/ui/components/panel-layout";

export function useTaskForm(
  { local, now, workMinutes, facts, taskDraft, announcer }: PanelContext,
  focusOnClose = "add-task",
) {
  const [openedHere, setOpenedHere] = useState(false);
  const end = () => taskDraft.change(null);
  return {
    open(draft: TaskDraft) {
      setOpenedHere(true);
      taskDraft.change(draft);
    },
    end,
    props: {
      onDraft: taskDraft.change,
      focusTitle: openedHere,
      canStart: facts.idle && !local.stopwatch,
      events: local.calendar.events,
      workMinutes,
      now,
      onClose() {
        end();
        announcer.requestFocus(focusOnClose);
      },
    },
  };
}
