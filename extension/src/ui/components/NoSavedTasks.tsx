import { TASK_STARTERS, type TaskStarter } from "@/features/tasks/starters";
import { Icon } from "@/ui/components/Icon";
import { SandyStage } from "@/ui/components/SandyBird";

function StarterList({ onPick }: { onPick: (starter: TaskStarter) => void }) {
  return (
    <ul className="plover-chips plover-starters" aria-label="Task ideas">
      {TASK_STARTERS.map((starter) => (
        <li key={starter.title}>
          <button
            type="button"
            className="plover-chip is-add"
            onClick={() => onPick(starter)}
          >
            <Icon name="plus" size={16} />
            {starter.title}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function NoSavedTasks({
  hasFinished,
  onAdd,
}: {
  hasFinished: boolean;
  onAdd?: (starter?: TaskStarter) => void;
}) {
  return (
    <div className="plover-card plover-card-fill plover-empty-fill">
      <div className="plover-empty">
        <SandyStage />
        {onAdd ? (
          <>
            <h2 className="plover-heading">
              {hasFinished ? "All done. What's next?" : "What's on your plate?"}
            </h2>
            <p>Pick one and I&apos;ll break it into tiny steps.</p>
            <StarterList onPick={onAdd} />
            <button
              type="button"
              className="plover-btn-brand"
              data-focus-target="add-task"
              onClick={() => onAdd()}
            >
              Add my own task
            </button>
          </>
        ) : (
          <p>You can add tasks here once your timer stops.</p>
        )}
      </div>
    </div>
  );
}
