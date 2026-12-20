import { Icon } from "@/ui/components/Icon";

export function AddTaskButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="plover-btn-add"
      data-focus-target="add-task"
      onClick={onClick}
    >
      <Icon name="plus" />
      Add a task
    </button>
  );
}
