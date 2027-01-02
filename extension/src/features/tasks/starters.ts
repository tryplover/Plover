export interface TaskStarter {
  title: string;
  steps: readonly string[];
}

export const TASK_STARTERS: readonly TaskStarter[] = [
  {
    title: "Write an essay",
    steps: ["Open the doc", "Write a messy line", "List three points"],
  },
  {
    title: "Study for a test",
    steps: ["Open my notes", "Pick one topic", "Try one question"],
  },
  {
    title: "Read a chapter",
    steps: ["Find my page", "Read one page", "Jot one takeaway"],
  },
  {
    title: "Clear my inbox",
    steps: ["Open my inbox", "Reply to one person", "Archive what I can"],
  },
];
